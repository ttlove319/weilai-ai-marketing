export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { readGalleryStories } from '@/app/lib/gallery-stories';

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get('path') || '';
  if (!/^\/(?:hot|updates|thoughts|gallery)\/[^/?#]+$/.test(path)) return NextResponse.json({ target: null }, { headers: { 'Cache-Control': 'no-store' } });
  // Prefer the runtime table so a later admin category change can replace the
  // build-time gallery/update maps. Those maps are only seeded into this table.
  const stored = await prisma.contentredirect.findUnique({ where: { sourcePath: path }, select: { targetPath: true } }).catch(() => null);
  if (stored?.targetPath) return NextResponse.json({ target: stored.targetPath }, { headers: { 'Cache-Control': 'no-store' } });
  if (path.startsWith('/gallery/')) {
    const id = Number(path.slice('/gallery/'.length));
    const story = (await readGalleryStories().catch(() => [])).find((item) => item.id === id);
    if (story?.redirectTo) return NextResponse.json({ target: story.redirectTo }, { headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json({ target: null }, { headers: { 'Cache-Control': 'no-store' } });
}
