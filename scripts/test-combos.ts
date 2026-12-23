
import WebSocket from 'ws';
import { generateVolcanoEngineSignature } from '../lib/volcanoEngine';

async function tryCombo(appId: any, ak: any, sk: any, region: any, service: any, appKey: any, useQueryParams = true) {
    console.log(`\n--- Trying: Region=${region}, Service=${service}, AppKey=${appKey}, Query=${useQueryParams} ---`);
    const resourceId = 'volc.service_type.10050';
    const url = new URL('wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
    
    const timestamp = Math.floor(Date.now() / 1000);
    const date = new Date(timestamp * 1000).toISOString().replace(/[:-]|\.\d{3}/g, '');
    
    const query = {
        'X-Api-App-Id': appId,
        'X-Api-App-Key': appKey,
        'X-Api-Resource-Id': resourceId,
        'X-Api-Access-Key': ak
    };
    
    const headers: any = {
        'Host': url.host,
        'X-Date': date
    };
    
    // Add auth headers
    if (!useQueryParams) {
        headers['X-Api-App-Id'] = appId;
        headers['X-Api-App-Key'] = appKey;
        headers['X-Api-Resource-Id'] = resourceId;
        headers['X-Api-Access-Key'] = ak;
    }

    const signatureResult = generateVolcanoEngineSignature(
        'GET',
        url.pathname,
        useQueryParams ? query : {},
        headers,
        '',
        timestamp,
        { accessKey: ak, secretKey: sk, region, serviceName: service }
    );
    
    headers['Authorization'] = `HMAC-SHA256 Credential=${ak}/${signatureResult.credentialScope}, SignedHeaders=${signatureResult.signedHeaders}, Signature=${signatureResult.signature}`;
    
    if (useQueryParams) {
        Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));
    }
    
    console.log('URL:', url.toString());
    console.log('Auth Header:', headers['Authorization']);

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

    console.log('Testing Set 2 (SAMI)...');
    await tryCombo(appId2, ak2, sk2, 'cn-beijing', 'sami', 'aGjiRDfUWi', true);
    await tryCombo(appId2, ak2, sk2, 'cn-beijing', 'sami', 'aGjiRDfUWi', false);
    
    console.log('\nTesting Set 2 (Speech)...');
    await tryCombo(appId2, ak2, sk2, 'cn-beijing', 'speech', 'aGjiRDfUWi', true);
    
    console.log('\nTesting Set 1 (SAMI)...');
    await tryCombo(appId1, ak1, sk1, 'cn-beijing', 'sami', 'aGjiRDfUWi', true);
}

main();
