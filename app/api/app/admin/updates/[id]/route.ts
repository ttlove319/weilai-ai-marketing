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
  if (id >= 300000) {
    const post = await prisma.userpost.update({ where: { id: id - 300000 }, data: { title: String(body.title), content: String(body.body ?? body.content), coverImage: body.coverImage || null } });
    await submitIndexNow(`https://www.weilai.wang/updates/${id}`);
    return NextResponse.json({ ...post, id, body: post.content, date: post.createdAt.toISOString().slice(0, 10), type: body.type || 'purple' });
  }
  const existing = await prisma.update.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: '动态不存在' }, { status: 404 });
  const articleBody = String(body.body ?? body.content);
  const summary = String(body.summary ?? body.content ?? '');
  const updated = await prisma.update.update({ where: { id }, data: { title: String(body.title), content: summary, body: articleBody, coverImage: body.coverImage || null, tags: body.tags || null, date: body.date || existing.date, type: body.type || existing.type } });
  await submitIndexNow(`https://www.weilai.wang/updates/${id}`);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: '动态编号不正确' }, { status: 400 });
  if (id >= 300000) await prisma.userpost.delete({ where: { id: id - 300000 } });
  else await prisma.update.delete({ where: { id } });
  await submitIndexNow(`https://www.weilai.wang/updates/${id}`);
  return NextResponse.json({ success: true });
}
