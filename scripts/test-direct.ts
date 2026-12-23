
import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import zlib from 'zlib';

// SigV4 helper for standalone test
function sign(method: any, pathname: any, query: any, headers: any, payload: any, ak: any, sk: any, region: any, service: any) {
    const timestamp = Math.floor(Date.now() / 1000);
    const date = new Date(timestamp * 1000).toISOString().replace(/[:-]|\.\d{3}/g, '');
    const shortDate = date.slice(0, 8);
    
    headers['X-Date'] = date;
    const credentialScope = `${shortDate}/${region}/${service}/request`;
    
    const canonicalHeaders = Object.keys(headers)
        .sort()
        .map(k => `${k.toLowerCase()}:${headers[k].trim()}`)
        .join('\n') + '\n';
    
    const signedHeaders = Object.keys(headers)
        .sort()
        .map(k => k.toLowerCase())
        .join(';');
        
    const canonicalQuery = Object.keys(query)
        .sort()
        .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`)
        .join('&');
        
    const payloadHash = crypto.createHash('sha256').update(payload).digest('hex');
    
    const canonicalRequest = [
        method,
        pathname,
        canonicalQuery,
        canonicalHeaders,
        signedHeaders,
        payloadHash
    ].join('\n');
    
    const stringToSign = [
        'HMAC-SHA256',
        date,
        credentialScope,
        crypto.createHash('sha256').update(canonicalRequest).digest('hex')
    ].join('\n');
    
    function hmac(key: any, data: any) {
        return crypto.createHmac('sha256', key).update(data).digest();
    }
    
    const kDate = hmac(sk, shortDate);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, service);
    const kSigning = hmac(kService, 'request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
    
    headers['Authorization'] = `HMAC-SHA256 Credential=${ak}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}

async function testDirect() {
    const appId = process.env.VOLC_APP_ID || '';
    const ak = process.env.VOLC_ACCESS_KEY || '';
    const sk = process.env.VOLC_SECRET_KEY || '';
    const resourceId = 'volc.service_type.10050';
    const url = new URL('wss://openspeech.bytedance.com/api/v1/voice');
    
    const query = {
        'appid': appId,
    };
    
    const headers: any = {
        'Host': url.host,
        'X-Api-App-Id': appId,
        'X-Api-App-Key': 'aGjiRDfUWi',
        'X-Api-Resource-Id': 'volc.service_type.10002', // Standard TTS
        'X-Api-Access-Key': ak
    };
    
    sign('GET', url.pathname, query, headers, '', ak, sk, 'cn-beijing', 'speech');
    
    Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));
    
    console.log('Connecting to:', url.toString());
    console.log('Headers:', headers);
    
    const ws = new WebSocket(url.toString(), { headers });
    
    ws.on('open', () => {
        console.log('SUCCESS: Connected directly to Volcengine!');
        const payload = {
            user: { uid: "test_user" },
            audio: {
                voice_type: 'sami_podcast_female',
                encoding: 'pcm',
                sample_rate: 24000
            },
            request: {
                reqid: uuidv4(),
                text: Buffer.from("hello").toString('base64'), // Base64 encode text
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
        
        console.log('Sending Binary packet (Standard TTS structure)...');
        ws.send(packet);
    });
    
    ws.on('message', (data: any, isBinary: boolean) => {
        if (!isBinary) {
            console.log('Received text:', data.toString());
        } else {
            console.log('Received binary frame, size:', data.length);
            const buffer = Buffer.from(data);
            console.log('Full Hex (first 32 bytes):', buffer.slice(0, 32).toString('hex'));
            
            const header = buffer.slice(0, 4);
            const sizeOrSomething = buffer.readInt32BE(4);
            console.log('Header (4B):', header.toString('hex'));
            console.log('Next 4B (as Int32BE):', sizeOrSomething);
            
            // Try to find JSON start
            const str = buffer.toString();
            const jsonStart = str.indexOf('{');
            if (jsonStart !== -1) {
                console.log('JSON Payload:', str.substring(jsonStart));
            }
            
            if (data.length > 1000) {
                console.log('SUCCESS: Received significant binary data!');
                process.exit(0);
            }
        }
    });
    
    ws.on('error', (err: any) => {
        console.error('WS Error:', err.message);
        if (err.response) console.error('Status:', err.response.statusCode);
    });
    
    setTimeout(() => {
        console.log('Timeout');
        process.exit(1);
    }, 30000); // 30s
}

testDirect();
