import { NextRequest } from 'next/server';

export function getApiKeyFromRequest(req: NextRequest | any): string | null {
  const headers: any = req.headers;

  if (!headers) return null;

  let authHeader: any;

  if (typeof headers.get === 'function') {
    authHeader = headers.get('Authorization');
  } else {
    authHeader = headers['authorization'] || headers['Authorization'];
  }

  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  return null;
}

/**
 * 验证 API Key 是否有效
 * 简单起见，如果环境变量没有设置 INTERNAL_API_KEY，则默认允许通过
 */
export function verifyApiKey(apiKey: string): boolean {
  const internalKey = process.env.INTERNAL_API_KEY;
  
  // 如果没有设置服务端校验密钥，为了开发方便，暂时全部放行
  if (!internalKey) {
    return true;
  }
  
  return apiKey === internalKey;
}
