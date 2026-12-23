
import WebSocket from 'ws';

async function runTest() {
    const PROXY_URL = 'ws://localhost:8085/ws';
    const ws = new WebSocket(PROXY_URL);

    // Get credentials from API (start fetching early, but don't block event registration)
    const credentialsPromise = fetch('http://localhost:3000/api/doubao/podcast/token').then(r => r.json() as Promise<any>);
    let credentialsCache: any = null;

    ws.on('open', () => {
        console.log('Connected to Proxy');
        
        // 1. Send connect command
        (async () => {
            try {
                const credentials = await credentialsPromise;
                credentialsCache = credentials;
                const connectMsg = JSON.stringify({
                    type: 'connect_podcast',
                    data: {
                        appId: credentials.appId,
                        // For v1 ws_binary, use Bearer token
                        accessToken: credentials.token || credentials.accessToken,
                        resourceId: credentials.resourceId,
                        // Fallback to v1 endpoint with Bearer mode (omit secretKey)
                        url: 'wss://openspeech.bytedance.com/api/v1/tts/ws_binary'
                    }
                });
                console.log('Sending connect_podcast message...');
                ws.send(connectMsg);
            } catch (err) {
                console.error('Failed to fetch credentials:', err);
            }
        })();
    });

    ws.on('message', (data: any, isBinary: boolean) => {
        console.log(`Received message: isBinary=${isBinary}, length=${data.length || data.byteLength}`);
        
        if (!isBinary) {
            const msgStr = data.toString();
            console.log('Proxy Text Payload:', msgStr);
            const msg = JSON.parse(msgStr);
            if (msg.type === 'podcast_connected') {
                console.log('Upstream Connected (text)! Sending Binary Synthesis Request...');
                const text = "欢迎来到未来播客。今天我们来聊聊人工智能的最新进展。";
                const payload = {
                    app: { appid: credentialsCache?.appId, cluster: credentialsCache?.cluster || 'volcano_tts', token: credentialsCache?.token || credentialsCache?.accessToken },
                    user: { uid: "test_user" },
                    audio: {
                        voice_type: 'zh_female_vv_uranus_bigtts',
                        encoding: 'pcm',
                        sample_rate: 24000
                    },
                    request: {
                        reqid: Math.random().toString(36).substring(7),
                        text: text,
                        text_type: "plain",
                        operation: "submit"
                    }
                };
                const payloadStr = JSON.stringify(payload);
                const payloadBytes = Buffer.from(payloadStr);
                const header = Buffer.from([0x11, 0x10, 0x10, 0x00]);
                const sizeBuffer = Buffer.alloc(4);
                sizeBuffer.writeInt32BE(payloadBytes.length, 0);
                const packet = Buffer.concat([header, sizeBuffer, payloadBytes]);
                ws.send(packet);
            }
        } else {
            // Handle proxy's internal binary protocol
            const buffer = Buffer.from(data);
            if (buffer.length >= 8) {
                const header = buffer.slice(0, 4);
                const msgType = header[1] >> 4;
                const serialization = header[2] >> 4;
                
                if (serialization === 7) { // Internal JSON
                    const payload = buffer.slice(8).toString('utf8');
                    console.log('Proxy Binary JSON:', payload);
                    const msg = JSON.parse(payload);
                    
                    if (msg.type === 'podcast_connected') {
                        console.log('Upstream Connected! Sending Binary Synthesis Request...');
                        const text = "欢迎来到未来播客。今天我们来聊聊人工智能的最新进展。";
                        const payload = {
                            app: { appid: credentialsCache?.appId, cluster: credentialsCache?.cluster || 'volcano_tts', token: credentialsCache?.token || credentialsCache?.accessToken },
                            user: { uid: "test_user" },
                            audio: {
                                voice_type: 'zh_female_vv_uranus_bigtts',
                                encoding: 'pcm',
                                sample_rate: 24000
                            },
                            request: {
                                reqid: Math.random().toString(36).substring(7),
                                text: text,
                                text_type: "plain",
                                operation: "submit"
                            }
                        };
                        const payloadStr = JSON.stringify(payload);
                        const payloadBytes = Buffer.from(payloadStr);
                        const header = Buffer.from([0x11, 0x10, 0x10, 0x00]);
                        const sizeBuffer = Buffer.alloc(4);
                        sizeBuffer.writeInt32BE(payloadBytes.length, 0);
                        const packet = Buffer.concat([header, sizeBuffer, payloadBytes]);
                        ws.send(packet);
                    } else if (msg.type === 'error' || msg.type === 'podcast_error') {
                        console.error('Error:', msg.data?.message || msg.message);
                    }
                } else if (msgType === 11 || msgType === 12) {
                    console.log('SUCCESS: Received Audio Data!');
                    ws.close();
                    process.exit(0);
                } else if (serialization === 1) {
                    console.log('Upstream JSON:', buffer.slice(12).toString());
                }
            }
        }
    });

    ws.on('error', (err) => {
        console.error('WS Error:', err);
    });

    setTimeout(() => {
        console.log('Test Timeout');
        ws.close();
        process.exit(1);
    }, 20000);
}

runTest();
