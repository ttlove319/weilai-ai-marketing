export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { mkdir, readdir, stat, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { getAppUser } from '@/app/lib/app-auth';
import { uploadDirectory } from '@/app/lib/upload-storage';

const libraryDirectory = path.join(uploadDirectory, 'library');
const allowedExtensions = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv',
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp3', '.wav', '.m4a', '.aac',
  '.mp4', '.mov', '.webm', '.zip',
]);

const mimeByExtension: Record<string, string> = {
  '.pdf': 'application/pdf', '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain', '.csv': 'text/csv', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.mp4': 'video/mp4',
  '.mov': 'video/quicktime', '.webm': 'video/webm', '.zip': 'application/zip',
};

function safeDisplayName(value: string) {
  return path.basename(value).replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').slice(0, 120) || '未命名文件';
}

function safeStoredPath(directory: string, storedName: string | null) {
  if (!storedName || storedName !== path.basename(storedName) || storedName === '.' || storedName === '..') return null;
  const resolvedDirectory = path.resolve(directory);
  const target = path.resolve(resolvedDirectory, storedName);
  return path.dirname(target) === resolvedDirectory ? target : null;
}

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  try {
    const names = await readdir(libraryDirectory);
    const files = await Promise.all(names.map(async storedName => {
      const info = await stat(path.join(libraryDirectory, storedName));
      const separator = storedName.indexOf('__');
      const name = separator >= 0 ? storedName.slice(separator + 2) : storedName;
      const extension = path.extname(name).toLowerCase();
      return {
        name,
        url: `/api/static/library/${encodeURIComponent(storedName)}`,
        size: info.size,
        createdAt: info.birthtime.toISOString(),
        mimeType: mimeByExtension[extension] || 'application/octet-stream',
      };
    }));
    files.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({ files }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: any) {
    if (error?.code === 'ENOENT') return NextResponse.json({ files: [] });
    return NextResponse.json({ error: '读取资料失败' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: '请选择文件' }, { status: 400 });
  const displayName = safeDisplayName(file.name);
  const extension = path.extname(displayName).toLowerCase();
  if (!allowedExtensions.has(extension)) return NextResponse.json({ error: '暂不支持这种文件格式' }, { status: 400 });
  if (file.size <= 0 || file.size > 30 * 1024 * 1024) {
    return NextResponse.json({ error: '文件大小必须在 30MB 以内' }, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  await mkdir(libraryDirectory, { recursive: true, mode: 0o755 });
  const storedName = `${Date.now()}-${randomUUID()}__${displayName}`;
  await writeFile(path.join(libraryDirectory, storedName), bytes, { mode: 0o644 });
  return NextResponse.json({
    success: true,
    file: {
      name: displayName,
      url: `/api/static/library/${encodeURIComponent(storedName)}`,
      size: bytes.length,
      createdAt: new Date().toISOString(),
      mimeType: mimeByExtension[extension] || file.type || 'application/octet-stream',
    },
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  const target = safeStoredPath(libraryDirectory, req.nextUrl.searchParams.get('name'));
  if (!target) return NextResponse.json({ error: '无效的文件名' }, { status: 400 });
  try {
    await unlink(target);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error?.code === 'ENOENT') return NextResponse.json({ error: '文件不存在' }, { status: 404 });
    return NextResponse.json({ error: '删除资料失败' }, { status: 500 });
  }
}
