import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { requirePermission } from '@/app/lib/rbac';

const execPromise = promisify(exec);

export const runtime = 'nodejs';

export async function GET() {
  try {
    await requirePermission('admin.system.upgrade');
    
    // 1. Get current commit
    const { stdout: currentCommit } = await execPromise('git rev-parse HEAD');
    
    // 2. Fetch remote and get status
    await execPromise('git fetch origin main');
    const { stdout: remoteCommit } = await execPromise('git rev-parse origin/main');
    
    // 3. Get commit history between current and remote
    const { stdout: history } = await execPromise('git log HEAD..origin/main --pretty=format:"%h - %s (%an)"');
    
    // 4. Get recent logs for display
    const { stdout: recentLogsRaw } = await execPromise('git log -n 10 --pretty=format:"%h|%s|%ad|%an" --date=format:"%Y-%m-%d %H:%M"');
    const recentLogs = recentLogsRaw.split('\n').filter(Boolean).map(line => {
      const [hash, subject, date, author] = line.split('|');
      return { hash, subject, date, author };
    });

    return NextResponse.json({
      current: currentCommit.trim(),
      remote: remoteCommit.trim(),
      hasUpdate: currentCommit.trim() !== remoteCommit.trim(),
      history: history.split('\n').filter(Boolean),
      recentLogs
    });
  } catch (error: any) {
    console.error('Check upgrade error:', error);
    return NextResponse.json({ error: error.message || '获取升级信息失败' }, { status: 500 });
  }
}

export async function POST() {
  try {
    await requirePermission('admin.system.upgrade');

    // 我们通过异步执行升级脚本，并立即返回响应给前端
    // 前端将通过轮询状态文件来感知进度
    
    const statusFile = path.join(process.cwd(), 'upgrade_status.json');
    // Normalize path for shell (handling Windows backslashes)
    const normalizedStatusFile = statusFile.replace(/\\/g, '/');

    const upgradeScript = `
      STATUS_FILE="${normalizedStatusFile}"
      
      update_status() {
        # Using python to write JSON to avoid shell escaping issues if possible, or just simple echo
        # Using simple echo for now, assuming safe strings
        echo "{\\"progress\\": $1, \\"status\\": \\"$2\\", \\"message\\": \\"$3\\"}" > "$STATUS_FILE"
      }

      update_status 0 "starting" "正在初始化环境..."
      
      echo "Starting upgrade process..."
      
      update_status 10 "pulling" "正在拉取最新代码..."
      
      # Backup critical files
      if [ -f "install.lock" ]; then
        cp install.lock install.lock.bak
      fi
      if [ -f ".env" ]; then
        cp .env .env.bak
      fi
      
      git pull origin main || { update_status 0 "error" "拉取代码失败"; exit 1; }
      
      # Restore critical files if missing
      if [ ! -f "install.lock" ] && [ -f "install.lock.bak" ]; then
        cp install.lock.bak install.lock
        echo "Restored install.lock from backup"
      fi
      if [ ! -f ".env" ] && [ -f ".env.bak" ]; then
        cp .env.bak .env
        echo "Restored .env from backup"
      fi
      
      update_status 30 "installing" "正在安装依赖 (可能需要较长时间)..."
      npm install || { update_status 0 "error" "依赖安装失败"; exit 1; }
      
      update_status 60 "migrating" "正在更新数据库结构..."
      npx prisma migrate deploy || { update_status 0 "error" "数据库迁移失败"; exit 1; }
      
      update_status 75 "building" "正在构建应用..."
      npm run build || { update_status 0 "error" "构建失败"; exit 1; }
      
      update_status 95 "restarting" "升级完成，正在重启服务..."
      
      # Wait for frontend to poll this status
      sleep 3
      
      pm2 restart ai-web-portal --update-env
    `;

    // 写入一个临时脚本文件执行，避免复杂的 shell 转义
    const scriptPath = path.join(process.cwd(), 'temp_upgrade.sh');
    fs.writeFileSync(scriptPath, upgradeScript);
    
    // 初始化状态文件
    fs.writeFileSync(statusFile, JSON.stringify({ progress: 0, status: 'starting', message: '准备开始...' }));
    
    setTimeout(() => {
      exec(`bash ${scriptPath} && rm ${scriptPath}`, (error, stdout, stderr) => {
        if (error) {
          console.error(`Upgrade error: ${error}`);
          return;
        }
        console.log(`Upgrade stdout: ${stdout}`);
      });
    }, 1000);

    return NextResponse.json({ 
      success: true, 
      message: '升级程序已启动，系统将自动拉取代码、构建并重启。请在 1-3 分钟后刷新页面。' 
    });
  } catch (error: any) {
    console.error('Upgrade failed:', error);
    return NextResponse.json({ error: error.message || '启动升级程序失败' }, { status: 500 });
  }
}
