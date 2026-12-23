import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';
import { submitIndexNow } from '@/app/lib/index-now';

function slugPart(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'article';
}

export async function POST(req: NextRequest) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await req.json().catch(() => null);
  if (!body?.title || !body?.content) return NextResponse.json({ error: '标题和正文不能为空' }, { status: 400 });
  const now = new Date();
  const article = await prisma.hotarticle.create({
    data: {
      title: String(body.title).trim(),
      slug: `${slugPart(String(body.title))}-${Date.now()}`,
      summary: String(body.summary || ''),
      content: String(body.content),
      coverImage: body.coverImage || null,
      tags: body.tags || null,
      status: 'published',
      source: 'Android App',
      publishedAt: now,
      hash: crypto.createHash('sha256').update(`${body.title}\n${body.content}\n${crypto.randomUUID()}`).digest('hex'),
    },
  });
  await submitIndexNow(`https://www.weilai.wang/hot/${article.id}`);
  return NextResponse.json(article, { status: 201 });
}
