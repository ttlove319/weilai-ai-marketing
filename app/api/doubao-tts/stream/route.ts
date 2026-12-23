
import { NextRequest, NextResponse } from 'next/server';
import { generateTTS } from '@/app/lib/doubao-tts';
import { getSettings } from '@/app/lib/settings';
import { guardPaidApi } from '@/app/lib/paid-api-guard';

// Allow this route to be dynamic and support streaming
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const guarded = await guardPaidApi(request, {
        scope: 'doubao-tts-stream',
        authenticatedLimits: [
            { name: 'minute', limit: 10, windowMs: 60_000 },
            { name: 'day', limit: 100, windowMs: 86_400_000 },
        ],
    });
    if (guarded.response) return guarded.response;

    const searchParams = request.nextUrl.searchParams;
    const text = searchParams.get('text');
    let voice = searchParams.get('voice');

    if (!text) {
        return new NextResponse('Missing text parameter', { status: 400 });
    }
    if (text.length > 500) {
        return new NextResponse('Text too long', { status: 413 });
    }

    try {
        if (!voice) {
            // Check settings or default
            const settings = await getSettings();
            voice = settings.podcast?.voice || 'zh_female_cancan_mars_bigtts';
        }

        // Buffer before responding so upstream candidate fallback cannot close the
        // HTTP response with a misleading 200 status and a zero-byte audio body.
        const audio = await generateTTS(text, voice);
        if (!audio.length) throw new Error('TTS returned empty audio');

        // Return a stream response with correct content type
        return new NextResponse(new Uint8Array(audio), {
            headers: {
                'Content-Type': 'audio/mpeg',
                'Content-Length': String(audio.length),
                'Cache-Control': 'no-store',
            },
        });

    } catch (error: any) {
        console.error('[TTS Stream] Error:', error);
        return new NextResponse(error.message || 'Internal Server Error', { status: 500 });
    }
}
