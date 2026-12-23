export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { prisma } from '@/app/lib/prisma';
import { authenticateGrokbot, grokbotNotConfigured, grokbotUnauthorized } from '@/app/lib/grokbot-auth';
import { submitIndexNow } from '@/app/lib/index-now';
import { uploadDirectory } from '@/app/lib/upload-storage';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_TYPES = new Set(['blue', 'purple']);

type JsonPayload = Record<string, unknown>;

class PayloadError extends Error {}

function hasOwn(payload: JsonPayload, key: string) {
  return Object.prototype.hasOwnProperty.call(payload, key);
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidImageUrl(value: string) {
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function looksLikeBase64Image(value: string) {
  return /^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(value)
    || /^[A-Za-z0-9+/=\r\n]+$/.test(value);
}

async function saveBase64Image(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return '';
  const input = value.trim();
  if (input.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 256) {
    throw new PayloadError('封面图片大小必须在 10MB 以内');
  }

  const match = input.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i);
  const encoded = match?.[1] || input;
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(encoded)) {
    throw new PayloadError('封面 Base64 格式不正确');
  }

  const source = Buffer.from(encoded.replace(/\s+/g, ''), 'base64');
  if (!source.length || source.length > MAX_IMAGE_BYTES) {
    throw new PayloadError('封面图片大小必须在 10MB 以内');
  }

  try {
    const processor = sharp(source, { animated: false });
    const metadata = await processor.metadata();
    if (!metadata.width || !metadata.height) throw new Error('invalid dimensions');
    const optimized = await processor
      .rotate()
      .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84, effort: 4 })
      .toBuffer();

    await mkdir(uploadDirectory, { recursive: true, mode: 0o755 });
    const filename = `grokbot-update-${Date.now()}-${randomUUID()}.webp`;
    await writeFile(path.join(uploadDirectory, filename), optimized, { mode: 0o644 });
    return `/api/static/${filename}`;
  } catch (error) {
    if (error instanceof PayloadError) throw error;
    throw new PayloadError('无法识别或处理封面图片');
  }
}

function validatePayload(payload: JsonPayload) {
  const externalId = stringValue(payload.externalId);
  if (!externalId) return 'externalId 不能为空，用于防止重复发布';
  if (Array.from(externalId).length > 128) return 'externalId 不能超过128个字符';

  if (hasOwn(payload, 'title')) {
    if (typeof payload.title !== 'string') return 'title 必须是字符串';
    if (Array.from(payload.title.trim()).length > 200) return '标题不能超过200字';
  }
  if (hasOwn(payload, 'content')) {
    if (typeof payload.content !== 'string') return 'content 必须是字符串';
    if (Array.from(payload.content.trim()).length > 1000) return '摘要不能超过1000字';
  }
  if (hasOwn(payload, 'body') && typeof payload.body !== 'string') return 'body 必须是字符串';
  if (hasOwn(payload, 'date')) {
    if (typeof payload.date !== 'string' || !DATE_PATTERN.test(payload.date)) return 'date 必须使用 YYYY-MM-DD 格式';
  }
  if (hasOwn(payload, 'type')) {
    if (typeof payload.type !== 'string' || !ALLOWED_TYPES.has(payload.type)) return 'type 只允许 blue 或 purple';
  }
  if (hasOwn(payload, 'isSticky') && typeof payload.isSticky !== 'boolean') return 'isSticky 必须是布尔值';
  if (hasOwn(payload, 'tags')) {
    if (typeof payload.tags !== 'string'
      && !(Array.isArray(payload.tags) && payload.tags.every((tag) => typeof tag === 'string'))) {
      return 'tags 必须是字符串或字符串数组';
    }
  }
  if (hasOwn(payload, 'coverImage') && typeof payload.coverImage !== 'string') return 'coverImage 必须是字符串';
  if (hasOwn(payload, 'coverImageBase64') && typeof payload.coverImageBase64 !== 'string') return 'coverImageBase64 必须是字符串';
  return null;
}

async function resolveCoverImage(payload: JsonPayload): Promise<string | undefined> {
  if (hasOwn(payload, 'coverImageBase64') && stringValue(payload.coverImageBase64)) {
    return saveBase64Image(payload.coverImageBase64);
  }
  if (!hasOwn(payload, 'coverImage')) return undefined;

  const supplied = stringValue(payload.coverImage);
  if (!supplied) return undefined;
  if (isValidImageUrl(supplied)) return supplied;
  if (looksLikeBase64Image(supplied)) return saveBase64Image(supplied);
  throw new PayloadError('coverImage 必须是 http(s)、站内相对路径、data URI 或 Base64 图片');
}

function normalizeTags(value: unknown) {
  if (Array.isArray(value)) return JSON.stringify(value.map((tag) => String(tag).trim()).filter(Boolean));
  return String(value ?? '').trim();
}

function authResponse(request: NextRequest) {
  const auth = authenticateGrokbot(request);
  if (!auth.configured) return grokbotNotConfigured();
  if (!auth.ok) return grokbotUnauthorized();
  return null;
}

export async function GET(request: NextRequest) {
  const denied = authResponse(request);
  if (denied) return denied;

  return NextResponse.json({
    success: true,
    endpoint: '/api/integrations/grokbot/updates',
    method: 'POST',
    authentication: 'Authorization: Bearer <GROKBOT_API_KEY>',
    required: ['externalId', 'title (创建时)', 'content (创建时)'],
    optional: ['body', 'coverImage', 'coverImageBase64', 'tags', 'date', 'type', 'isSticky'],
    defaults: { body: 'content', date: '当天日期', type: 'blue', isSticky: false },
    idempotency: '同一 externalId 再次提交时更新原记录，未提供的字段保持不变。',
  });
}

export async function POST(request: NextRequest) {
  const denied = authResponse(request);
  if (denied) return denied;

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return NextResponse.json({ success: false, error: '请求体必须是JSON对象' }, { status: 400 });
  }

  const typedPayload = payload as JsonPayload;
  const payloadError = validatePayload(typedPayload);
  if (payloadError) {
    return NextResponse.json({ success: false, error: payloadError }, { status: 400 });
  }

  try {
    const externalId = stringValue(typedPayload.externalId);
    const existing = await prisma.update.findUnique({ where: { externalId } });
    if (!existing && !stringValue(typedPayload.title)) {
      return NextResponse.json({ success: false, error: '新建时标题不能为空' }, { status: 400 });
    }
    if (!existing && !stringValue(typedPayload.content)) {
      return NextResponse.json({ success: false, error: '新建时摘要不能为空' }, { status: 400 });
    }

    const coverImage = await resolveCoverImage(typedPayload);
    const operation = existing ? 'updated' : 'created';
    const data: Record<string, unknown> = {};

    if (hasOwn(typedPayload, 'title')) data.title = stringValue(typedPayload.title);
    if (hasOwn(typedPayload, 'content')) data.content = stringValue(typedPayload.content);
    if (hasOwn(typedPayload, 'body')) data.body = String(typedPayload.body);
    if (hasOwn(typedPayload, 'tags')) data.tags = normalizeTags(typedPayload.tags);
    if (hasOwn(typedPayload, 'date')) data.date = stringValue(typedPayload.date);
    if (hasOwn(typedPayload, 'type')) data.type = stringValue(typedPayload.type);
    if (hasOwn(typedPayload, 'isSticky')) data.isSticky = typedPayload.isSticky === true;
    if (coverImage !== undefined) data.coverImage = coverImage;

    const item = existing
      ? await prisma.update.update({ where: { externalId }, data })
      : await prisma.update.create({
          data: {
            externalId,
            title: stringValue(typedPayload.title),
            content: stringValue(typedPayload.content),
            body: hasOwn(typedPayload, 'body') ? String(typedPayload.body) : stringValue(typedPayload.content),
            coverImage: coverImage || null,
            tags: hasOwn(typedPayload, 'tags') ? normalizeTags(typedPayload.tags) : null,
            date: stringValue(typedPayload.date) || new Date().toISOString().slice(0, 10),
            type: stringValue(typedPayload.type) || 'blue',
            isSticky: typedPayload.isSticky === true,
          },
        });

    await submitIndexNow(`https://www.weilai.wang/updates/${item.id}`);
    return NextResponse.json({
      success: true,
      operation,
      id: item.id,
      externalId: item.externalId,
      url: `/updates/${item.id}`,
    }, { status: operation === 'created' ? 201 : 200 });
  } catch (error) {
    if (error instanceof PayloadError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('[grokbot-updates] publish failed', error);
    return NextResponse.json({ success: false, error: '站内动态发布失败' }, { status: 500 });
  }
}
