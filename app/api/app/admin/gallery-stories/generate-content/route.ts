import { NextRequest, NextResponse } from 'next/server';
import { callArkChat } from '@/app/lib/ark-chat';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';

const MAX_LENGTH = 600;
const CONTACT = '你也想把这套方法用到自己的业务里？欢迎留言或通过[联系我们](/contact)说说你的场景。';
const COMMON = `依据标题、摘要和关键词创作社交媒体营销正文。使用简单直白的中文、短句和短段，让非专业读者也能快速看懂。先抛出一个真实场景或痛点，再说清可执行的做法和价值。结尾必须有自然的营销钩子：用一个问题、可获得的收益或下一步行动，引导读者留言、私信或联系。不得虚构数据、客户、资质和效果承诺，不要写空泛口号。只输出Markdown正文。`;
const MOMENTS = `${COMMON}写成微信朋友圈风格：像真实的从业者分享亲身观察，口语化、有温度，开头2句内说出痛点或反差；全文180-300字，5-8个短段；可用2-4个恰当emoji，不使用堆砌标题。`;
const XIAOHONGSHU = `${COMMON}写成小红书风格：前3句必须抓人，可用反差、痛点或结果预期开场；中间用3-5个要点说清做法；全文220-380字，适量使用emoji；结尾另起一行添加4-6个与主题高度相关的#话题标签。`;
const MARKETING = `创作一篇营销软文，只输出Markdown正文。全文必须严格按以下顺序展开：第一部分从企业当下正在面对的真实现实问题切入，说明问题为什么会影响效率、获客或经营；第二部分给出技术方面的解决思路，讲清可以采用的系统、AI能力、数据或流程方法，以及落地步骤和价值；第三部分用自然的营销钩子收尾，引导读者思考自己的业务场景。不得虚构数据、客户、资质和效果承诺，不要写空泛口号。结尾必须且只能使用这句话，不得改写或重复追加：${CONTACT}`;

function clean(value: string) {
  return value.trim().replace(/^```(?:markdown|md)?\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();
}

function fit(value: string, exactContact = false) {
  let content = clean(value);
  if (exactContact) content = content.split(CONTACT).join('').trim();
  if (!content.includes('/contact')) content += `\n\n${CONTACT}`;
  if (Array.from(content).length <= MAX_LENGTH) return content;
  const room = MAX_LENGTH - Array.from(CONTACT).length - 2;
  const prefix = Array.from(content).slice(0, room).join('');
  const end = Math.max(prefix.lastIndexOf('。'), prefix.lastIndexOf('！'), prefix.lastIndexOf('？'));
  return `${(end > room * .55 ? prefix.slice(0, end + 1) : prefix).trim()}\n\n${CONTACT}`;
}

export async function POST(req: NextRequest) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await req.json().catch(() => ({}));
  const title = String(body.title || '').trim().slice(0, 200);
  const description = String(body.description || '').trim().slice(0, 3000);
  const highlights = Array.isArray(body.highlights) ? body.highlights.map(String).slice(0, 8) : [];
  const mode = body.mode === 'xiaohongshu'
    ? 'xiaohongshu'
    : (body.mode === 'marketing' || body.mode === 'softarticle')
      ? 'marketing'
      : 'moments';
  if (!title || !description) return NextResponse.json({ error: '请先填写标题和摘要' }, { status: 400 });
  try {
    const content = await callArkChat([
      { role: 'system', content: mode === 'xiaohongshu' ? XIAOHONGSHU : mode === 'marketing' ? MARKETING : MOMENTS },
      { role: 'user', content: `标题：${title}\n摘要：${description}\n关键词：${highlights.join('、') || '无'}` },
    ], 'gallery-stories-app-content', { temperature: 0.7 });
    if (Array.from(clean(content)).length < 80) throw new Error('incomplete response');
    return NextResponse.json({ content: fit(content, mode === 'marketing') });
  } catch (error) {
    console.error('App gallery content generation failed:', error);
    return NextResponse.json({ error: '详细内容生成失败，请稍后重试' }, { status: 502 });
  }
}
