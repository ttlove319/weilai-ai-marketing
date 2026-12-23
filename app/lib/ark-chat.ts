import { decrypt } from '@/app/lib/crypto';
import { logArkUsage } from '@/app/lib/ark-usage';
import { prisma } from '@/app/lib/prisma';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

async function getConfig() {
  const saved = await prisma.settings.findFirst({ select: { csArkApiKey: true, csArkModel: true, csArkBaseUrl: true } });
  const apiKey = decrypt(saved?.csArkApiKey || '');
  const model = String(saved?.csArkModel || '');
  const baseUrl = String(saved?.csArkBaseUrl || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/+$/, '');
  if (!apiKey || !model || !baseUrl.startsWith('https://ark.cn-beijing.volces.com/')) {
    throw new Error('豆包客服配置不完整');
  }
  return { apiKey, model, baseUrl };
}

export async function callArkChat(messages: ChatMessage[], route: string, options: { temperature?: number; json?: boolean; maxTokens?: number } = {}): Promise<string> {
  const { apiKey, model, baseUrl } = await getConfig();
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60_000);
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          stream: false,
          max_tokens: options.maxTokens ?? 500,
          ...(options.temperature === undefined ? {} : { temperature: options.temperature }),
          ...(options.json ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }
    if (response.ok) {
      const data = await response.json();
      await logArkUsage(route, data.usage);
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) throw new Error('豆包返回内容为空');
      return content;
    }
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 2) {
      throw new Error(`豆包调用失败（${response.status}）`);
    }
    await new Promise(resolve => setTimeout(resolve, 700 * (2 ** attempt)));
  }
  throw new Error('豆包调用失败');
}

export async function openArkChatStream(messages: ChatMessage[], signal?: AbortSignal): Promise<Response> {
  const { apiKey, model, baseUrl } = await getConfig();
  const url = `${baseUrl}/chat/completions`;
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' };
  const body = { model, messages, stream: true, stream_options: { include_usage: true }, max_tokens: 500 };
  let response = await fetch(url, {
    method: 'POST', headers,
    body: JSON.stringify({ ...body, thinking: { type: 'disabled' } }), signal,
  });
  // Older endpoints may not support the thinking switch.
  if (response.status === 400 || response.status === 422) {
    response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  }
  if (!response.ok || !response.body) throw new Error(`豆包流式调用失败（${response.status}）`);
  return response;
}
