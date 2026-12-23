export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import {
  normalizeGalleryStory,
  readGalleryStories,
  validateGalleryStory,
  writeGalleryStories,
} from '@/app/lib/gallery-stories';
import { uploadDirectory } from '@/app/lib/upload-storage';
import { authenticateGrokbot, grokbotNotConfigured, grokbotUnauthorized } from '@/app/lib/grokbot-auth';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function isValidImageUrl(value: string) {
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

async function saveBase64Image(value: unknown, role: 'desktop' | 'mini') {
  if (typeof value !== 'string' || !value.trim()) return '';
  const input = value.trim();
  if (input.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 256) throw new Error('图片大小必须在 10MB 以内');
  const match = input.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i);
  const encoded = match?.[1] || input;
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(encoded)) throw new Error('imageBase64 格式不正确');
  const source = Buffer.from(encoded.replace(/\s+/g, ''), 'base64');
  if (!source.length || source.length > MAX_IMAGE_BYTES) throw new Error('图片大小必须在 10MB 以内');

  const imageProcessor = sharp(source, { animated: false });
  const metadata = await imageProcessor.metadata();
  if (!metadata.width || !metadata.height) throw new Error('无法识别图片尺寸');
  const actualRatio = metadata.width / metadata.height;
  const expectedRatio = role === 'desktop' ? 16 / 9 : 9 / 16;
  if (Math.abs(actualRatio - expectedRatio) / expectedRatio > 0.015) {
    throw new Error(role === 'desktop' ? 'PC图片必须为16:9横版图' : '小程序图片必须为9:16竖版图');
  }

  const optimized = await imageProcessor
    .rotate()
    .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84, effort: 4 })
    .toBuffer();
  await mkdir(uploadDirectory, { recursive: true, mode: 0o755 });
  const filename = `grokbot-gallery-${role}-${Date.now()}-${randomUUID()}.webp`;
  await writeFile(path.join(uploadDirectory, filename), optimized, { mode: 0o644 });
  return `/api/static/${filename}`;
}

function validatePayload(body: any) {
  const externalId = String(body?.externalId || '').trim();
  if (!externalId) return 'externalId 不能为空，用于防止重复发布';
  if (externalId.length > 128) return 'externalId 不能超过128个字符';
  if (body?.title !== undefined && Array.from(String(body.title)).length > 100) return '标题不能超过100字';
  if (body?.description !== undefined && Array.from(String(body.description)).length > 1000) return '摘要不能超过1000字';
  if (body?.altText !== undefined && Array.from(String(body.altText)).length > 200) return '图片说明不能超过200字';
  return null;
}

export async function GET(request: NextRequest) {
  const auth = authenticateGrokbot(request);
  if (!auth.configured) return grokbotNotConfigured();
  if (!auth.ok) return grokbotUnauthorized();
  return NextResponse.json({
    success: true,
    endpoint: '/api/integrations/grokbot/gallery-stories',
    method: 'POST',
    authentication: 'Authorization: Bearer <GROKBOT_API_KEY>',
    required: ['externalId', 'title', 'description', 'image or imageBase64'],
    requiredImages: ['image or imageBase64 (PC 16:9)', 'miniProgramImage or miniProgramImageBase64 (mini programme 9:16)'],
    optional: ['content', 'altText', 'highlights', 'order', 'isVisible', 'isPinned'],
    idempotency: 'Requests with the same externalId update the existing record.',
  });
}

export async function POST(request: NextRequest) {
  const auth = authenticateGrokbot(request);
  if (!auth.configured) return grokbotNotConfigured();
  if (!auth.ok) return grokbotUnauthorized();

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ success: false, error: '请求体必须是JSON对象' }, { status: 400 });
  }
  const payloadError = validatePayload(body);
  if (payloadError) return NextResponse.json({ success: false, error: payloadError }, { status: 400 });

  try {
    const items = await readGalleryStories();
    const externalId = String(body.externalId).trim();
    const existingIndex = items.findIndex(item => item.externalId === externalId && item.source === 'grokbot');
    const previous = existingIndex >= 0 ? items[existingIndex] : undefined;
    if (!previous && !String(body.title || '').trim()) {
      return NextResponse.json({ success: false, error: '标题不能为空' }, { status: 400 });
    }
    if (!previous && !String(body.description || '').trim()) {
      return NextResponse.json({ success: false, error: '摘要不能为空' }, { status: 400 });
    }
    const uploadedImage = await saveBase64Image(body.imageBase64, 'desktop');
    const image = uploadedImage || String(body.image ?? previous?.image ?? '').trim();
    if (!image || !isValidImageUrl(image)) {
      return NextResponse.json({ success: false, error: '请提供有效的 image URL 或 imageBase64' }, { status: 400 });
    }
    const uploadedMiniProgramImage = await saveBase64Image(body.miniProgramImageBase64, 'mini');
    const miniProgramImage = uploadedMiniProgramImage || String(body.miniProgramImage ?? previous?.miniProgramImage ?? '').trim();
    if (!miniProgramImage || !isValidImageUrl(miniProgramImage)) {
      return NextResponse.json({ success: false, error: '请提供有效的 miniProgramImage URL 或 miniProgramImageBase64' }, { status: 400 });
    }

    const merged = previous ? { ...previous, ...body } : body;
    const item = normalizeGalleryStory({
      ...merged,
      image,
      miniProgramImage,
      externalId,
      source: 'grokbot',
    }, previous);
    const validationError = validateGalleryStory(item);
    if (validationError) {
      return NextResponse.json({ success: false, error: validationError }, { status: 400 });
    }

    let operation: 'created' | 'updated';
    if (previous && existingIndex >= 0) {
      item.id = previous.id;
      items[existingIndex] = item;
      operation = 'updated';
    } else {
      item.id = items.reduce((max, current) => Math.max(max, current.id), 0) + 1;
      if (!body.order) item.order = items.length + 1;
      items.push(item);
      operation = 'created';
    }
    await writeGalleryStories(items);

    return NextResponse.json({
      success: true,
      operation,
      id: item.id,
      externalId: item.externalId,
      url: `/gallery/${item.id}`,
      item,
    }, { status: operation === 'created' ? 201 : 200 });
  } catch (error) {
    console.error('[grokbot-gallery] publish failed', error);
    return NextResponse.json({ success: false, error: '图文动态发布失败' }, { status: 500 });
  }
}
