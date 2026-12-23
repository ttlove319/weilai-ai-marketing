import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';

export async function GET() {
  const statusPath = path.join(process.cwd(), 'upgrade_status.json');
  
  if (fs.existsSync(statusPath)) {
    try {
      const content = fs.readFileSync(statusPath, 'utf-8');
      const status = JSON.parse(content);
      return NextResponse.json(status);
    } catch (error) {
      return NextResponse.json({ progress: 0, status: 'error', message: '状态文件读取失败' });
    }
  }
  
  return NextResponse.json({ progress: 0, status: 'idle', message: '等待升级' });
}
