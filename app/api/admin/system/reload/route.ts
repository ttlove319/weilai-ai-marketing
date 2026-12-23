import { NextResponse } from 'next/server';
import { exec } from 'child_process';

export const runtime = 'nodejs';

export async function POST() {
  try {
    setTimeout(() => {
      exec('pm2 reload ai-web-portal --update-env', (error, stdout, stderr) => {
        if (error) {
          console.error(`Reload error: ${error}`);
          return;
        }
        console.log(`Reload stdout: ${stdout}`);
        console.error(`Reload stderr: ${stderr}`);
      });
    }, 1000);

    return NextResponse.json({ success: true, message: '服务正在无停机重载...' });
  } catch (error) {
    console.error('Reload failed:', error);
    return NextResponse.json({ success: false, message: '重载指令发送失败' }, { status: 500 });
  }
}
