import { NextResponse } from 'next/server';
import { readCachedSegmentFile } from '@/app/lib/proactive-welcome-server';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const audio = await readCachedSegmentFile(filename);
  if (!audio) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return new NextResponse(new Uint8Array(audio), {
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(audio.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}