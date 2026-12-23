import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';
import { submitIndexNow } from '@/app/lib/index-now';

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const id = Number((await ctx.params).id);
  const body = await req.json().catch(() => null);
  if (!body || !Number.isInteger(id)) return NextResponse.json({ error: '提交内容格式不正确' }, { status: 400 });
  if (id >= 200000) {
    const post = await prisma.userpost.update({ where: { id: id - 200000 }, data: { title: String(body.title), content: String(body.content), coverImage: body.coverImage || null } });
    await submitIndexNow(`https://www.weilai.wang/thoughts/post-${post.id}`);
    return NextResponse.json({ ...post, id, slug: `post-${post.id}`, summary: post.content.slice(0, 100), date: post.createdAt.toISOString().slice(0, 10) });
  }
  const existing = await prisma.thought.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: '畅想不存在' }, { status: 404 });
  const updated = await prisma.thought.update({ where: { id }, data: { title: String(body.title), summary: String(body.summary || ''), content: String(body.content), coverImage: body.coverImage || null, tags: body.tags || null, date: body.date || existing.date } });
  await submitIndexNow(`https://www.weilai.wang/thoughts/${existing.slug}`);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: '文章编号不正确' }, { status: 400 });
  const existing = id >= 200000 ? null : await prisma.thought.findUnique({ where: { id }, select: { slug: true } });
  if (id >= 200000) await prisma.userpost.delete({ where: { id: id - 200000 } });
  else await prisma.thought.delete({ where: { id } });
  await submitIndexNow(`https://www.weilai.wang/thoughts/${existing?.slug || `post-${id - 200000}`}`);
  return NextResponse.json({ success: true });
}
