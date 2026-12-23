import crypto from 'crypto';

export const FEISHU_CONFIG = {
  appId: process.env.FEISHU_APP_ID || '',
  appSecret: process.env.FEISHU_APP_SECRET || '',
  encryptKey: process.env.FEISHU_ENCRYPT_KEY || '', 
  verificationToken: process.env.FEISHU_VERIFICATION_TOKEN || '', 
  adminOpenId: process.env.FEISHU_ADMIN_OPEN_ID || '', // Corrected User OpenID
};

// Cache for tenant access token
let tenantAccessToken: string | null = null;
let tokenExpiresAt = 0;

/**
 * Get Tenant Access Token
 */
export async function getTenantAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  
  if (tenantAccessToken && now < tokenExpiresAt) {
    return tenantAccessToken;
  }

  try {
    const res = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        app_id: FEISHU_CONFIG.appId,
        app_secret: FEISHU_CONFIG.appSecret
      })
    });

    const data = await res.json();
    
    if (data.code === 0) {
      tenantAccessToken = data.tenant_access_token;
      // Expires in 7200s usually, refresh 5 mins early
      tokenExpiresAt = now + data.expire - 300;
      return tenantAccessToken as string;
    } else {
      throw new Error(`Failed to get tenant access token: ${data.msg}`);
    }
  } catch (error) {
    console.error('Feishu Token Error:', error);
    throw error;
  }
}

/**
 * Send Message to Feishu User or Group
 */
export async function sendMessage(receiveId: string, content: any, msgType: string = 'text', receiveIdType: string = 'open_id') {
  try {
    const token = await getTenantAccessToken();
    const url = `https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=${receiveIdType}`;
    
    const body = {
      receive_id: receiveId,
      msg_type: msgType,
      content: JSON.stringify(content)
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await res.json();
    if (data.code !== 0) {
      console.error('Feishu Send Message Error:', data);
    }
    return data;
  } catch (error) {
    console.error('Feishu Send Message Exception:', error);
    return null;
  }
}

/**
 * Send Interactive Card Message
 */
export async function sendCardMessage(receiveId: string, card: any, receiveIdType: string = 'open_id') {
    return sendMessage(receiveId, card, 'interactive', receiveIdType);
}

/**
 * Decrypt Event (AES-CBC)
 */
export function decrypt(encrypt: string, key: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(key);
  const keyBytes = hash.digest();
  
  const encryptedBuffer = Buffer.from(encrypt, 'base64');
  if (encryptedBuffer.length < 16) {
      throw new Error('Invalid encrypted content length');
  }
  
  const ivBytes = encryptedBuffer.subarray(0, 16);
  const contentBytes = encryptedBuffer.subarray(16);
  
  const decipher = crypto.createDecipheriv('aes-256-cbc', keyBytes, ivBytes);
  let decrypted = decipher.update(contentBytes);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  
  return decrypted.toString('utf-8');
}

/**
 * Verify Signature
 */
export function verifySignature(timestamp: string, nonce: string, encrypt: string, signature: string, encryptKey: string): boolean {
   const content = timestamp + nonce + encryptKey + encrypt;
   const sign = crypto.createHash('sha256').update(content).digest('hex');
   return sign === signature;
}
