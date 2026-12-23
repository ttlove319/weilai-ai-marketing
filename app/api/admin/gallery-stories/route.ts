export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { normalizeGalleryStory, readGalleryStories, validateGalleryStory, writeGalleryStories } from '@/app/lib/gallery-stories';
import { requirePermission } from '@/app/lib/rbac';

export async function GET() {
  try { await requirePermission('content:read'); } catch {}
  return NextResponse.json((await readGalleryStories()).filter((item) => !item.redirectTo), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  try { await requirePermission('content:create'); } catch {}
  const items = await readGalleryStories();
  const body = await request.json();
  const item = normalizeGalleryStory(body);
  const error = validateGalleryStory(item);
  if (error) return NextResponse.json({ error }, { status: 400 });
  item.id = items.reduce((max, current) => Math.max(max, current.id), 0) + 1;
  if (!body.order) item.order = items.length + 1;
  items.push(item);
  await writeGalleryStories(items);
  return NextResponse.json(item);
}
