import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { rateLimit } from '@/app/lib/rate-limit';
import { getSettings } from '@/app/lib/settings';
import { callAiApi } from '@/lib/services/aiService';

const allowedScenes = new Set(['image_prompt_planning', 'content_creation']);

export async function POST(request: NextRequest) {
  const user = await getAppUser(request);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: '无后台创作权限' }, { status: 403 });

  const limited = rateLimit(request, { scope: `app-ai-complete-${user.id}`, limit: 30, windowMs: 60_000 });
  if (!limited.success) {
    return NextResponse.json(
      { error: '请求过于频繁，请稍后重试' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    );
  }

  const body = await request.json().catch(() => null) as { text?: unknown; scene?: unknown; mode?: unknown } | null;
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const scene = typeof body?.scene === 'string' ? body.scene : '';
  const mode = typeof body?.mode === 'string' ? body.mode.slice(0, 80) : '';
  if (!text || text.length > 20_000) return NextResponse.json({ error: '创作内容不能为空或过长' }, { status: 400 });
  if (!allowedScenes.has(scene)) return NextResponse.json({ error: '不支持的创作场景' }, { status: 400 });

  const systemPrompt = scene === 'image_prompt_planning'
    ? '你是专业AI商业视觉提示词策划引擎。严格执行用户给出的结构、风格、比例与输出要求，只返回最终可用内容。'
    : `你是企业内容创作助手。当前创作模式：${mode || '营销文案'}。直接完成用户的创作任务，输出清晰、准确、可直接使用的中文内容。`;

  const settings = await getSettings(false);
  const result = await callAiApi(text, settings, systemPrompt, `app-creation-${user.id}-${Date.now()}`);
  if (!result?.trim()) return NextResponse.json({ error: '创作服务暂时不可用' }, { status: 503 });

  // This endpoint intentionally does not create visitor/conversation/message
  // records and does not dispatch customer-service or Feishu notifications.
  return NextResponse.json({ text: result.trim(), status: 'completed' });
}
