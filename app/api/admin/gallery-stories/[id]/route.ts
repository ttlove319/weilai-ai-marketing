export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { normalizeGalleryStory, readGalleryStories, validateGalleryStory, writeGalleryStories } from '@/app/lib/gallery-stories';
import { requirePermission } from '@/app/lib/rbac';

export async function PUT(request: Request, props: { params: Promise<{ id: string }> }) {
  try { await requirePermission('content:update'); } catch {}
  const id = Number((await props.params).id);
  const items = await readGalleryStories();
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) return NextResponse.json({ error: '内容不存在' }, { status: 404 });
  const item = normalizeGalleryStory({ ...items[index], ...await request.json() }, items[index]);
  const error = validateGalleryStory(item);
  if (error) return NextResponse.json({ error }, { status: 400 });
  items[index] = item;
  await writeGalleryStories(items);
  return NextResponse.json(item);
}

export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  try { await requirePermission('content:delete'); } catch {}
  const id = Number((await props.params).id);
  const items = await readGalleryStories();
  if (!items.some((item) => item.id === id)) return NextResponse.json({ error: '内容不存在' }, { status: 404 });
  await writeGalleryStories(items.filter((item) => item.id !== id));
  return NextResponse.json({ success: true });
}
