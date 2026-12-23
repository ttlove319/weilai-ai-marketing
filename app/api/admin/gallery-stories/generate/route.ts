import { NextResponse } from 'next/server';
import { callArkChat } from '@/app/lib/ark-chat';

const CREATION_RULES = `
你是“未来已来”网站的企业AI解决方案内容策划。请围绕用户主题生成一条首页图文动态。
创作规则：
1. 标题 8-16 个汉字，直接表达客户价值，不使用夸张、绝对化或虚假承诺。
2. description 为 180-260 个汉字，结构依次为：客户场景或痛点、解决方案与能力、可验证的业务价值；语言专业、具体、可信。
3. altText 为 18-35 个汉字，准确描述图片主题并自然包含业务关键词，兼顾无障碍与搜索优化。
4. highlights 输出 4-6 个短语，每个 4-16 个汉字，必须来自 description 中的原文，可用于正文重点高亮。
5. 不编造客户名称、数据、资质、排名、案例或效果承诺；避免“第一、唯一、保证、百分百”等表述。
6. 保持简体中文，AI、GEO、SEO、APP、H5 等标准缩写可保留。
7. 仅返回合法 JSON，不要 Markdown：{"title":"","description":"","altText":"","highlights":[""]}`;

export async function POST(request: Request) {
  const { topic } = await request.json().catch(() => ({}));
  if (!String(topic || '').trim()) return NextResponse.json({ error: '请输入创作主题' }, { status: 400 });
  let raw: string;
  try {
    raw = await callArkChat([
      { role: 'system', content: CREATION_RULES },
      { role: 'user', content: `创作主题：${String(topic).trim()}` },
    ], 'gallery-stories', { temperature: 0.65, json: true });
  } catch (error) {
    console.error('Gallery story Ark generation failed:', error);
    return NextResponse.json({ error: '大模型调用失败，请稍后重试' }, { status: 502 });
  }
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return NextResponse.json({ error: '大模型返回格式不正确，请重试' }, { status: 502 });
  try {
    const result = JSON.parse(match[0]);
    return NextResponse.json({
      title: String(result.title || '').trim(),
      description: String(result.description || '').trim(),
      altText: String(result.altText || '').trim(),
      highlights: Array.isArray(result.highlights) ? result.highlights.map(String).slice(0, 6) : [],
    });
  } catch {
    return NextResponse.json({ error: '大模型返回格式不正确，请重试' }, { status: 502 });
  }
}
