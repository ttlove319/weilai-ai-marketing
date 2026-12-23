import { NextRequest, NextResponse } from 'next/server';
import { callArkChat } from '@/app/lib/ark-chat';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';

const RULES = `你是“未来已来”网站的企业AI解决方案内容策划。围绕主题生成一条图文动态。标题8-16个汉字；description为180-260个汉字，依次说明业务痛点、解决办法与可信价值；altText为18-35个汉字；highlights为4-6个来自description原文的短语。不得虚构数据、客户、资质或绝对化承诺。仅返回合法JSON：{"title":"","description":"","altText":"","highlights":[""]}`;

export async function POST(req: NextRequest) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await req.json().catch(() => ({}));
  const topic = String(body.topic || '').trim().slice(0, 500);
  if (!topic) return NextResponse.json({ error: '请输入创作主题' }, { status: 400 });
  try {
    const raw = await callArkChat([
      { role: 'system', content: RULES },
      { role: 'user', content: `创作主题：${topic}` },
    ], 'gallery-stories-app', { temperature: 0.65, json: true });
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('invalid response');
    const result = JSON.parse(match[0]);
    return NextResponse.json({
      title: String(result.title || '').trim(),
      description: String(result.description || '').trim(),
      altText: String(result.altText || '').trim(),
      highlights: Array.isArray(result.highlights) ? result.highlights.map(String).slice(0, 6) : [],
    });
  } catch (error) {
    console.error('App gallery generation failed:', error);
    return NextResponse.json({ error: '生成失败，请稍后重试' }, { status: 502 });
  }
}
