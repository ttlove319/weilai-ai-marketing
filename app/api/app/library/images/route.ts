export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { readdir, stat, unlink } from 'fs/promises';
import path from 'path';
import { getAppUser } from '@/app/lib/app-auth';
import { uploadDirectory } from '@/app/lib/upload-storage';

const imageDirectory = path.join(uploadDirectory, 'ai');

function safeImagePath(storedName: string | null) {
  if (!storedName || storedName !== path.basename(storedName) || !/\.(png|jpe?g|webp|gif)$/i.test(storedName)) return null;
  const resolvedDirectory = path.resolve(imageDirectory);
  const target = path.resolve(resolvedDirectory, storedName);
  return path.dirname(target) === resolvedDirectory ? target : null;
}

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  try {
    const names = await readdir(imageDirectory);
    const images = await Promise.all(names.filter(name => /\.(png|jpe?g|webp|gif)$/i.test(name)).map(async name => {
      const info = await stat(path.join(imageDirectory, name));
      return { name, url: `/api/static/ai/${encodeURIComponent(name)}`, size: info.size, createdAt: info.birthtime.toISOString() };
    }));
    images.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({ images }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: any) {
    if (error?.code === 'ENOENT') return NextResponse.json({ images: [] });
    return NextResponse.json({ error: '读取图片资料失败' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  const target = safeImagePath(req.nextUrl.searchParams.get('name'));
  if (!target) return NextResponse.json({ error: '无效的图片文件名' }, { status: 400 });
  try {
    await unlink(target);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error?.code === 'ENOENT') return NextResponse.json({ error: '图片不存在' }, { status: 404 });
    return NextResponse.json({ error: '删除图片失败' }, { status: 500 });
  }
}
