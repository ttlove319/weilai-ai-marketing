export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { normalizeGalleryStory, readGalleryStories, validateGalleryStory, writeGalleryStories } from '@/app/lib/gallery-stories';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';
import { submitIndexNow } from '@/app/lib/index-now';

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const { id } = await context.params;
  const numericId = Number(id);
  const body = await req.json().catch(() => null);
  if (!body || !Number.isInteger(numericId)) return NextResponse.json({ error: '提交内容格式不正确' }, { status: 400 });
  const items = await readGalleryStories();
  const index = items.findIndex(item => item.id === numericId);
  if (index < 0) return NextResponse.json({ error: '内容不存在' }, { status: 404 });
  const item = normalizeGalleryStory({ ...body, id: numericId }, items[index]);
  const error = validateGalleryStory(item);
  if (error) return NextResponse.json({ error }, { status: 400 });
  items[index] = item;
  await writeGalleryStories(items);
  await submitIndexNow(`https://www.weilai.wang/gallery/${numericId}`);
  return NextResponse.json(item);
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });
  const numericId = Number((await context.params).id);
  if (!Number.isInteger(numericId)) return NextResponse.json({ error: '内容编号不正确' }, { status: 400 });
  const items = await readGalleryStories();
  if (!items.some(item => item.id === numericId)) return NextResponse.json({ error: '内容不存在' }, { status: 404 });
  await writeGalleryStories(items.filter(item => item.id !== numericId));
  await submitIndexNow(`https://www.weilai.wang/gallery/${numericId}`);
  return NextResponse.json({ success: true });
}
