import { NextRequest, NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { uploadDirectory } from '@/app/lib/upload-storage';
import { guardPaidApi } from '@/app/lib/paid-api-guard';

const TOAPIS_URL = 'https://toapis.cn/v1/images/generations';
const ALLOWED_SIZES = new Set(['1:1', '16:9', '9:16', '4:3', '3:4']);
const ALLOWED_RESOLUTIONS = new Set(['1k', '2k', '4k']);

function inferSize(prompt: string, requested: unknown): string {
  const normalized = prompt.toLowerCase().replace(/：/g, ':').replace(/比/g, ':').replace(/\s/g, '');
  if (/9[:/]16/.test(normalized) || /竖版|竖屏/.test(normalized)) return '9:16';
  if (/16[:/]9/.test(normalized) || /横版|横屏/.test(normalized)) return '16:9';
  if (/3[:/]4/.test(normalized)) return '3:4';
  if (/4[:/]3/.test(normalized)) return '4:3';
  return ALLOWED_SIZES.has(String(requested)) ? String(requested) : '1:1';
}

function structuredPrompt(prompt: string, size: string): string {
  const explicitlyWantsLogo = /(?:添加|加入|放置|需要|保留|带有|包含).{0,8}(?:logo|标志|徽标)/i.test(prompt);
  const explicitlyWantsQr = /(?:添加|加入|放置|需要|保留|带有|包含).{0,8}(?:二维码|qr)/i.test(prompt);
  const explicitNoText = /(?:不要|禁止|去掉|移除|不出现|无).{0,8}(?:文字|文本|字体|文案)/i.test(prompt);
  const constraints = [
    `输出画幅必须为 ${size}。`,
    '严格遵循用户原始描述中的颜色、构图、主体、位置和否定要求，不得自行添加用户没有明确要求的营销元素。',
    !explicitlyWantsLogo ? '禁止出现任何 Logo、品牌标志或徽标。' : '',
    !explicitlyWantsQr ? '禁止出现二维码、QR Code 或类似二维码的方块图案。' : '',
    '禁止出现水印、平台角标、签名或无关小字。',
    explicitNoText ? '画面中禁止出现任何文字、字母和数字。' : '',
    '凡是用户使用“不要、禁止、去掉、移除、不出现、无、要不要”等表达提到的元素，一律不得生成。',
  ].filter(Boolean).join('\n');
  return `【用户原始要求】\n${prompt}\n\n【必须执行的生成约束】\n${constraints}`;
}

function readImage(result: any): { url?: string; base64?: string } {
  const image = result?.data?.[0] || result?.result?.data?.[0] || result?.data?.result?.data?.[0] || result?.data?.images?.[0] || result?.data?.output?.[0] || result?.data?.result?.[0] || result?.images?.[0] || result?.output?.[0] || result?.result?.[0] || result?.data || result;
  if (typeof image === 'string') return image.startsWith('http') ? { url: image } : { base64: image };
  return {
    url: image?.url || image?.image_url,
    base64: image?.b64_json || image?.base64 || image?.image_base64,
  };
}

function readTaskId(result: any): string {
  return String(result?.task_id || result?.taskId || result?.id || result?.data?.task_id || result?.data?.taskId || result?.data?.id || '').trim();
}

function readStatus(result: any): string {
  return String(result?.status || result?.state || result?.data?.status || result?.data?.state || '').toLowerCase();
}

async function imageResponse(image: { url?: string; base64?: string }, extra: Record<string, unknown> = {}) {
  let buffer: Buffer;
  let extension = 'png';
  if (image.url) {
    const source = new URL(image.url);
    if (source.protocol !== 'https:') return NextResponse.json({ error: '图片地址不安全' }, { status: 502 });
    const response = await fetch(source, { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
    if (!response.ok) return NextResponse.json({ error: '生成图片保存失败' }, { status: 502 });
    const type = response.headers.get('content-type') || '';
    extension = type.includes('webp') ? 'webp' : type.includes('jpeg') ? 'jpg' : 'png';
    buffer = Buffer.from(await response.arrayBuffer());
  } else {
    if (!image.base64) return NextResponse.json({ error: '图片服务未返回有效图片' }, { status: 502 });
    const cleanBase64 = image.base64.replace(/^data:image\/\w+;base64,/, '');
    buffer = Buffer.from(cleanBase64, 'base64');
  }
  if (!buffer.length) return NextResponse.json({ error: '图片数据为空' }, { status: 502 });
  if (buffer.length > 20 * 1024 * 1024) return NextResponse.json({ error: '生成图片文件过大' }, { status: 502 });
  const filename = `ai-image-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${extension}`;
  const uploadDir = path.join(uploadDirectory, 'ai');
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, filename), buffer);
  return NextResponse.json({ success: true, url: `/api/static/ai/${filename}`, ...extra });
}

export async function GET(request: NextRequest) {
  try {
    const guarded = await guardPaidApi(request, {
      scope: 'ai-image-query',
      authenticatedLimits: [{ name: 'minute', limit: 90, windowMs: 60_000 }],
    });
    if (guarded.response) return guarded.response;
    if (!guarded.access.isAdmin) return NextResponse.json({ error: '无图片生成权限' }, { status: 403 });

    const taskId = new URL(request.url).searchParams.get('taskId')?.trim() || '';
    if (!taskId) return NextResponse.json({ error: '缺少图片任务ID' }, { status: 400 });
    const apiKey = process.env.TOAPIS_API_KEY?.trim();
    if (!apiKey) return NextResponse.json({ error: 'TOAPIS_API_KEY 未配置' }, { status: 503 });
    const response = await fetch(`${TOAPIS_URL}/${encodeURIComponent(taskId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    const raw = await response.text();
    let result: any;
    try { result = JSON.parse(raw); } catch { result = null; }
    if (!response.ok) return NextResponse.json({ error: result?.error?.message || result?.error || `任务查询失败（${response.status}）` }, { status: response.status });
    const image = readImage(result);
    if (image.url || image.base64) return imageResponse(image, { taskId, status: 'completed' });
    const status = readStatus(result) || 'pending';
    if (['failed', 'error', 'cancelled', 'canceled'].includes(status)) {
      return NextResponse.json({ success: false, pending: false, taskId, status, error: result?.error?.message || result?.message || '图片生成任务失败' });
    }
    return NextResponse.json({ success: false, pending: true, taskId, status });
  } catch (error: any) {
    console.error('[TOAPIS image] query error', error);
    return NextResponse.json({ error: '图片任务查询异常' }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const guarded = await guardPaidApi(request, {
      scope: 'ai-image-generate',
      authenticatedLimits: [
        { name: 'minute', limit: 8, windowMs: 60_000 },
        { name: 'day', limit: 80, windowMs: 86_400_000 },
      ],
    });
    if (guarded.response) return guarded.response;
    if (!guarded.access.isAdmin) return NextResponse.json({ error: '无图片生成权限' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const prompt = String(body.prompt || '').trim().slice(0, 4000);
    const size = inferSize(prompt, body.size);
    const resolution = ALLOWED_RESOLUTIONS.has(body.resolution) ? body.resolution : '1k';
    if (!prompt) return NextResponse.json({ error: '请输入图片提示词' }, { status: 400 });

    const apiKey = process.env.TOAPIS_API_KEY?.trim();
    if (!apiKey) return NextResponse.json({ error: 'TOAPIS_API_KEY 未配置' }, { status: 503 });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    let response: Response;
    try {
      response = await fetch(TOAPIS_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-image-2', prompt: structuredPrompt(prompt, size), size, resolution, n: 1 }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const raw = await response.text();
    let result: any;
    try { result = JSON.parse(raw); } catch { result = null; }
    if (!response.ok) {
      console.error('[TOAPIS image] request failed', response.status, raw.slice(0, 500));
      return NextResponse.json({ error: result?.error?.message || result?.error || `图片服务请求失败（${response.status}）` }, { status: response.status });
    }

    const image = readImage(result);
    if (image.url || image.base64) return imageResponse(image, { size, resolution, status: 'completed' });
    const taskId = readTaskId(result);
    if (!taskId) return NextResponse.json({ error: '图片服务未返回任务ID' }, { status: 502 });
    return NextResponse.json({ success: false, pending: true, taskId, status: readStatus(result) || 'pending', size, resolution });
  } catch (error: any) {
    const message = error?.name === 'AbortError' ? '图片生成超时' : '图片生成服务异常';
    console.error('[TOAPIS image] handler error', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
