import crypto from 'crypto';

export interface VolcanoEngineConfig {
  accessKey: string;
  secretKey: string;
  region: string;
  serviceName?: string;
  appKey?: string; // Optional, for some services
}

export function getVolcanoEngineConfig(): VolcanoEngineConfig {
  return {
    accessKey: process.env.VOLC_ACCESSKEY || '',
    secretKey: process.env.VOLC_SECRETKEY || '',
    region: process.env.VOLC_REGION || 'cn-beijing',
  };
}

interface SignatureResult {
  signature: string;
  timestamp: number;
  date: string;
  credentialScope: string;
  signedHeaders: string;
}

export function generateVolcanoEngineSignature(
  method: string,
  path: string,
  query: Record<string, string | number>,
  headers: Record<string, string>,
  body: string,
  timestamp?: number,
  config?: VolcanoEngineConfig
): SignatureResult {
  const cfg = config || getVolcanoEngineConfig();
  const ak = cfg.accessKey;
  const sk = cfg.secretKey;
  const region = cfg.region;
  const service = cfg.serviceName || 'ark';

  const ts = timestamp || Math.floor(Date.now() / 1000);
  const date = new Date(ts * 1000).toISOString().replace(/[:-]|\.\d{3}/g, ''); // YYYYMMDDTHHMMSSZ
  const shortDate = date.slice(0, 8); // YYYYMMDD

  // 1. Canonical Request
  const canonicalMethod = method.toUpperCase();
  const canonicalUri = path;
  
  // Sort query params
  const canonicalQueryString = Object.keys(query)
    .sort()
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(String(query[key]))}`)
    .join('&');

  // Sort headers (lowercase)
  const sortedHeaders = Object.keys(headers)
    .map(k => k.toLowerCase())
    .sort();
    
  const canonicalHeaders = sortedHeaders
    .map(k => `${k}:${headers[Object.keys(headers).find(ok => ok.toLowerCase() === k) || k].trim()}\n`)
    .join('');
    
  const signedHeaders = sortedHeaders.join(';');
  
  const payloadHash = crypto.createHash('sha256').update(body).digest('hex');
  
  const canonicalRequest = [
    canonicalMethod,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  // 2. String to Sign
  const algorithm = 'HMAC-SHA256';
  const credentialScope = `${shortDate}/${region}/${service}/request`;
  const canonicalRequestHash = crypto.createHash('sha256').update(canonicalRequest).digest('hex');
  
  const stringToSign = [
    algorithm,
    date,
    credentialScope,
    canonicalRequestHash
  ].join('\n');

  // 3. Signature
  const kDate = hmac(sk, shortDate);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  return {
    signature,
    timestamp: ts,
    date,
    credentialScope,
    signedHeaders
  };
}

function hmac(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}
