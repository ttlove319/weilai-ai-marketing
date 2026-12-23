
import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import zlib from 'zlib';

const PROXY_URL = 'ws://localhost:8081/ws';

async function getCredentials() {
    const response = await fetch('http://localhost:3000/api/doubao/podcast/token');
    return await response.json();
}

async function testAudioFlow() {
    const credentials = await getCredentials();
    const ws = new WebSocket(PROXY_URL);

    ws.on('open', () => {
        console.log('Connected to proxy');
        ws.send(JSON.stringify({
            type: 'connect_podcast',
            data: {
                appId: credentials.appId,
                accessToken: credentials.accessToken,
                secretKey: credentials.secretKey,
                resourceId: 'volc.service_type.10050', 
                url: credentials.wsUrl
            }
        }));
    });

    ws.on('message', (data: Buffer, isBinary: boolean) => {
        if (!isBinary) {
            const msgStr = data.toString();
            try {
                const msg = JSON.parse(msgStr);
                console.log('Received text message:', msg.type);

                if (msg.type === 'podcast_connected') {
                    console.log('Upstream connected, sending synthesis request...');
                    const payload = {
                        user: { uid: "test_user" },
                        audio_config: {
                            format: 'pcm',
                            sample_rate: 24000,
                            voice_type: 'sami_podcast_female'
                        },
                        request: {
                            reqid: uuidv4(),
                            text: "欢迎来到未来播客。今天我们来聊聊人工智能的最新进展。",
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
                    console.log('Sending SAMI Podcast packet...');
                    ws.send(packet);
                } else if (msg.type === 'error' || msg.type === 'podcast_error') {
                    console.error('Proxy Error:', msg.data || msg.message);
                }
            } catch (e) {
                console.error('Failed to parse JSON:', msgStr);
            }
        } else {
            // Binary data
            const headerByte1 = data[1];
            const msgType = headerByte1 >> 4;
            const headerByte2 = data[2];
            const serialization = headerByte2 >> 4;
            const payloadSize = data.readInt32BE(4);
            
            console.log(`Received binary frame: MsgType=${msgType}, Serialization=${serialization}, Size=${payloadSize}`);

            if (serialization === 1) { // JSON
                const payload = data.slice(8).toString('utf8');
                console.log('Binary JSON Payload:', payload);
                const json = JSON.parse(payload);
                if (json.message && json.message.code !== 0) {
                    console.error('Upstream Error in JSON:', json.message);
                }
            } else {
                console.log(`Received audio data chunk: ${data.length - 8} bytes`);
                if (data.length > 100) {
                    console.log('SUCCESS: Received audio data chunk!');
                }
            }
        }
    });

    ws.on('error', (err) => {
        console.error('WS Error:', err);
    });

    setTimeout(() => {
        console.log('Test finished (timeout)');
        ws.close();
        process.exit(0);
    }, 10000);
}

testAudioFlow();
