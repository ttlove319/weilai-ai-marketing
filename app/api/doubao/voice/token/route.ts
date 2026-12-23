// 豆包实时语音API - WebSocket令牌生成端点
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getSettings } from '@/app/lib/settings';
import { generateVolcanoEngineToken, createVolcanoEngineWsUrl, VolcanoEngineConfig } from '@/lib/volcanoEngine';
import { guardPaidApi } from '@/app/lib/paid-api-guard';

/**
 * POST /api/doubao/voice/token
 * 生成WebSocket连接令牌和URL
 */
export async function POST(request: NextRequest) {
  try {
    const guarded = await guardPaidApi(request, {
      scope: 'doubao-voice-token',
      authenticatedLimits: [{ name: 'minute', limit: 5, windowMs: 60_000 }],
    });
    if (guarded.response) return guarded.response;
    if (!guarded.access.isAdmin) {
      return NextResponse.json({ error: '无语音令牌权限' }, { status: 403 });
    }
    
    // 获取服务端配置
    const settings = await getSettings();
    const doubaoConfig = settings.doubao || {};
    const useMock = doubaoConfig.useMock ?? true;
    
    // 获取请求体参数
    const requestData = await request.json();
    const audioFormat = requestData.audioFormat || 'pcm';
    const sampleRate = requestData.sampleRate || 16000;
    const channels = requestData.channels || 1;

    // 如果启用模拟模式，返回模拟数据
    if (useMock) {
      return NextResponse.json({
        token: 'mock-token-' + Date.now(),
        wsUrl: 'wss://mock.local/voice',
        expiresAt: Date.now() + 3600000,
        audioFormat,
        sampleRate,
        channels,
        useMock: true
      });
    }

    // 凭据只允许从服务端配置读取，绝不接受请求体覆盖。
    const rawApiKey = doubaoConfig.apiKey || process.env.DOUBAO_API_KEY || process.env.VOLC_ACCESS_TOKEN;
    const rawApiSecret = doubaoConfig.apiSecret || process.env.DOUBAO_API_SECRET || process.env.VOLC_SECRET_KEY;
    const appId = doubaoConfig.appId || process.env.DOUBAO_APP_ID || process.env.VOLC_APP_ID;
    
    // 智能识别 AK/SK (解决可能存在的填反问题)
    let apiKey = rawApiKey;
    let apiSecret = rawApiSecret;
    
    if (rawApiSecret?.startsWith('AKLT')) {
        apiKey = rawApiSecret;
        apiSecret = rawApiKey;
    }
    
    // 解析端点
    // 1. Token生成端点：通常固定为 openspeech.bytedance.com
    // 如果环境变量指定了VOLCANO_ENDPOINT，优先使用
    let tokenEndpoint = process.env.VOLCANO_ENDPOINT || 'openspeech.bytedance.com';
    
    // 2. WebSocket端点：可以根据配置自定义
    let wsEndpoint = tokenEndpoint;
    const targetWsUrl = doubaoConfig.wsUrl;
    
    if (targetWsUrl) {
        try {
            if (targetWsUrl.startsWith('wss://') || targetWsUrl.startsWith('https://')) {
                const url = new URL(targetWsUrl);
                wsEndpoint = url.host;
            } else {
                wsEndpoint = targetWsUrl;
            }
        } catch (e) {}
    }

    // console.log('[VoiceToken] Config check:', { ... });

    if (!apiKey || !apiSecret || !appId) {
      return NextResponse.json(
        { error: '服务端未配置豆包/火山引擎 API Key' },
        { status: 500 }
      );
    }

    // 用于生成Token的配置
    const volcConfigForToken: Partial<VolcanoEngineConfig> = {
        accessKey: apiKey,
        secretKey: apiSecret,
        appKey: appId,
        endpoint: tokenEndpoint,
        serviceName: 'openspeech' // 确保使用正确的服务名称
    };

    // 生成真实令牌
    // console.error('[VoiceToken] Generating token using endpoint:', tokenEndpoint);
    const tokenResult = await generateVolcanoEngineToken('all', volcConfigForToken);
    
    if (!tokenResult) {
       console.error('[VoiceToken] Token generation returned null');
       return NextResponse.json({ error: '生成令牌失败' }, { status: 500 });
    }
    
    // 构建WebSocket参数
    const wsParams: Record<string, string> = {
        token: tokenResult.accessToken,
        format: audioFormat,
        sample_rate: sampleRate.toString(),
        channels: channels.toString()
    };
    
    // 如果配置了Voice ID，添加到参数中
    if (doubaoConfig.voiceId) {
        wsParams.voice_type = doubaoConfig.voiceId;
    }
    
    // 用于生成WS URL的配置
    const volcConfigForWs: Partial<VolcanoEngineConfig> = {
        accessKey: apiKey,
        secretKey: apiSecret,
        appKey: appId,
        endpoint: wsEndpoint
    };

    // 生成带签名的WebSocket URL
    const wsUrl = createVolcanoEngineWsUrl(wsParams, volcConfigForWs);
    
    // 返回令牌和WebSocket URL
    return NextResponse.json({
      token: tokenResult.accessToken,
      wsUrl,
      expiresAt: tokenResult.expiresAt * 1000,
      audioFormat,
      sampleRate,
      channels,
      useMock: false
    });
    
  } catch (error) {
    console.error('生成WebSocket令牌失败:', error);
    return NextResponse.json(
      { error: '内部服务器错误' },
      { status: 500 }
    );
  }
}
