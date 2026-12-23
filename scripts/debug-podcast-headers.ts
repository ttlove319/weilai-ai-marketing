
import WebSocket from 'ws';
import crypto from 'crypto';

const APP_ID = process.env.VOLC_APP_ID || '';
const ACCESS_KEY = process.env.VOLC_ACCESS_TOKEN || '';
const SECRET_KEY = process.env.VOLC_SECRET_KEY || '';
const RESOURCE_ID = 'volc.service_type.10050';
const APP_KEY = 'aGjiRDfUWi';

function hmac(key: string | Buffer, data: string): Buffer {
    return crypto.createHmac('sha256', key).update(data).digest();
}

function hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
}

function generateSignature(method: string, uri: string, query: Record<string, string>, headers: Record<string, string>, body: string, secretKey: string, region: string, service: string) {
    const timestamp = Math.floor(Date.now() / 1000);
    const date = new Date(timestamp * 1000);
    const xDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateShort = xDate.substring(0, 8);

    const canonicalQuery = Object.keys(query).sort().map(k => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join('&');
    const sortedHeaderKeys = Object.keys(headers).map(k => k.toLowerCase()).sort();
    const canonicalHeaders = sortedHeaderKeys.map(k => `${k}:${headers[Object.keys(headers).find(key => key.toLowerCase() === k)!].trim()}\n`).join('');
    const signedHeaders = sortedHeaderKeys.join(';');

    const canonicalRequest = [method, uri, canonicalQuery, canonicalHeaders, signedHeaders, hash(body)].join('\n');
    const credentialScope = `${dateShort}/${region}/${service}/request`;
    const stringToSign = ['HMAC-SHA256', xDate, credentialScope, hash(canonicalRequest)].join('\n');

    const kDate = hmac(secretKey, dateShort);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, service);
    const kSigning = hmac(kService, 'request');

    const signature = hmac(kSigning, stringToSign).toString('hex');
    return { signature, xDate, credentialScope, signedHeaders };
}

async function testHeader(headerBytes: number[], useSeq: boolean) {
    console.log(`\nTesting Header: ${Buffer.from(headerBytes).toString('hex')}, useSeq: ${useSeq}`);
    return new Promise((resolve) => {
        const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
        const query: Record<string, string> = {
            'X-Api-App-Id': APP_ID,
            'X-Api-App-Key': APP_KEY,
            'X-Api-Resource-Id': RESOURCE_ID,
            'X-Api-Access-Key': ACCESS_KEY
        };
        const headers: Record<string, string> = {
            'Host': url.host,
            ...query
        };

        const sig = generateSignature('GET', url.pathname, query, headers, '', SECRET_KEY, 'cn-beijing', 'speech');
        headers['X-Date'] = sig.xDate;
        headers['Authorization'] = `HMAC-SHA256 Credential=${ACCESS_KEY}/${sig.credentialScope}, SignedHeaders=${sig.signedHeaders}, Signature=${sig.signature}`;
        Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));

        const ws = new WebSocket(url.toString(), { headers, handshakeTimeout: 5000 });
        let received = false;

        ws.on('open', () => {
            const payload = {
                user: { uid: "test_user" },
                audio: {
                    voice_type: "sami_podcast_female",
                    encoding: "pcm",
                    sample_rate: 24000
                },
                request: {
                    text: Buffer.from("测试音频。").toString('base64'),
                    reqid: crypto.randomUUID(),
                    text_type: "plain",
                    operation: "submit"
                }
            };
            const payloadBytes = Buffer.from(JSON.stringify(payload));
            const header = Buffer.from(headerBytes);
            const sizeBuffer = Buffer.alloc(4);
            sizeBuffer.writeInt32BE(payloadBytes.length, 0);

            let packet;
            if (useSeq) {
                const seqBuffer = Buffer.alloc(4);
                seqBuffer.writeInt32BE(1, 0);
                packet = Buffer.concat([header, seqBuffer, sizeBuffer, payloadBytes]);
            } else {
                packet = Buffer.concat([header, sizeBuffer, payloadBytes]);
            }
            ws.send(packet);
        });

        ws.on('message', (data: Buffer) => {
            console.log(`Received ${data.length} bytes`);
            if (data.length > 12) {
                const payload = data.slice(12).toString();
                console.log('Payload:', payload);
            } else if (data.length > 8) {
                const payload = data.slice(8).toString();
                console.log('Payload (8B header):', payload);
            }
            received = true;
            // ws.close(); // Don't close immediately to see if more frames come
        });

        ws.on('error', (err) => console.log('WS Error:', err.message));
        ws.on('close', (code, reason) => {
            console.log(`Closed: ${code} ${reason}`);
            resolve(received);
        });
        setTimeout(() => { ws.terminate(); resolve(false); }, 5000);
    });
}

async function testJsonOnly() {
    console.log(`\nTesting JSON-only request...`);
    return new Promise((resolve) => {
        const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
        const query: Record<string, string> = {
            'X-Api-App-Id': APP_ID,
            'X-Api-App-Key': APP_KEY,
            'X-Api-Resource-Id': RESOURCE_ID,
            'X-Api-Access-Key': ACCESS_KEY
        };
        const headers: Record<string, string> = {
            'Host': url.host,
            ...query
        };

        const sig = generateSignature('GET', url.pathname, query, headers, '', SECRET_KEY, 'cn-beijing', 'speech');
        headers['X-Date'] = sig.xDate;
        headers['Authorization'] = `HMAC-SHA256 Credential=${ACCESS_KEY}/${sig.credentialScope}, SignedHeaders=${sig.signedHeaders}, Signature=${sig.signature}`;
        Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));

        const ws = new WebSocket(url.toString(), { headers, handshakeTimeout: 5000 });
        let received = false;

        ws.on('open', () => {
            const payload = {
                user: { uid: "test_user" },
                audio: {
                    voice_type: "sami_podcast_female",
                    encoding: "pcm",
                    sample_rate: 24000
                },
                request: {
                    text: Buffer.from("测试音频。").toString('base64'),
                    reqid: crypto.randomUUID(),
                    text_type: "plain",
                    operation: "submit"
                }
            };
            console.log('Sending JSON text...');
            ws.send(JSON.stringify(payload));
        });

        ws.on('message', (data: Buffer, isBinary: boolean) => {
            console.log(`Received ${data.length} bytes, isBinary: ${isBinary}`);
            if (!isBinary) {
                console.log('Text Payload:', data.toString());
            } else {
                console.log('Binary frame hex:', data.toString('hex'));
                if (data.length > 12) {
                    const payload = data.slice(12).toString('utf8');
                    console.log('Decoded Payload:', payload);
                }
            }
            received = true;
        });

        ws.on('error', (err) => console.log('WS Error:', err.message));
        ws.on('close', (code, reason) => {
            console.log(`Closed: ${code} ${reason}`);
            resolve(received);
        });
        setTimeout(() => { ws.terminate(); resolve(false); }, 10000);
    });
}

async function test4ByteHeader() {
    console.log(`\nTesting 4-byte header (No Size Buffer)...`);
    return new Promise((resolve) => {
        const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
        const query: Record<string, string> = {
            'X-Api-App-Id': APP_ID,
            'X-Api-App-Key': APP_KEY,
            'X-Api-Resource-Id': RESOURCE_ID,
            'X-Api-Access-Key': ACCESS_KEY
        };
        const headers: Record<string, string> = {
            'Host': url.host,
            ...query
        };

        const sig = generateSignature('GET', url.pathname, query, headers, '', SECRET_KEY, 'cn-beijing', 'speech');
        headers['X-Date'] = sig.xDate;
        headers['Authorization'] = `HMAC-SHA256 Credential=${ACCESS_KEY}/${sig.credentialScope}, SignedHeaders=${sig.signedHeaders}, Signature=${sig.signature}`;
        Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));

        const ws = new WebSocket(url.toString(), { headers, handshakeTimeout: 5000 });
        let received = false;

        ws.on('open', () => {
            const payload = {
                user: { uid: "test_user" },
                audio: {
                    voice_type: "zh_female_vv_uranus_bigtts",
                    encoding: "pcm",
                    sample_rate: 24000
                },
                request: {
                    text: Buffer.from("测试音频。").toString('base64'),
                    reqid: crypto.randomUUID(),
                    text_type: "plain",
                    operation: "submit"
                }
            };
            const payloadBytes = Buffer.from(JSON.stringify(payload));
            const header = Buffer.from([0x11, 0x10, 0x10, 0x00]);
            const packet = Buffer.concat([header, payloadBytes]);
            console.log('Sending 4-byte header + payload...');
            ws.send(packet);
        });

        ws.on('message', (data: Buffer, isBinary: boolean) => {
            console.log(`Received ${data.length} bytes, isBinary: ${isBinary}`);
            if (isBinary && data.length > 4) {
                const payload = data.slice(4).toString('utf8');
                console.log('Payload:', payload);
            }
            received = true;
        });

        ws.on('error', (err) => console.log('WS Error:', err.message));
        ws.on('close', (code, reason) => {
            console.log(`Closed: ${code} ${reason}`);
            resolve(received);
        });
        setTimeout(() => { ws.terminate(); resolve(false); }, 10000);
    });
}

async function test8ByteHeader() {
    console.log(`\nTesting 8-byte header (Header 4B + Size 4B)...`);
    return new Promise((resolve) => {
        const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
        const query: Record<string, string> = {
            'X-Api-App-Id': APP_ID,
            'X-Api-App-Key': APP_KEY,
            'X-Api-Resource-Id': RESOURCE_ID,
            'X-Api-Access-Key': ACCESS_KEY
        };
        const headers: Record<string, string> = {
            'Host': url.host,
            ...query
        };

        const sig = generateSignature('GET', url.pathname, query, headers, '', SECRET_KEY, 'cn-beijing', 'speech');
        headers['X-Date'] = sig.xDate;
        headers['Authorization'] = `HMAC-SHA256 Credential=${ACCESS_KEY}/${sig.credentialScope}, SignedHeaders=${sig.signedHeaders}, Signature=${sig.signature}`;
        Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));

        const ws = new WebSocket(url.toString(), { headers, handshakeTimeout: 5000 });
        let received = false;

        ws.on('open', () => {
            const payload = {
                user: { uid: "test_user" },
                audio: {
                    voice_type: "zh_female_vv_uranus_bigtts",
                    encoding: "pcm",
                    sample_rate: 24000
                },
                request: {
                    text: Buffer.from("测试音频。").toString('base64'),
                    reqid: crypto.randomUUID(),
                    text_type: "plain",
                    operation: "submit"
                }
            };
            const payloadBytes = Buffer.from(JSON.stringify(payload));
            const header = Buffer.from([0x11, 0x10, 0x10, 0x00]);
            const sizeBuffer = Buffer.alloc(4);
            sizeBuffer.writeInt32BE(payloadBytes.length, 0);
            const packet = Buffer.concat([header, sizeBuffer, payloadBytes]);
            console.log('Sending 8-byte packet (Header 4B + Size 4B)...');
            ws.send(packet);
        });

        ws.on('message', (data: Buffer, isBinary: boolean) => {
            console.log(`Received ${data.length} bytes, isBinary: ${isBinary}`);
            if (isBinary && data.length > 8) {
                // Try to detect if it's a 8-byte or 12-byte response
                const payload = data.slice(8).toString('utf8');
                console.log('Payload (8B):', payload);
                const payload12 = data.length > 12 ? data.slice(12).toString('utf8') : '';
                console.log('Payload (12B):', payload12);
            }
            received = true;
        });

        ws.on('error', (err) => console.log('WS Error:', err.message));
        ws.on('close', (code, reason) => {
            console.log(`Closed: ${code} ${reason}`);
            resolve(received);
        });
        setTimeout(() => { ws.terminate(); resolve(false); }, 10000);
    });
}

async function testMsgType3() {
    console.log(`\nTesting MsgType 3 (Header 4B + Size 4B)...`);
    return new Promise((resolve) => {
        const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
        const query: Record<string, string> = {
            'X-Api-App-Id': APP_ID,
            'X-Api-App-Key': APP_KEY,
            'X-Api-Resource-Id': RESOURCE_ID,
            'X-Api-Access-Key': ACCESS_KEY
        };
        const headers: Record<string, string> = {
            'Host': url.host,
            ...query
        };

        const sig = generateSignature('GET', url.pathname, query, headers, '', SECRET_KEY, 'cn-beijing', 'sami');
        headers['X-Date'] = sig.xDate;
        headers['Authorization'] = `HMAC-SHA256 Credential=${ACCESS_KEY}/${sig.credentialScope}, SignedHeaders=${sig.signedHeaders}, Signature=${sig.signature}`;
        Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));

        const ws = new WebSocket(url.toString(), { headers, handshakeTimeout: 5000 });
        let received = false;

        ws.on('open', () => {
            const payload = {
                operation: "submit",
                user: { uid: "test_user" },
                audio: {
                    voice_type: "zh_female_vv_uranus_bigtts",
                    encoding: "pcm",
                    sample_rate: 24000
                },
                request: {
                    text: Buffer.from("测试音频。").toString('base64'),
                    reqid: crypto.randomUUID(),
                    text_type: "plain"
                }
            };
            const payloadBytes = Buffer.from(JSON.stringify(payload));
            const header = Buffer.from([0x11, 0x10, 0x10, 0x00]);
            const sizeBuffer = Buffer.alloc(4);
            sizeBuffer.writeInt32BE(payloadBytes.length, 0);
            const packet = Buffer.concat([header, sizeBuffer, payloadBytes]);
            console.log('Sending MsgType 1 packet (8B) with SAMI service signature...');
            ws.send(packet);
        });

        ws.on('message', (data: Buffer, isBinary: boolean) => {
            console.log(`Received ${data.length} bytes, isBinary: ${isBinary}`);
            if (isBinary && data.length > 8) {
                const payload = data.slice(8).toString('utf8');
                console.log('Payload:', payload);
            }
            received = true;
        });

        ws.on('error', (err) => console.log('WS Error:', err.message));
        ws.on('close', (code, reason) => {
            console.log(`Closed: ${code} ${reason}`);
            resolve(received);
        });
        setTimeout(() => { ws.terminate(); resolve(false); }, 10000);
    });
}

async function run() {
    await testMsgType3();
}

run();


run();


run();


run();


run();
