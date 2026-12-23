import { NextResponse } from 'next/server';
import { getVolcanoEngineConfig, generateVolcanoEngineToken } from '@/lib/volcanoEngine';
import { verifyApiKey } from '@/lib/apiKeyAuth';
import { rateLimit } from '@/lib/rateLimiter';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    // 应用请求速率限制
    const { success, remaining } = await rateLimit(request);
    
    if (!success) {
      return NextResponse.json(
        { error: '请求过于频繁，请稍后再试' },
        { 
          status: 429,
          headers: { 'X-RateLimit-Remaining': remaining.toString() }
        }
      );
    }
    
    // 验证API密钥
    const apiKey = request.headers.get('X-API-Key');
    
    if (!apiKey) {
      return NextResponse.json(
        { error: '缺少API密钥' },
        { status: 401 }
      );
    }
    
    const isValid = await verifyApiKey(apiKey);
    
    if (!isValid) {
      return NextResponse.json(
        { error: '无效的API密钥' },
        { status: 401 }
      );
    }
    
    // 生成火山引擎临时访问令牌
    const token = await generateVolcanoEngineToken();
    
    if (!token) {
      return NextResponse.json(
        { error: '无法生成临时访问令牌' },
        { status: 500 }
      );
    }
    
    // 返回令牌信息
    return NextResponse.json({
      token: token.accessToken,
      expiresAt: token.expiresAt,
      tokenType: token.tokenType,
      scope: token.scope
    });
    
  } catch (error) {
    console.error('生成临时访问令牌失败:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  // 不允许GET请求，强制使用POST
  return NextResponse.json(
    { error: '请使用POST请求获取访问令牌' },
    { status: 405, headers: { 'Allow': 'POST' } }
  );
}
