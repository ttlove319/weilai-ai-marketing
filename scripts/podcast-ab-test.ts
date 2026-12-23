import WebSocket from 'ws';

type Credentials = {
  appId: string;
  accessToken: string;
  secretKey?: string;
  wsUrl: string;
  resourceId: string;
  token?: string;
  cluster?: string;
};

async function fetchCreds(): Promise<Credentials> {
  const basePorts = [3000, 3001];
  let lastErr: any;
  for (const port of basePorts) {
    try {
      const res = await fetch(`http://localhost:${port}/api/doubao/podcast/token`);
      if (res.ok) {
        return await res.json() as any;
      } else {
        lastErr = new Error(`Creds endpoint error: ${res.status} on port ${port}`);
      }
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Creds endpoint unreachable on known ports');
}

function makePayload(text: string, opts: { useBase64: boolean; useAudioConfig: boolean; voice?: string }) {
  const voice = opts.voice || 'zh_female_vv_uranus_bigtts';
  const t = opts.useBase64 ? Buffer.from(text).toString('base64') : text;
  if (opts.useAudioConfig) {
    return {
      user: { uid: 'test_user' },
      audio_config: { format: 'pcm', sample_rate: 24000, voice_type: voice },
      request: { reqid: Math.random().toString(36).slice(2), text: t, text_type: 'plain', operation: 'submit' }
    };
  }
  return {
    user: { uid: 'test_user' },
    audio: { voice_type: voice, encoding: 'pcm', sample_rate: 24000 },
    request: { reqid: Math.random().toString(36).slice(2), text: t, text_type: 'plain', operation: 'submit' }
  };
}

async function runCase(name: string, connectData: any, payloads: any[]) {
  return new Promise<void>((resolve) => {
    const PROXY_URL = `ws://localhost:${process.env.PROXY_PORT || '8086'}/ws`;
    const ws = new WebSocket(PROXY_URL);

    const timer = setTimeout(() => { try { ws.close(); } catch {} resolve(); }, 20000);

    ws.on('open', () => {
      console.log(`[${name}] Connected to Proxy`);
      ws.send(JSON.stringify({ type: 'connect_podcast', data: connectData }));
    });

    ws.on('message', (data: any, isBinary: boolean) => {
      if (!isBinary) {
        const msgStr = data.toString();
        console.log(`[${name}] Text:`, msgStr);
        try {
          const msg = JSON.parse(msgStr);
          if (msg.type === 'podcast_connected') {
            console.log(`[${name}] Upstream connected, sending ${payloads.length} payload(s)...`);
            if ((connectData.url || '').includes('/api/v3/')) {
              ws.send(JSON.stringify({ type: 'podcast_start', data: {} }));
            }
            for (const p of payloads) {
              ws.send(JSON.stringify({ type: 'podcast_synthesis', data: p }));
            }
          } else if (msg.type === 'podcast_error') {
            console.log(`[${name}] Upstream error:`, msg.data?.message || msg.message);
          }
        } catch {}
      } else {
        const buf = Buffer.from(data);
        if (buf.length >= 12) {
          const msgType = buf[1] >> 4;
          const serialization = buf[2] >> 4;
          if (serialization === 1) {
            const payload = buf.slice(12).toString('utf8');
            console.log(`[${name}] Binary JSON:`, payload);
          } else if (msgType === 11 || msgType === 12) {
            console.log(`[${name}] SUCCESS: Received Audio chunk ${buf.length - 12} bytes`);
            try { ws.close(); } catch {}
            clearTimeout(timer);
            resolve();
          } else {
            console.log(`[${name}] Binary frame: type=${msgType} size=${buf.readInt32BE(8)}`);
          }
        } else if (buf.length >= 8) {
          const payload = buf.slice(8).toString('utf8');
          console.log(`[${name}] Binary (8B) JSON:`, payload);
        } else {
          console.log(`[${name}] Short binary: ${buf.length} bytes`);
        }
      }
    });

    ws.on('error', (err) => console.log(`[${name}] WS Error:`, err.message));
    ws.on('close', (code, reason) => console.log(`[${name}] Closed: ${code} ${reason}`));
  });
}

async function main() {
  const creds = await fetchCreds();
  console.log('Credentials:', { appId: creds.appId, hasSK: !!creds.secretKey, hasToken: !!creds.token, cluster: creds.cluster });
  const text = '欢迎来到未来播客。今天我们来聊聊人工智能的最新进展。';

  // Case A: v1 ws_binary, Bearer; token
  await runCase('v1-bearer-plain', {
    appId: creds.appId,
    accessToken: creds.token,
    resourceId: creds.resourceId,
    url: 'wss://openspeech.bytedance.com/api/v1/tts/ws_binary'
  }, [
    makePayload(text, { useBase64: false, useAudioConfig: false })
  ]);

  await runCase('v1-bearer-base64', {
    appId: creds.appId,
    accessToken: creds.token,
    resourceId: creds.resourceId,
    url: 'wss://openspeech.bytedance.com/api/v1/tts/ws_binary'
  }, [
    makePayload(text, { useBase64: true, useAudioConfig: false })
  ]);

  // Case B: v3 sami with AK/SK SigV4
  if (creds.secretKey) {
    await runCase('v3-sigv4-plain', {
      appId: creds.appId,
      accessToken: creds.accessToken,
      secretKey: creds.secretKey,
      resourceId: creds.resourceId,
      url: 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
    }, [
      makePayload(text, { useBase64: false, useAudioConfig: false })
    ]);

    await runCase('v3-sigv4-base64', {
      appId: creds.appId,
      accessToken: creds.accessToken,
      secretKey: creds.secretKey,
      resourceId: creds.resourceId,
      url: 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
    }, [
      makePayload(text, { useBase64: true, useAudioConfig: false })
    ]);

    await runCase('v3-sigv4-plain-audioconfig', {
      appId: creds.appId,
      accessToken: creds.accessToken,
      secretKey: creds.secretKey,
      resourceId: creds.resourceId,
      url: 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
    }, [
      makePayload(text, { useBase64: false, useAudioConfig: true })
    ]);

    await runCase('v3-sigv4-base64-audioconfig', {
      appId: creds.appId,
      accessToken: creds.accessToken,
      secretKey: creds.secretKey,
      resourceId: creds.resourceId,
      url: 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
    }, [
      makePayload(text, { useBase64: true, useAudioConfig: true })
    ]);
  } else {
    console.log('Skipping v3-sigv4 cases: no secretKey provided.');
  }
}

main().catch(e => {
  console.error('AB Test Failed:', e);
  process.exit(1);
});
