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
  if (id >= 100000) {
    const post = await prisma.userpost.update({ where: { id: id - 100000 }, data: { title: String(body.title), content: String(body.content), coverImage: body.coverImage || null, status: body.status || 'published' } });
    await submitIndexNow(`https://www.weilai.wang/hot/${id}`);
    return NextResponse.json({ ...post, id, summary: post.content.slice(0, 100), publishedAt: post.createdAt });
  }
  const existing = await prisma.hotarticle.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: '文章不存在' }, { status: 404 });
  const updated = await prisma.hotarticle.update({ where: { id }, data: { title: String(body.title), summary: String(body.summary || ''), content: String(body.content), coverImage: body.coverImage || null, tags: body.tags || null, status: body.status || existing.status } });
  await submitIndexNow(`https://www.weilai.wang/hot/${id}`);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: '文章编号不正确' }, { status: 400 });
  if (id >= 100000) await prisma.userpost.delete({ where: { id: id - 100000 } });
  else await prisma.hotarticle.update({ where: { id }, data: { status: 'deleted', deletedAt: new Date() } });
  await submitIndexNow(`https://www.weilai.wang/hot/${id}`);
  return NextResponse.json({ success: true });
}
