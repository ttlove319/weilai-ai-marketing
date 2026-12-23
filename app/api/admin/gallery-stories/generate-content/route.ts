import { NextResponse } from 'next/server';
import { callArkChat } from '@/app/lib/ark-chat';
import { checkPermission } from '@/app/lib/rbac';

const RULES = `你是“未来已来”网站的资深业务编辑。依据提供的标题、摘要和关键词，写一篇能让潜在客户愿意继续交流的图文文章正文。

写作方式：
- 开头用一两句话点出一个真实、具体的业务困扰，让读者马上觉得“这说的就是我”。不要复述摘要，也不要虚构某家客户的故事。
- 用短段落说清我们会怎样处理这个问题、哪些地方需要按企业实际情况判断；把优势落在具体做法上，不要堆功能词。
- 结尾自然邀请读者带着业务场景或当前难题，通过[联系我们](/contact)沟通。不要编造电话、微信号或免费承诺。

文风：像一条认真写的微信朋友圈或小红书分享，易扫读、有画面感、有温度，但保持专业，不故作夸张。全文目标 280–420 字，绝不超过 500 字；3–5 个短段落，每段不超过 3 句话。可用 1–2 个贴合主题的小标题，不写长篇引言。自然使用关键词，不要堆砌。
不要使用“在当今时代”“随着科技发展”“赋能”“助力”“全方位”“一站式”“无缝衔接”“首先/其次/最后”“综上所述”等套话，不要写“本文将介绍”、虚构引用或重复摘要中的整句。
直接输出 Markdown 正文，不要 JSON、解释文字或代码围栏。`;

function cleanContent(raw: string): string {
  let content = raw.trim();
  // Some models still wrap plain Markdown in a code fence or JSON despite the prompt.
  if (content.startsWith('{')) {
    try {
      const parsed = JSON.parse(content);
      if (typeof parsed.content === 'string') content = parsed.content.trim();
    } catch {
      const match = content.match(/^\{\s*"content"\s*:\s*"([\s\S]*)"\s*\}$/);
      if (match) content = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    }
  }
  content = content.replace(/^```(?:markdown|md)?\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();
  return content;
}

const MAX_LENGTH = 600;
const CONTACT_LINE = '有类似困扰？可以通过[联系我们](/contact)说说你的场景，我们一起找合适的做法。';
const lengthOf = (value: string) => Array.from(value).length;

function fitContent(value: string): string {
  let content = value.trim();
  if (!content.includes('/contact')) content += `\n\n${CONTACT_LINE}`;
  if (lengthOf(content) <= MAX_LENGTH) return content;

  // Last resort if the model ignored the length limit twice: retain complete sentences
  // and leave room for the contact path instead of cutting a Markdown link in half.
  const allowance = MAX_LENGTH - lengthOf(CONTACT_LINE) - 2;
  const prefix = Array.from(content).slice(0, allowance).join('');
  const lastSentence = Math.max(prefix.lastIndexOf('。'), prefix.lastIndexOf('！'), prefix.lastIndexOf('？'));
  const shortened = (lastSentence > allowance * .55 ? prefix.slice(0, lastSentence + 1) : prefix.replace(/\[[^\]]*$/, '').trimEnd() + '。').trim();
  return `${shortened}\n\n${CONTACT_LINE}`;
}

export async function POST(request: Request) {
  if (!await checkPermission('content:create') && !await checkPermission('content:update')) {
    return NextResponse.json({ error: '无权生成内容' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const title = String(body.title || '').trim().slice(0, 200);
  const description = String(body.description || '').trim().slice(0, 3000);
  const highlights = Array.isArray(body.highlights) ? body.highlights.map(String).slice(0, 8) : [];
  if (!title || !description) return NextResponse.json({ error: '请先填写标题和摘要' }, { status: 400 });

  try {
    let content = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const raw = await callArkChat([
        { role: 'system', content: RULES },
        { role: 'user', content: `文章资料：\n标题：${title}\n摘要：${description}\n关键词：${highlights.join('、') || '无'}${attempt ? '\n上一版过短或与摘要重复，请补充具体做法和判断依据。' : ''}` },
      ], 'gallery-stories-content', { temperature: 0.7 });
      content = cleanContent(raw);
      if (lengthOf(content) >= 100 && content !== description && !content.startsWith('{')) break;
    }
    if (lengthOf(content) < 100 || content === description || content.startsWith('{')) {
      return NextResponse.json({ error: '生成内容不完整，请再试一次' }, { status: 502 });
    }
    if (lengthOf(content) + (content.includes('/contact') ? 0 : lengthOf(CONTACT_LINE) + 2) > MAX_LENGTH) {
      try {
        const shortened = await callArkChat([
          { role: 'system', content: '请把下面的中文营销短文压缩到 300–420 字，保留现实问题、具体做法、我们的优势和[联系我们](/contact)入口。不添加新事实。只输出精简后的 Markdown 正文。' },
          { role: 'user', content },
        ], 'gallery-stories-content-shortener', { temperature: 0.35 });
        const candidate = cleanContent(shortened);
        if (lengthOf(candidate) >= 100 && !candidate.startsWith('{')) content = candidate;
      } catch (error) {
        console.warn('Gallery story content shortening failed; using safe length limit:', error);
      }
    }
    return NextResponse.json({ content: fitContent(content) });
  } catch (error) {
    console.error('Gallery story content generation failed:', error);
    return NextResponse.json({ error: '模型服务暂时不可用，请稍后重试' }, { status: 502 });
  }
}
