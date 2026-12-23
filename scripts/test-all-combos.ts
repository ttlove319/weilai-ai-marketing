
import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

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

async function tryConnectBearer(appId: any, token: any, region: any, appKey: any) {
    console.log(`\n--- Trying Bearer: AppKey=${appKey}, Token=${token.substring(0, 8)}... ---`);
    const resourceId = 'volc.service_type.10050';
    const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
    
    const headers = {
        'Host': url.host,
        'X-Api-App-Id': appId,
        'X-Api-App-Key': appKey,
        'X-Api-Resource-Id': resourceId,
        'Authorization': `Bearer ${token}`
    };
    
    url.searchParams.append('X-Api-App-Id', appId);
    url.searchParams.append('X-Api-App-Key', appKey);
    url.searchParams.append('X-Api-Resource-Id', resourceId);
    url.searchParams.append('X-Api-Access-Key', token);
    
    return new Promise((resolve) => {
        const ws = new WebSocket(url.toString(), { headers, handshakeTimeout: 5000 });
        ws.on('open', () => {
            console.log('SUCCESS!');
            ws.close();
            resolve(true);
        });
        ws.on('error', (err) => {
            console.log('FAILED:', err.message);
            resolve(false);
        });
        setTimeout(() => { ws.terminate(); resolve(false); }, 6000);
    });
}

async function tryConnect(appId: any, ak: any, sk: any, region: any, service: any, appKey: any) {
    console.log(`\n--- Trying: Region=${region}, Service=${service}, AppKey=${appKey} ---`);
    const resourceId = 'volc.service_type.10050';
    const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
    
    const query = {
        'X-Api-App-Id': appId,
        'X-Api-App-Key': appKey,
        'X-Api-Resource-Id': resourceId,
        'X-Api-Access-Key': ak
    };
    
    const headers = {
        'Host': url.host,
        'X-Api-App-Id': appId,
        'X-Api-App-Key': appKey,
        'X-Api-Resource-Id': resourceId,
        'X-Api-Access-Key': ak
    };
    
    sign('GET', url.pathname, query, headers, '', ak, sk, region, service);
    Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));
    
    return new Promise((resolve) => {
        const ws = new WebSocket(url.toString(), { headers, handshakeTimeout: 5000 });
        ws.on('open', () => {
            console.log('SUCCESS!');
            ws.close();
            resolve(true);
        });
        ws.on('error', (err) => {
            console.log('FAILED:', err.message);
            resolve(false);
        });
        setTimeout(() => { ws.terminate(); resolve(false); }, 6000);
    });
}

async function main() {
    const appId2 = process.env.VOLC_APP_ID || '';
    const ak2 = process.env.VOLC_ACCESS_KEY || '';
    const sk2 = process.env.VOLC_SECRET_KEY || '';
    
    const appId1 = process.env.VOLC_APP_ID || '';
    const ak1 = process.env.VOLC_ACCESS_KEY || '';
    const sk1 = process.env.VOLC_SECRET_KEY || '';

    const regions = ['cn-beijing', 'cn-north-1'];
    const services = ['speech', 'sami'];
    
    const appId3 = process.env.VOLC_APP_ID || ''; 
     const newKey = process.env.VOLC_ACCESS_TOKEN || '';
     
     console.log('Testing New API KEY as AppKey with Set 2 AK/SK...');
     await tryConnect(appId3, process.env.VOLC_ACCESS_KEY || '', process.env.VOLC_SECRET_KEY || '', 'cn-beijing', 'speech', newKey);

    console.log('\nTesting New API KEY as AccessKey/SecretKey...');
    // Maybe it's an AK? But what's the SK?
    // Let's assume it's a token that doesn't need SigV4 but uses a different header.
    await tryConnectBearer(appId3, newKey, 'cn-beijing', 'aGjiRDfUWi');

    console.log('\nTesting Set 2...');
    for (const r of regions) {
        for (const s of services) {
            if (await tryConnect(appId2, ak2, sk2, r, s, 'aGjiRDfUWi')) return;
            if (await tryConnect(appId2, ak2, sk2, r, s, appId2)) return;
        }
    }
    
    console.log('\nTesting Set 1...');
    for (const r of regions) {
        for (const s of services) {
            if (await tryConnect(appId1, ak1, sk1, r, s, appId1)) return;
        }
    }
}

main();
