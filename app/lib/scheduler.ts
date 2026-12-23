import cron from 'node-cron'
import { runTask } from './crawler'
import { exec } from 'child_process'
import path from 'path'
import fs from 'fs'
import util from 'util'

const execPromise = util.promisify(exec)

const globalForScheduler = global as unknown as { __crawlerSchedulerInited?: boolean, __crawlerJobs?: Record<number, cron.ScheduledTask> }

export async function initScheduler() {
  if (globalForScheduler.__crawlerSchedulerInited) return
  globalForScheduler.__crawlerSchedulerInited = true
  globalForScheduler.__crawlerJobs = {}

  const { prisma } = await import('./prisma')
  const { isInstalled } = await import('./is-installed')
  
  if (!isInstalled()) return

  // Database Auto-Backup Task (Daily at 3 AM)
  cron.schedule('0 3 * * *', async () => {
    try {
      console.log('Starting database auto-backup...')
      const scriptPath = path.join(process.cwd(), 'scripts', 'dump_db.js')
      await execPromise(`node ${scriptPath}`)
      
      // Rename backup with timestamp
      const date = new Date().toISOString().split('T')[0]
      const backupDir = path.join(process.cwd(), 'database', 'backups')
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true })
      }
      
      const source = path.join(process.cwd(), 'database', 'init.sql')
      const dest = path.join(backupDir, `backup_${date}.sql`)
      
      if (fs.existsSync(source)) {
        fs.copyFileSync(source, dest)
        console.log(`Database backup created at ${dest}`)
      }
    } catch (error) {
      console.error('Database backup failed:', error)
    }
  })

  const tasks = await prisma.$queryRaw<Array<{ id: number, cron: string | null }>>`SELECT id, cron FROM CrawlTask WHERE enabled = 1 AND cron IS NOT NULL`
  for (const t of tasks) {
    try {
      if (!t.cron) continue
      const job = cron.schedule(t.cron, async () => {
        try {
          await runTask(t.id)
        } catch (e) {
          const { prisma } = await import('./prisma')
          await prisma.$executeRawUnsafe('UPDATE CrawlTask SET errorCount = errorCount + 1 WHERE id = ?', t.id)
        }
      }, { scheduled: true })
      globalForScheduler.__crawlerJobs![t.id] = job
    } catch {
      // ignore invalid cron
    }
  }
}

export async function reloadScheduler() {
  const jobs = globalForScheduler.__crawlerJobs || {}
  Object.values(jobs).forEach(job => job.stop())
  globalForScheduler.__crawlerSchedulerInited = false
  await initScheduler()
}
