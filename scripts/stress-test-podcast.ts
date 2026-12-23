
import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';

/**
 * 豆包语音播客 API 压力测试脚本
 * 用于验证 WebSocket 代理的并发处理能力和稳定性
 */

const PROXY_URL = 'ws://localhost:8080/ws';
const CONCURRENT_CLIENTS = 5; // 模拟并发数
const TEST_DURATION_MS = 30000; // 测试持续时间

interface TestStats {
    connected: number;
    failed: number;
    audioFramesReceived: number;
    errors: number;
}

const stats: TestStats = {
    connected: 0,
    failed: 0,
    audioFramesReceived: 0,
    errors: 0
};

async function getCredentials() {
    // 模拟从 API 获取 Token 的过程
    // 注意：这里假设你已经在本地运行了 Next.js 应用
    try {
        const response = await fetch('http://localhost:3000/api/doubao/podcast/token');
        if (!response.ok) throw new Error('Failed to fetch credentials');
        return await response.json();
    } catch (e) {
        console.error('无法获取凭证，请确保 Next.js 应用正在运行且 /api/doubao/podcast/token 可访问');
        process.exit(1);
    }
}

async function runClient(id: number, credentials: any) {
    return new Promise<void>((resolve) => {
        console.log(`[Client ${id}] Starting...`);
        const ws = new WebSocket(PROXY_URL);
        let framesCount = 0;
        let isClosing = false;

        const timeout = setTimeout(() => {
            console.log(`[Client ${id}] Test duration reached. Closing...`);
            isClosing = true;
            ws.close();
        }, TEST_DURATION_MS);

        ws.on('open', () => {
            stats.connected++;
            console.log(`[Client ${id}] Connected to proxy.`);
            
            // 发送连接指令
            ws.send(JSON.stringify({
                type: 'connect_podcast',
                data: {
                    appId: credentials.appId,
                    accessToken: credentials.accessToken,
                    secretKey: credentials.secretKey,
                    resourceId: credentials.resourceId,
                    url: credentials.wsUrl
                }
            }));
        });

        ws.on('message', (data: any) => {
            if (typeof data === 'string') {
                const msg = JSON.parse(data);
                if (msg.type === 'podcast_connected') {
                    console.log(`[Client ${id}] Upstream connected. Sending request...`);
                    
                    // 发送音频生成请求
                    const payload = {
                        reqid: uuidv4(),
                        uid: `test_user_${id}`,
                        action: 0,
                        input_text: "这是一段较长的压力测试文本。我们需要验证系统在处理较大数据量时的稳定性。系统应该能够持续接收并转发音频流，而不出现中断或连接重置的情况。火山引擎的语音播客服务支持生成长达数小时的内容，因此我们的代理层必须具备处理长连接和持续数据流的能力。通过这个测试，我们可以观察数据帧的接收频率和总量，确保一切运行正常。",
                        audio_config: {
                            format: 'pcm',
                            sample_rate: 24000,
                            voice_type: 'zh_female_vv_uranus_bigtts'
                        }
                    };

                    const payloadStr = JSON.stringify(payload);
                    const payloadBytes = Buffer.from(payloadStr);
                    const header = Buffer.from([0x11, 0x30, 0x10, 0x00]);
                    const sizeBuffer = Buffer.alloc(4);
                    sizeBuffer.writeInt32BE(payloadBytes.length, 0);

                    const packet = Buffer.concat([header, sizeBuffer, payloadBytes]);
                    ws.send(packet);
                } else if (msg.type === 'error' || msg.type === 'podcast_error') {
                    console.error(`[Client ${id}] Error:`, msg.data?.message || msg.message);
                    stats.errors++;
                }
            } else {
                // 二进制数据（音频）
                framesCount++;
                stats.audioFramesReceived++;
                const size = data.length || data.byteLength;
                console.log(`[Client ${id}] Received binary frame #${framesCount}, size: ${size} bytes`);
                
                // 尝试解析二进制帧中的 Payload (跳过 8 字节头部)
                if (size > 8) {
                    try {
                        const payloadStr = data.slice(8).toString('utf8');
                        // 过滤掉非 ASCII 字符，看看是不是 JSON
                        if (payloadStr.includes('{') || payloadStr.includes('"')) {
                             console.log(`[Client ${id}] Binary Payload (text-like):`, payloadStr);
                        }
                    } catch (e) {
                        // 忽略解析错误
                    }
                } else if (size > 0) {
                     // 可能是一个简单的控制帧
                     console.log(`[Client ${id}] Small binary frame:`, data.toString('hex'));
                }

                if (framesCount % 50 === 0) {
                    console.log(`[Client ${id}] Received ${framesCount} audio frames...`);
                }
            }
        });

        ws.on('error', (err) => {
            console.error(`[Client ${id}] WS Error:`, err.message);
            stats.failed++;
            stats.errors++;
        });

        ws.on('close', () => {
            console.log(`[Client ${id}] Connection closed. Frames received: ${framesCount}`);
            clearTimeout(timeout);
            resolve();
        });
    });
}

async function main() {
    console.log('--- Starting Stress Test ---');
    const credentials = await getCredentials();
    
    const clients = [];
    for (let i = 0; i < CONCURRENT_CLIENTS; i++) {
        clients.push(runClient(i, credentials));
        // 稍微错开启动时间
        await new Promise(r => setTimeout(r, 500));
    }

    await Promise.all(clients);

    console.log('\n--- Test Results ---');
    console.log(`Concurrent Clients: ${CONCURRENT_CLIENTS}`);
    console.log(`Successfully Connected: ${stats.connected}`);
    console.log(`Total Audio Frames Received: ${stats.audioFramesReceived}`);
    console.log(`Total Errors Encountered: ${stats.errors}`);
    console.log(`Test Completed.`);
}

main().catch(console.error);
