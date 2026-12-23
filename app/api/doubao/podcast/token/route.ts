
import { NextResponse } from 'next/server';
import { getSettings } from '@/app/lib/settings';
import { cookies } from 'next/headers';
import { verifyToken } from '@/app/lib/jwt';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const authToken = cookieStore.get('auth_token')?.value;
    if (!authToken || !(await verifyToken(authToken))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const settings = await getSettings(false); // Get unmasked (decrypted)
    
    if (!settings.podcast?.appId || !settings.podcast?.accessToken) {
        return NextResponse.json({ error: 'Podcast service not configured' }, { status: 503 });
    }

    const doubao = settings.doubao || {};
    // Derive Bearer-style token for v1/ws_binary
    let bearerToken = doubao.apiKey || process.env.VOLC_TOKEN || process.env.VOLC_ACCESS_TOKEN || '';
    if (bearerToken && bearerToken.startsWith('AKLT') && doubao.apiSecret) {
        bearerToken = doubao.apiSecret;
    }
    const cluster = process.env.VOLC_TTS_CLUSTER || process.env.VOLC_CLUSTER || 'volcano_tts';

    return NextResponse.json({
        appId: settings.podcast.appId,
        accessToken: settings.podcast.accessToken,
        secretKey: settings.podcast.secretKey, // Return secretKey for AK/SK auth
        wsUrl: settings.podcast.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts',
        resourceId: settings.podcast.resourceId || 'volc.service_type.10050',
        voiceId: 'zh_female_vv_uranus_bigtts', // Default Podcast Voice
        // v1/ws_binary compatibility fields
        token: bearerToken,
        cluster
    });
  } catch (error) {
    console.error('Fetch podcast token error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
