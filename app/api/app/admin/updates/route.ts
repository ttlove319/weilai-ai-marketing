import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';
import { submitIndexNow } from '@/app/lib/index-now';

export async function POST(req: NextRequest) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await req.json().catch(() => null);
  if (!body?.title || !(body?.body ?? body?.content)) return NextResponse.json({ error: '标题和正文不能为空' }, { status: 400 });
  const articleBody = String(body.body ?? body.content);
  const summary = String(body.summary ?? body.content ?? '');
  const item = await prisma.update.create({
    data: {
      title: String(body.title).trim(),
      content: summary,
      body: articleBody,
      coverImage: body.coverImage || null,
      tags: body.tags || null,
      date: new Date().toISOString().slice(0, 10),
      type: 'blue',
      isSticky: false,
    },
  });
  await submitIndexNow(`https://www.weilai.wang/updates/${item.id}`);
  return NextResponse.json(item, { status: 201 });
}
