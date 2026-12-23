import crypto from 'crypto';
import { parseStringPromise, Builder } from 'xml2js';

export const WECHAT_CONFIG = {
  appId: process.env.WECHAT_OA_APP_ID || '',
  appSecret: process.env.WECHAT_OA_APP_SECRET || '',
  token: process.env.WECHAT_OA_TOKEN || '', // Custom Token
  encodingAESKey: process.env.WECHAT_OA_ENCODING_AES_KEY || '', // 43 chars
};

/**
 * Check WeChat signature (for server verification)
 */
export function checkSignature(signature: string, timestamp: string, nonce: string, token: string): boolean {
  const arr = [token, timestamp, nonce].sort();
  const str = arr.join('');
  const sha1 = crypto.createHash('sha1').update(str).digest('hex');
  return sha1 === signature;
}

/**
 * Check WeChat Message signature (for safe mode)
 */
export function checkMsgSignature(signature: string, timestamp: string, nonce: string, encrypted: string, token: string): boolean {
  const arr = [token, timestamp, nonce, encrypted].sort();
  const str = arr.join('');
  const sha1 = crypto.createHash('sha1').update(str).digest('hex');
  return sha1 === signature;
}

/**
 * Parse XML string to object
 */
export async function parseXML(xml: string): Promise<any> {
  return await parseStringPromise(xml, { explicitArray: false });
}

/**
 * Build XML string from object
 */
export function buildXML(data: any): string {
  const builder = new Builder({ cdata: true, rootName: 'xml', headless: true });
  return builder.buildObject(data);
}

/**
 * Decrypt WeChat message (AES-256-CBC)
 */
export function decrypt(encrypted: string, encodingAESKey: string) {
  // Key is Base64 decoded AESKey + "="
  const key = Buffer.from(encodingAESKey + '=', 'base64');
  // IV is the first 16 bytes of the Key
  const iv = key.subarray(0, 16);

  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  decipher.setAutoPadding(false);

  let decrypted = Buffer.concat([
    decipher.update(encrypted, 'base64'),
    decipher.final()
  ]);

  // PKCS7 Unpadding
  let pad = decrypted[decrypted.length - 1];
  if (pad < 1 || pad > 32) {
    pad = 0;
  }
  decrypted = decrypted.subarray(0, decrypted.length - pad);

  // Structure: random(16) + msg_len(4) + msg + appid
  const content = decrypted.subarray(16);
  const length = content.readUInt32BE(0);
  const message = content.subarray(4, 4 + length).toString('utf-8');
  const fromAppId = content.subarray(4 + length).toString('utf-8');

  return { message, fromAppId };
}

/**
 * Encrypt WeChat message (AES-256-CBC)
 */
export function encrypt(text: string, appId: string, encodingAESKey: string): string {
  const key = Buffer.from(encodingAESKey + '=', 'base64');
  const iv = key.subarray(0, 16);

  const randomString = crypto.randomBytes(16);
  const msgBuffer = Buffer.from(text);
  const lenBuffer = Buffer.alloc(4);
  lenBuffer.writeUInt32BE(msgBuffer.length, 0);
  const appIdBuffer = Buffer.from(appId);

  let plain = Buffer.concat([randomString, lenBuffer, msgBuffer, appIdBuffer]);

  // PKCS7 Padding
  const blockSize = 32;
  const textLength = plain.length;
  const amountToPad = blockSize - (textLength % blockSize);
  const result = Buffer.alloc(amountToPad);
  result.fill(amountToPad);
  plain = Buffer.concat([plain, result]);

  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  cipher.setAutoPadding(false);
  
  const encrypted = Buffer.concat([
    cipher.update(plain),
    cipher.final()
  ]);

  return encrypted.toString('base64');
}


/* === WeChat JS-SDK helpers (H5 share) === */
type CachedToken = { value: string; expiresAt: number };

const tokenCache: { accessToken?: CachedToken; jsApiTicket?: CachedToken } = {};

function cacheGet(entry?: CachedToken): string | null {
  if (!entry) return null;
  // Refresh 5 minutes before expiry
  if (Date.now() >= entry.expiresAt - 5 * 60 * 1000) return null;
  return entry.value;
}

function cacheSet(key: "accessToken" | "jsApiTicket", value: string, expiresInSec: number) {
  const expiresAt = Date.now() + Math.max(60, expiresInSec) * 1000;
  tokenCache[key] = { value, expiresAt };
}

function randomNonce(len = 16): string {
  return crypto.randomBytes(Math.ceil(len / 2)).toString("hex").slice(0, len);
}

/**
 * Official Account access_token (server-side only). Never log secrets.
 */
export async function getAccessToken(): Promise<string> {
  const cached = cacheGet(tokenCache.accessToken);
  if (cached) return cached;

  const url =
    "https://api.weixin.qq.com/cgi-bin/token" +
    `?grant_type=client_credential&appid=${encodeURIComponent(WECHAT_CONFIG.appId)}&secret=${encodeURIComponent(WECHAT_CONFIG.appSecret)}`;
  const res = await fetch(url, { cache: "no-store" });
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    errcode?: number;
    errmsg?: string;
  };
  if (!data.access_token) {
    throw new Error(`wechat access_token failed: ${data.errcode || "unknown"}`);
  }
  cacheSet("accessToken", data.access_token, data.expires_in || 7200);
  return data.access_token;
}

/**
 * jsapi_ticket for JS-SDK signature.
 */
export async function getJsApiTicket(): Promise<string> {
  const cached = cacheGet(tokenCache.jsApiTicket);
  if (cached) return cached;

  const accessToken = await getAccessToken();
  const url =
    "https://api.weixin.qq.com/cgi-bin/ticket/getticket" +
    `?access_token=${encodeURIComponent(accessToken)}&type=jsapi`;
  const res = await fetch(url, { cache: "no-store" });
  const data = (await res.json()) as {
    ticket?: string;
    expires_in?: number;
    errcode?: number;
    errmsg?: string;
  };
  if (!data.ticket || (data.errcode && data.errcode !== 0)) {
    throw new Error(`wechat jsapi_ticket failed: ${data.errcode || "unknown"}`);
  }
  cacheSet("jsApiTicket", data.ticket, data.expires_in || 7200);
  return data.ticket;
}

export type JsSdkSignature = {
  appId: string;
  timestamp: number;
  nonceStr: string;
  signature: string;
};

/**
 * Create JS-SDK signature for a page URL (hash should already be stripped by caller).
 */
export async function createJsSdkSignature(pageUrl: string): Promise<JsSdkSignature> {
  const url = String(pageUrl || "").split("#")[0];
  const ticket = await getJsApiTicket();
  const nonceStr = randomNonce(16);
  const timestamp = Math.floor(Date.now() / 1000);
  const plain = `jsapi_ticket=${ticket}&noncestr=${nonceStr}&timestamp=${timestamp}&url=${url}`;
  const signature = crypto.createHash("sha1").update(plain).digest("hex");
  return {
    appId: WECHAT_CONFIG.appId,
    timestamp,
    nonceStr,
    signature,
  };
}
