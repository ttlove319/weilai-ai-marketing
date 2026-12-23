
// WebSocket Proxy Route - Trigger Rebuild
import { NextRequest, NextResponse } from 'next/server';
import { createWebSocketProxy } from '@/lib/websocketProxy';
import { guardPaidApi } from '@/app/lib/paid-api-guard';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const guarded = await guardPaidApi(request, {
      scope: 'doubao-podcast-proxy',
      authenticatedLimits: [{ name: 'hour', limit: 2, windowMs: 3_600_000 }],
    });
    if (guarded.response) return guarded.response;
    if (!guarded.access.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const proxy = createWebSocketProxy({ port: 8081, path: '/ws', debug: true });
    proxy.start();
    return NextResponse.json({ success: true, message: 'WebSocket Proxy Started on port 8081' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
