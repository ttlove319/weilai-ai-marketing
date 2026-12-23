import { NextResponse } from 'next/server'
import { prisma } from '@/app/lib/prisma'
import { requirePermission } from '@/app/lib/rbac'

export async function GET() {
  try {
    try {
      await requirePermission('system:manage');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const tasks = await prisma.$queryRaw<Array<any>>`SELECT * FROM CrawlTask ORDER BY updatedAt DESC`
    return NextResponse.json(tasks)
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch crawl tasks' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    try {
      await requirePermission('system:manage');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const body = await request.json()
    const { name, sourceUrl, sourceDomain, selectors, cron, enabled, limit, excludeSelectors, listExcludeSelectors } = body
    if (!name || !selectors) {
      return NextResponse.json({ error: 'name and selectors are required' }, { status: 400 })
    }
    const selectorsStr = typeof selectors === 'string' ? selectors : JSON.stringify(selectors)
    await prisma.$executeRawUnsafe(
      `INSERT INTO CrawlTask (name, sourceUrl, sourceDomain, selectors, cron, enabled, \`limit\`, excludeSelectors, listExcludeSelectors, lastRun, successCount, errorCount, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      name, sourceUrl ?? null, sourceDomain ?? null, selectorsStr, cron ?? null, Number(enabled ?? true), Number(limit ?? 0), excludeSelectors ?? null, listExcludeSelectors ?? null
    )
    const row = await prisma.$queryRaw<Array<any>>`SELECT * FROM CrawlTask ORDER BY id DESC LIMIT 1`
    return NextResponse.json(row[0])
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to create task', detail: e?.message || String(e) }, { status: 500 })
  }
}
