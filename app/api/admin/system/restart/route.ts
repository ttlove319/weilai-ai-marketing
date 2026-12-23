import { NextResponse } from 'next/server';
import { exec } from 'child_process';

export const runtime = 'nodejs';

export async function POST() {
  try {
    // 使用 setTimeout 延迟重启，确保响应能发送回客户端
    setTimeout(() => {
      exec('pm2 restart ai-web-portal --update-env', (error, stdout, stderr) => {
        if (error) {
          console.error(`Restart error: ${error}`);
          return;
        }
        console.log(`Restart stdout: ${stdout}`);
        console.error(`Restart stderr: ${stderr}`);
      });
    }, 1000);

    return NextResponse.json({ success: true, message: '服务正在重启...' });
  } catch (error) {
    console.error('Restart failed:', error);
    return NextResponse.json({ success: false, message: '重启指令发送失败' }, { status: 500 });
  }
}
