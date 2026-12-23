import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File) || !file.type.startsWith('audio/') || file.size > 15 * 1024 * 1024) return NextResponse.json({ error: '请上传 15MB 内的音频文件' }, { status: 400 });
  const ext = path.extname(file.name).replace(/[^.a-z0-9]/gi, '') || '.mp3';
  const name = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  // Persist under the project public/ (survives deploys) and mirror into the
  // standalone public/ that actually serves /uploads (standalone cwd).
  const standaloneSuffix = path.join('.next', 'standalone');
  const inStandalone = process.cwd().endsWith(standaloneSuffix);
  const runtimeRoot = inStandalone ? path.resolve(process.cwd(), '..', '..') : process.cwd();
  const servedPublic = inStandalone ? path.join(process.cwd(), 'public') : path.join(process.cwd(), '.next', 'standalone', 'public');
  const rel = path.join('uploads', 'proactive-welcome');
  const dir = path.join(runtimeRoot, 'public', rel);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  const servedDir = path.join(servedPublic, rel);
  if (path.resolve(servedDir) !== path.resolve(dir) && await fs.access(servedPublic).then(() => true).catch(() => false)) {
    await fs.mkdir(servedDir, { recursive: true });
    await fs.copyFile(path.join(dir, name), path.join(servedDir, name));
  }
  return NextResponse.json({ url: `/uploads/proactive-welcome/${name}` });
}
