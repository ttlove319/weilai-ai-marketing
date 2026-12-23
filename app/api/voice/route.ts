// 实时语音交互API路由 - 简化测试版本
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 模拟API密钥验证 - 仅用于测试
async function verifyApiKey(apiKey: string): Promise<boolean> {
  const validKey = process.env.VOICE_API_KEY;
  if (!validKey) return false; // Fail secure if no key configured
  return apiKey === validKey;
}

// 模拟速率限制 - 仅用于测试
async function rateLimitByResource(request: NextRequest, resource: string) {
  return { success: true, retryAfter: 0 };
}

// 模拟火山引擎连接测试
async function testVolcanoConnection(): Promise<boolean> {
  try {
    console.log('模拟测试Doubao-实时语音大模型连接...');
    // 这里可以模拟连接逻辑，现在返回成功
    return true;
  } catch (error) {
    console.error('连接测试失败:', error);
    return false;
  }
}

// 获取服务状态
async function getServiceStatus(): Promise<Record<string, any>> {
  try {
    const connectionStatus = await testVolcanoConnection();
    
    return {
      service: 'voice-interaction-api',
      status: 'online',
      timestamp: new Date().toISOString(),
      config: {
        initialized: true,
        appIdSet: true,
        appKeySet: true
      },
      connection: {
        volcano: connectionStatus,
        proxy: {
          running: true,
          version: '1.0.0',
          mock: true
        }
      },
      version: '1.0.0',
      mockMode: true,
      model: 'Doubao-实时语音大模型'
    };
  } catch (error) {
    return {
      service: 'voice-interaction-api',
      status: 'error',
      timestamp: new Date().toISOString(),
      error: (error as Error).message,
      mockMode: true
    };
  }
}

export async function GET(request: NextRequest) {
  try {
    // 获取API密钥（简化版）
    const apiKey = request.headers.get('x-api-key');
    if (!apiKey || !(await verifyApiKey(apiKey))) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid API key' },
        { status: 401 }
      );
    }
    
    // 应用速率限制
    const rateLimitResult = await rateLimitByResource(request, 'voice');
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded', retryAfter: rateLimitResult.retryAfter },
        { status: 429, headers: { 'Retry-After': rateLimitResult.retryAfter.toString() } }
      );
    }
    
    // 简化的响应 - 模拟模式
    const mockToken = {
      accessToken: 'mock_token_' + Date.now(),
      expiresAt: new Date(Date.now() + 3600000).toISOString()
    };
    
    const mockWsUrl = 'wss://mock-websocket.volcengine.com/voice';
    
    // 检查是否为WebSocket请求
    const upgradeHeader = request.headers.get('Upgrade');
    const isWebSocketRequest = upgradeHeader?.toLowerCase() === 'websocket';
    
    if (isWebSocketRequest) {
      const response = new Response(undefined, {
        status: 101,
        headers: {
          'Connection': 'Upgrade',
          'Upgrade': 'websocket',
          'Access-Control-Allow-Origin': '*'
        }
      });
      return response;
    } else {
      // 普通HTTP请求返回模拟信息
      return NextResponse.json({
        message: 'Doubao-实时语音大模型 API 就绪（模拟模式）',
        token: mockToken.accessToken,
        wsUrl: mockWsUrl,
        expiresAt: mockToken.expiresAt,
        mockMode: true
      }, {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Content-Type': 'application/json'
        }
      });
    }
  } catch (error) {
    console.error('Voice API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // 获取API密钥（简化版）
    const apiKey = request.headers.get('x-api-key');
    if (!apiKey || !(await verifyApiKey(apiKey))) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid API key' },
        { status: 401 }
      );
    }
    
    // 应用速率限制
    const rateLimitResult = await rateLimitByResource(request, 'voice_api');
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded', retryAfter: rateLimitResult.retryAfter },
        { status: 429, headers: { 'Retry-After': rateLimitResult.retryAfter.toString() } }
      );
    }
    
    // 解析请求体
    const body = await request.json();
    const { action, params } = body;
    
    // 根据操作类型执行不同的处理
    switch (action) {
      case 'get_token':
        // 生成模拟的访问令牌
        const mockToken = {
          accessToken: 'mock_token_' + Date.now(),
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        };
        
        return NextResponse.json({
          token: mockToken,
          expiresAt: mockToken.expiresAt,
          message: 'Token generated successfully (mock mode)',
          mockMode: true
        }, { status: 200 });
        
      case 'test_connection':
        // 测试与Doubao-实时语音大模型的连接
        console.log('执行Doubao-实时语音大模型连接测试...');
        const connected = await testVolcanoConnection();
        return NextResponse.json({
          connected,
          message: connected ? 'Doubao-实时语音大模型连接成功' : 'Doubao-实时语音大模型连接失败',
          model: 'Doubao-实时语音大模型',
          mockMode: true
        }, { status: 200 });
        
      case 'get_status':
        // 获取服务状态
        const status = await getServiceStatus();
        return NextResponse.json(status, { status: 200 });
        
      default:
        return NextResponse.json(
          { error: 'Invalid action', mockMode: true },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Voice API POST error:', error);
    return NextResponse.json(
      { error: 'Internal server error', mockMode: true },
      { status: 500 }
    );
  }
}

// 测试端点 - 简化版（用于演示）
