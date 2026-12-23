export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { normalizeGalleryStory, readGalleryStories, validateGalleryStory, writeGalleryStories } from '@/app/lib/gallery-stories';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';

export async function POST(req: NextRequest) {
  const access = await requireAppGalleryCreate(req);
  if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: '提交内容格式不正确' }, { status: 400 });
  const items = await readGalleryStories();
  const item = normalizeGalleryStory(body);
  const error = validateGalleryStory(item);
  if (error) return NextResponse.json({ error }, { status: 400 });
  item.id = items.reduce((max, current) => Math.max(max, current.id), 0) + 1;
  if (!body.order) item.order = items.length + 1;
  items.push(item);
  await writeGalleryStories(items);
  return NextResponse.json(item, { status: 201 });
}
