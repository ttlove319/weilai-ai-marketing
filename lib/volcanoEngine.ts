// 火山引擎配置和认证相关功能
import crypto from 'crypto';
import { Buffer } from 'buffer';

export interface VolcanoEngineConfig {
  accessKey: string;
  secretKey: string;
  appKey?: string;
  endpoint: string;
  region: string;
  serviceName: string;
}

interface VolcanoEngineToken {
  accessToken: string;
  expiresAt: number;
  tokenType: string;
  scope: string;
}

// 获取火山引擎配置
export function getVolcanoEngineConfig(override?: Partial<VolcanoEngineConfig>): VolcanoEngineConfig {
  // 从环境变量获取配置，优先使用显式的 VOLC_ 变量
  let ak = process.env.VOLC_ACCESS_TOKEN || process.env.VOLC_ACCESSKEY || '';
  let sk = process.env.VOLC_SECRET_KEY || process.env.VOLC_SECRETKEY || '';
  
  // 如果没有找到，尝试从 DOUBAO_ 变量获取
  if (!ak || !sk) {
      const dKey = process.env.DOUBAO_API_KEY || '';
      const dSecret = process.env.DOUBAO_API_SECRET || '';
      
      // 智能识别：AK 总是以 AKLT 开头
      if (dKey.startsWith('AKLT')) {
          ak = dKey;
          sk = dSecret;
      } else if (dSecret.startsWith('AKLT')) {
          ak = dSecret;
          sk = dKey;
      } else {
          // 默认映射
          ak = ak || dKey;
          sk = sk || dSecret;
      }
  }

  const config: VolcanoEngineConfig = {
    accessKey: ak,
    secretKey: sk,
    appKey: process.env.VOLC_APP_ID || process.env.VOLC_APPKEY || process.env.DOUBAO_APP_ID || '',
    endpoint: process.env.VOLCANO_ENDPOINT || 'visual.volcengineapi.com',
    region: process.env.VOLCANO_REGION || 'cn-beijing',
    serviceName: process.env.VOLCANO_SERVICE_NAME || 'ark'
  };

  if (override) {
    return { ...config, ...override };
  }

  return config;
}

function hmac(key: string | Buffer, data: string): Buffer {
    return crypto.createHmac('sha256', key).update(data).digest();
}

function hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
}

// 生成火山引擎认证签名 (AWS v4 compatible)
export function generateVolcanoEngineSignature(
  method: string,
  uri: string,
  queryParams: Record<string, string>,
  headers: Record<string, string>,
  body: string,
  timestamp: number,
  configOverride?: Partial<VolcanoEngineConfig>
) {
  const config = getVolcanoEngineConfig(configOverride);
  
  // 1. Prepare Date
  const date = new Date(timestamp * 1000);
  const xDate = date.toISOString().replace(/[:-]|\.\d{3}/g, ''); // YYYYMMDDTHHMMSSZ
  const dateShort = xDate.substring(0, 8); // YYYYMMDD

  // 2. Canonical Request
  // 2.1 HTTPMethod
  const httpMethod = method.toUpperCase();
  
  // 2.2 CanonicalURI
  const canonicalUri = uri;

  // 2.3 CanonicalQueryString
  const canonicalQueryString = Object.keys(queryParams).sort().map(key => {
      // AWS v4 requires encoding key and value
      return `${encodeURIComponent(key)}=${encodeURIComponent(queryParams[key])}`;
  }).join('&');

  // 2.4 CanonicalHeaders & SignedHeaders
  // Headers need to be lowercased, sorted, and values trimmed
  const sortedHeaderKeys = Object.keys(headers).map(k => k.toLowerCase()).sort();
  const canonicalHeaders = sortedHeaderKeys.map(k => {
      const originalKey = Object.keys(headers).find(key => key.toLowerCase() === k);
      const v = headers[originalKey!].trim().replace(/\s+/g, ' '); // Compress whitespace
      return `${k}:${v}\n`;
  }).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  // 2.5 HashedPayload
  const hashedPayload = hash(body);

  const canonicalRequest = [
      httpMethod,
      canonicalUri,
      canonicalQueryString,
      canonicalHeaders,
      signedHeaders,
      hashedPayload
  ].join('\n');

  // 3. String to Sign
  const algorithm = 'HMAC-SHA256';
  const credentialScope = `${dateShort}/${config.region}/${config.serviceName}/request`;
  const stringToSign = [
      algorithm,
      xDate,
      credentialScope,
      hash(canonicalRequest)
  ].join('\n');

  // 4. Signing Key
  const kDate = hmac(config.secretKey, dateShort);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, config.serviceName);
  const kSigning = hmac(kService, 'request');

  // 5. Signature
  const signature = hmac(kSigning, stringToSign).toString('hex');

  return {
      signature,
      xDate,
      credentialScope,
      signedHeaders,
      algorithm,
      accessKey: config.accessKey
  };
}

// 生成火山引擎临时访问令牌
export async function generateVolcanoEngineToken(scope: string = 'all', configOverride?: Partial<VolcanoEngineConfig>): Promise<VolcanoEngineToken | null> {
  const config = getVolcanoEngineConfig(configOverride);
  
  if (!config.accessKey || !config.secretKey) return null;

  // Note: Real implementation would call Volcengine IAM STS service
  // For simplicity and compatibility with the current project structure,
  // we return the accessKey as the token if it looks like a token, 
  // or a mock token if it's AK/SK (since we can't easily do full STS here without SDK)
  
  return {
    accessToken: config.accessKey,
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
    tokenType: 'Bearer',
    scope: scope
  };
}

// 创建火山引擎WebSocket URL
export function createVolcanoEngineWsUrl(params: Record<string, string> = {}, configOverride?: Partial<VolcanoEngineConfig>): string {
    const config = getVolcanoEngineConfig(configOverride);
    const endpoint = config.endpoint || 'openspeech.bytedance.com';
    const protocol = endpoint.includes('localhost') ? 'ws' : 'wss';
    
    const url = new URL(`${protocol}://${endpoint}/api/v1/voice`);
    
    // Add App ID
    if (config.appKey) {
        url.searchParams.append('appid', config.appKey);
    }
    
    // Add other params
    Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
    });
    
    return url.toString();
}

// 生成WebSocket连接参数 (Unused for Image Generation)
export async function generateWsConnectionParams(configOverride?: Partial<VolcanoEngineConfig>): Promise<Record<string, string>> {
    return {};
}
