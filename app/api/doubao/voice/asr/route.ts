import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getSettings } from '@/app/lib/settings';
import crypto from 'crypto';
import { guardPaidApi } from '@/app/lib/paid-api-guard';

/**
 * POST /api/doubao/voice/asr
 * 将语音转换为文本 (使用火山引擎 API)
 */
export async function POST(request: NextRequest) {
  try {
    const guarded = await guardPaidApi(request, {
      scope: 'doubao-asr',
      allowPublicWeb: true,
      publicLimits: [
        { name: 'minute', limit: 3, windowMs: 60_000 },
        { name: 'day', limit: 20, windowMs: 86_400_000 },
      ],
      authenticatedLimits: [
        { name: 'minute', limit: 8, windowMs: 60_000 },
        { name: 'day', limit: 80, windowMs: 86_400_000 },
      ],
    });
    if (guarded.response) return guarded.response;

    // 0. 加载设置
    const settings = await getSettings();
    const doubaoConfig = settings.doubao || {};
    
    // 火山引擎 (Volcengine) ASR 配置
    const VOLC_APPID = doubaoConfig.appId || process.env.VOLC_APPID || '2620211546';
    
    // 智能识别 Token：如果 apiKey 是 AKLT，则尝试使用 apiSecret 作为 Token；否则使用 apiKey
    let VOLC_TOKEN = doubaoConfig.apiKey || process.env.VOLC_TOKEN || process.env.VOLC_ACCESS_TOKEN || ''; 
    if (VOLC_TOKEN.startsWith('AKLT') && doubaoConfig.apiSecret) {
        VOLC_TOKEN = doubaoConfig.apiSecret;
    }
    
    const VOLC_CLUSTER = process.env.VOLC_CLUSTER || 'volcengine_input_common'; // 通用模型
    const VOLC_API_URL = 'https://openspeech.bytedance.com/api/v1/asr';

    // 0. 检查 Token 是否有效 (简单检查)
    if (!VOLC_TOKEN || VOLC_TOKEN.includes('your_token_here')) {
       // console.error('ASR Configuration Error: VOLC_TOKEN is missing or invalid.');
       return NextResponse.json(
          { error: 'ASR 服务未配置 (Missing Token)' },
          { status: 500 }
       );
    }
    // 获取请求体中的音频数据
    const formData = await request.formData();
    const audioFile = formData.get('audio');
    const audioFormat = formData.get('format') || 'pcm'; // wav, pcm, ogg, mp3
    const sampleRate = formData.get('sampleRate') || '16000';
    
    // 验证必要参数
    if (!audioFile) {
      return NextResponse.json(
        { error: '缺少音频文件' },
        { status: 400 }
      );
    }
    if (typeof audioFile === 'object' && audioFile && 'size' in audioFile && Number((audioFile as Blob).size) > 10 * 1024 * 1024) {
      return NextResponse.json({ error: '音频文件过大' }, { status: 413 });
    }
    
    // 处理音频文件
    let audioBuffer: Buffer;
    if ((audioFile as any) instanceof Blob) {
      const arrayBuffer = await (audioFile as Blob).arrayBuffer();
      audioBuffer = Buffer.from(arrayBuffer);
    } else if (typeof audioFile === 'object' && audioFile && 'arrayBuffer' in audioFile) {
        // Fallback for File-like objects
        const arrayBuffer = await (audioFile as any).arrayBuffer();
        audioBuffer = Buffer.from(arrayBuffer);
    } else {
      return NextResponse.json(
        { error: '无效的音频文件格式' },
        { status: 400 }
      );
    }

    // 转换音频为 Base64
    const audioBase64 = audioBuffer.toString('base64');

    // 构建火山引擎请求
    // 参考: https://www.volcengine.com/docs/6561/80618
    const volcBody = {
        app: {
            appid: VOLC_APPID,
            token: VOLC_TOKEN,
            cluster: VOLC_CLUSTER
        },
        user: {
            uid: "user_001"
        },
        audio: {
            format: audioFormat === 'pcm' ? 'pcm' : 'wav',
            rate: parseInt(sampleRate.toString()),
            bits: 16,
            channel: 1,
            language: "zh-CN",
            data: audioBase64
        },
        request: {
            reqid: crypto.randomUUID(),
            workflow: "audio_in,resample,partition,vad,fe,decode,itn,nlu_punctuate",
            sequence: 1,
            nbest: 1,
            show_language: false,
            show_utterances: false,
            result_type: "full",
            // 确保没有传递无效字段
        }
    };

    // console.log(`Sending ASR request to Volcengine: AppID=${VOLC_APPID}, Format=${audioFormat}, Size=${audioBuffer.length}`);

    // 修正 Header 格式，根据火山引擎文档，Authorization 头部格式为 "Bearer; <token>"
    const response = await fetch(VOLC_API_URL, {
        method: 'POST',
        headers: {
            // 火山引擎要求 Authorization 头格式必须包含分号
            'Authorization': `Bearer; ${VOLC_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(volcBody)
    });

    if (!response.ok) {
        const errorText = await response.text();
        // console.error('Volcengine ASR Error:', response.status, errorText);
        
        // Fallback for demo/portfolio if auth fails (401/403)
        // allowing the UI to continue functioning without crashing
        if (response.status === 403 || response.status === 401) {
             // console.warn('Volcengine Auth failed. Returning mock response for demo purposes.');
             return NextResponse.json({
                text: "（演示模式）API 授权失败，这是模拟的识别结果。请检查火山引擎 Token 配置。",
                confidence: 1.0,
                words: []
            });
        }

        // Throw detailed error to be caught below
        throw new Error(`Volcengine ASR API failed: ${response.status} ${errorText.substring(0, 100)}`);
    }

    const result = await response.json();
    // console.log('Volcengine ASR Result:', JSON.stringify(result).substring(0, 200));

    // 解析结果
    // 成功响应示例: { message: "Success", result: [{ text: "你好", ... }], code: 1000 }
    if (result.code === 1000 && result.result && result.result.length > 0) {
        return NextResponse.json({
            text: result.result[0].text,
            confidence: result.result[0].confidence || 1.0,
            words: [] // 可选
        });
    } else {
        // console.warn('Volcengine ASR returned no text:', result);
        return NextResponse.json({
            text: '', // 返回空文本而不是错误，以便前端处理
            error: result.message || '识别为空'
        });
    }

  } catch (error) {
    // console.error('处理ASR请求失败:', error);
    return NextResponse.json(
      { error: '内部服务器错误: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
