import { NextRequest, NextResponse } from 'next/server';
import { findAsr, sendAsrAudio, startAsr, stopAsr, subscribeAsr } from '@/app/lib/asr-stream';
import { rateLimit } from '@/app/lib/rate-limit';
export const runtime = 'nodejs';
const ipOf = (r: NextRequest) => r.headers.get('x-real-ip') || r.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
const sameOrigin = (r: NextRequest) => {
  const origin = r.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).protocol === 'https:' && new URL(origin).hostname === 'www.weilai.wang'; }
  catch { return false; }
};
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'invalid_origin' }, { status: 403 });
  const ip = ipOf(request);
  const action = request.nextUrl.searchParams.get('action');
  try {
    if (action === 'start') {
      if (!rateLimit(request, { scope: 'asr-minute', limit: 4, windowMs: 60_000 }).success) return NextResponse.json({ error: 'rate_limit' }, { status: 429 });
      return NextResponse.json({ id: await startAsr(ip) });
    }
    const session = findAsr(request.nextUrl.searchParams.get('id') || '', ip);
    if (!session) return NextResponse.json({ error: 'session_not_found' }, { status: 404 });
    if (action === 'close') { stopAsr(session); return NextResponse.json({ ok: true }); }
    if (action !== 'audio' && action !== 'finish') return NextResponse.json({ error: 'invalid_action' }, { status: 400 });
    const audio = Buffer.from(await request.arrayBuffer());
    if (audio.length > 16000) return NextResponse.json({ error: 'chunk_too_large' }, { status: 413 });
    sendAsrAudio(session, audio, action === 'finish');
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'asr_failed';
    return NextResponse.json({ error: message }, { status: message === 'asr_not_configured' ? 503 : 400 });
  }
}
export async function GET(request: NextRequest) {
  if (request.headers.get('origin') && !sameOrigin(request)) return NextResponse.json({ error: 'invalid_origin' }, { status: 403 });
  const session = findAsr(request.nextUrl.searchParams.get('id') || '', ipOf(request));
  if (!session) return NextResponse.json({ error: 'session_not_found' }, { status: 404 });
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      unsubscribe = subscribeAsr(session, event => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        if (event.type === 'closed') { unsubscribe?.(); controller.close(); }
      });
    },
    cancel() { unsubscribe?.(); stopAsr(session); },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
