export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { uploadDirectory } from '@/app/lib/upload-storage';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export async function POST(req: NextRequest) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: '请选择图片' }, { status: 400 });
  if (!allowedTypes.has(file.type)) return NextResponse.json({ error: '仅支持 JPG、PNG、WebP 或 GIF 图片' }, { status: 400 });
  if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: '图片大小必须在 10MB 以内' }, { status: 400 });
  }
  await mkdir(uploadDirectory, { recursive: true, mode: 0o755 });
  const filename = `gallery-${Date.now()}-${randomUUID()}.webp`;
  const image = Buffer.from(await file.arrayBuffer());
  if (!image.length) return NextResponse.json({ error: '图片内容为空' }, { status: 400 });
  try {
    const optimized = await sharp(image, { animated: false })
      .rotate()
      .resize({
        width: 1920,
        height: 1920,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 84, effort: 4 })
      .toBuffer();
    await writeFile(path.join(uploadDirectory, filename), optimized, { mode: 0o644 });
    return NextResponse.json({
      success: true,
      url: `/api/static/${filename}`,
      format: 'webp',
      originalSize: image.length,
      size: optimized.length,
    });
  } catch (error) {
    console.error('[gallery-upload] image optimization failed', error);
    return NextResponse.json({ error: '图片处理失败，请更换图片后重试' }, { status: 400 });
  }
}
