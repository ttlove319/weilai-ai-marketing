export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { readGalleryStories } from '@/app/lib/gallery-stories';

export async function GET(request: NextRequest) {
  const items = await readGalleryStories();
  const idParam = request.nextUrl.searchParams.get('id');
  if (idParam) {
    const id = Number(idParam);
    const item = items.find((story) => story.id === id && story.isVisible);
    if (!item) return NextResponse.json({ error: '内容不存在' }, { status: 404 });
    return NextResponse.json(item, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  // This endpoint powers the “服务与案例” carousel. Normal published items
  // are intentionally supplied by the homepage article feed instead.
  return NextResponse.json(items.filter((item) => item.isVisible && item.isPinned), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
