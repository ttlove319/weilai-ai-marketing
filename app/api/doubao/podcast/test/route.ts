import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'node:crypto';
import WebSocket from 'ws';
import { verifyToken } from '@/app/lib/jwt';
import { getSettings } from '@/app/lib/settings';
import { EventType, MsgType, MsgTypeFlagBits, ProtocolMessage } from '@/lib/volcengine/protocol';

export const dynamic = 'force-dynamic';

const DEFAULT_ENDPOINT = 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts';

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token || !(await verifyToken(token))) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const settings = await getSettings(false);
    const appId = settings.podcast?.appId || settings.doubao?.appId;
    const accessToken = settings.podcast?.accessToken || settings.doubao?.apiKey;
    const appKey = settings.podcast?.appKey || process.env.VOLC_PODCAST_APP_KEY || 'aGjiRDfUWi';
    const resourceId = settings.podcast?.resourceId || process.env.VOLC_PODCAST_RESOURCE_ID || 'volc.service_type.10050';
    const endpoint = settings.podcast?.wsUrl || process.env.VOLC_PODCAST_WS_URL || DEFAULT_ENDPOINT;

    if (!appId || !accessToken) {
      return NextResponse.json({ success: false, message: '请先保存 App ID 和 Access Token' }, { status: 400 });
    }

    const url = new URL(endpoint);
    if (url.protocol !== 'wss:' || url.hostname !== 'openspeech.bytedance.com') {
      return NextResponse.json({ success: false, message: 'WebSocket URL 必须使用火山引擎官方 WSS 地址' }, { status: 400 });
    }

    const result = await new Promise<{ success: boolean; message: string }>((resolve) => {
      let settled = false;
      const finish = (value: { success: boolean; message: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { ws.close(); } catch (_) {}
        resolve(value);
      };
      const ws = new WebSocket(url, {
        perMessageDeflate: false,
        headers: {
          'X-Api-App-Id': appId,
          'X-Api-App-Key': appKey,
          'X-Api-Access-Key': accessToken,
          'X-Api-Resource-Id': resourceId,
          'X-Api-Connect-Id': crypto.randomUUID()
        }
      });
      const timer = setTimeout(() => finish({ success: false, message: 'V3 握手超时，请检查播客资源授权' }), 15000);

      ws.on('open', () => {
        const message = new ProtocolMessage(MsgType.FULL_CLIENT_REQUEST, MsgTypeFlagBits.WITH_EVENT);
        message.event = EventType.START_CONNECTION;
        message.payload = Buffer.from('{}');
        ws.send(message.marshal());
      });
      ws.on('message', (data: any) => {
        try {
          const message = ProtocolMessage.unmarshal(Buffer.from(data as any));
          if (message.event === EventType.CONNECTION_STARTED) {
            const closeMessage = new ProtocolMessage(MsgType.FULL_CLIENT_REQUEST, MsgTypeFlagBits.WITH_EVENT);
            closeMessage.event = EventType.FINISH_CONNECTION;
            closeMessage.payload = Buffer.from('{}');
            ws.send(closeMessage.marshal(), () => finish({ success: true, message: `V3 播客连接成功，Resource ID: ${resourceId}` }));
          } else if (message.type === MsgType.ERROR || message.event === EventType.CONNECTION_FAILED) {
            const detail = message.payload?.toString('utf8');
            finish({ success: false, message: detail || `连接失败 (${message.errorCode || message.event})` });
          }
        } catch (_) {
          finish({ success: false, message: '无法解析 V3 握手响应' });
        }
      });
      ws.on('unexpected-response', (_request, response) => finish({ success: false, message: `握手失败，HTTP ${response.statusCode}` }));
      ws.on('error', (error) => finish({ success: false, message: `连接失败：${error.message}` }));
    });

    return NextResponse.json(result, { status: result.success ? 200 : 502 });
  } catch (error) {
    console.error('[Podcast Test] Error:', error);
    return NextResponse.json({ success: false, message: '播客连接测试失败' }, { status: 500 });
  }
}
