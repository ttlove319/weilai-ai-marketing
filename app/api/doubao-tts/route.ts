
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { generateTTS } from '@/app/lib/doubao-tts';
import { guardPaidApi } from '@/app/lib/paid-api-guard';

/**
 * POST /api/doubao-tts
 * 使用火山引擎 V3 WebSocket 接口进行语音合成 (支持 Large Model Voices)
 */
export async function POST(request: NextRequest) {
  try {
    const guarded = await guardPaidApi(request, {
      scope: 'doubao-tts',
      allowPublicWeb: true,
      // Current published Android builds called this endpoint before the shared
      // authenticated client was wired in. Keep a tightly limited transition
      // window; new builds use Bearer auth and this path expires automatically.
      allowLegacyAndroidUntil: '2026-12-08T15:59:59.000Z',
      publicLimits: [
        { name: 'minute', limit: 8, windowMs: 60_000 },
        { name: 'day', limit: 60, windowMs: 86_400_000 },
      ],
      authenticatedLimits: [
        { name: 'minute', limit: 20, windowMs: 60_000 },
        { name: 'day', limit: 200, windowMs: 86_400_000 },
      ],
    });
    if (guarded.response) return guarded.response;
    let requestData: unknown;
    try {
        const rawBody = await request.text();
        if (!rawBody) {
             return NextResponse.json({ error: 'Empty body' }, { status: 400 });
        }
        requestData = JSON.parse(rawBody);
    } catch {
        return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    
    const body = requestData && typeof requestData === 'object'
      ? requestData as Record<string, unknown>
      : {};
    const text = body.text;
    const voice = typeof body.voice === 'string' ? body.voice : undefined;

    if (typeof text !== 'string' || !text.trim()) {
        return NextResponse.json({ error: 'Text is required' }, { status: 400 });
    }
    if (text.length > 500) return NextResponse.json({ error: '语音内容过长' }, { status: 413 });

    const audioData = await generateTTS(text.trim(), voice, request.signal);

    // 返回 MP3/WAV 文件
    return new NextResponse(Uint8Array.from(audioData), {
        headers: {
            'Content-Type': 'audio/mpeg',
            'Content-Length': audioData.length.toString(),
            'Content-Disposition': 'attachment; filename="tts.mp3"'
        }
    });

  } catch (error: unknown) {
    console.error('[TTS API] Handler Error:', error);
    if (request.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }
    return NextResponse.json({ error: 'TTS service temporarily unavailable' }, { status: 502 });
  }
}
