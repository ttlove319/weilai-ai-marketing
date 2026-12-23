import crypto from 'crypto';
import { generateVolcanoEngineSignature, getVolcanoEngineConfig } from '@/lib/volcanoEngine';

export type ChatAnswerSource = 'ai_stream' | 'ai_plain' | 'grounded_fallback';

type AiSettings = {
  csAiProvider?: 'ark' | 'deepseek';
  csCozeApiKey?: string;
  csCozeBotId?: string;
  deepseekApiKey?: string;
  deepseekBaseUrl?: string;
  deepseekModel?: string;
  deepseek?: { apiKey?: string; baseUrl?: string; model?: string };
  doubaoApiKey?: string;
  doubaoApiSecret?: string;
  doubaoAppId?: string;
  doubao?: { apiKey?: string; apiSecret?: string; appId?: string };
  arkChat?: { apiKey?: string; model?: string; baseUrl?: string };
  volcanoEngine?: { accessKeyId?: string; secretAccessKey?: string };
};

const nonEmptyText = (value: unknown): string | null => typeof value === 'string' && value.trim() ? value.trim() : null;

function getArkCredentials(settings: AiSettings) {
  // Prefer dedicated customer-service Ark chat settings over TTS/doubao app ids.
  const configuredKey =
    settings?.arkChat?.apiKey ||
    settings?.doubao?.apiKey ||
    settings?.doubaoApiKey ||
    process.env.DOUBAO_API_KEY ||
    process.env.NEXT_PUBLIC_DOBAO_API_KEY ||
    '';
  const configuredSecret = settings?.doubao?.apiSecret || settings?.doubaoApiSecret || process.env.DOUBAO_API_SECRET || '';
  const separateAccessKey = settings?.volcanoEngine?.accessKeyId || process.env.VOLC_ACCESS_TOKEN || process.env.VOLC_ACCESSKEY || '';
  const separateSecret = settings?.volcanoEngine?.secretAccessKey || process.env.VOLC_SECRET_KEY || process.env.VOLC_SECRETKEY || '';
  const accessKey = configuredKey.startsWith('AKLT') ? configuredKey : separateAccessKey;
  const model =
    settings?.arkChat?.model ||
    (settings?.doubao?.appId && String(settings.doubao.appId).startsWith('ep-') ? settings.doubao.appId : '') ||
    (settings?.doubaoAppId && String(settings.doubaoAppId).startsWith('ep-') ? settings.doubaoAppId : '') ||
    process.env.DOUBAO_MODEL_ENDPOINT ||
    '';
  const baseUrl = (settings?.arkChat?.baseUrl || process.env.NEXT_PUBLIC_DOBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/+$/, '');
  return {
    apiKey: configuredKey && !configuredKey.startsWith('AKLT') ? configuredKey : '',
    accessKey,
    secretKey: configuredKey.startsWith('AKLT') ? (configuredSecret || separateSecret) : separateSecret,
    model,
    baseUrl,
  };
}

function resolveChatProvider(settings: AiSettings): 'ark' | 'deepseek' {
  if (settings?.csAiProvider === 'ark' || settings?.csAiProvider === 'deepseek') return settings.csAiProvider;
  const ark = getArkCredentials(settings);
  if ((ark.apiKey || (ark.accessKey && ark.secretKey)) && ark.model) return 'ark';
  return 'deepseek';
}

/**
 * Helper to determine intent and action
 */
export function determineAction(text: string, aiText: string): string | null {
  if (text.includes('联系') || text.includes('电话') || text.includes('邮件') || aiText.includes('联系')) {
    return 'OPEN_CONTACT_MODAL';
  }
  if (text.includes('首页') || text.includes('返回')) {
    return 'NAVIGATE_HOME';
  }
  if (text.includes('作品') || text.includes('项目')) {
    return 'NAVIGATE_PROJECTS';
  }
  return null;
}

/**
 * Helper to render template
 */
export function renderTemplate(template: string, variables: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    // Support {{key}} format commonly used in prompts
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), value);
    // Also support {key} just in case
    result = result.replace(new RegExp(`{${key}}`, 'g'), value);
  }
  return result;
}

/** Open an upstream OpenAI-compatible stream when the selected provider supports it. */
export async function openAiStream(text: string, settings: AiSettings, renderedPrompt?: string | null, signal?: AbortSignal): Promise<Response | null> {
  if (resolveChatProvider(settings) !== 'ark') return null;
  const { apiKey, model, baseUrl } = getArkCredentials(settings);
  // Ark Access Key (AKLT...) uses the signed plain-request path below.
  if (!apiKey || !model) return null;
  const base = baseUrl.replace(/\/$/, '');
  const url = base.includes('/chat/completions') ? base : `${base}/chat/completions`;
  try {
    const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' };
    const body = {
      model,
      messages: [
        { role: 'system', content: renderedPrompt || 'You are a helpful AI assistant.' },
        { role: 'user', content: text },
      ],
      stream: true,
    };
    let response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...body, thinking: { type: 'disabled' } }),
      signal,
    });
    // Older Ark endpoints may reject the thinking switch. Retry once without
    // it while preserving the same model, prompt and streaming behavior.
    if (response.status === 400 || response.status === 422) {
      await response.body?.cancel().catch(() => {});
      response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
    }
    if (!response.ok || !response.body) {
      console.error('[Chat Stream] Upstream failed:', response.status);
      return null;
    }
    return response;
  } catch (error) {
    if (!signal?.aborted) console.error('[Chat Stream] Upstream request error:', error);
    return null;
  }
}

/**
 * Call Real AI API (Coze / Deepseek / Doubao)
 */
export async function callAiApi(text: string, settings: AiSettings, renderedPrompt?: string | null, conversationId?: string): Promise<string | null> {
  let lastError = null;
  const selectedProvider = resolveChatProvider(settings);

  // 1. Try Coze API first if configured
  const cozeApiKey = settings?.csCozeApiKey || process.env.COZE_API_KEY;
  const cozeBotId = settings?.csCozeBotId || process.env.COZE_BOT_ID;

  if (!settings?.csAiProvider && cozeApiKey && cozeBotId) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s
        const response = await fetch('https://api.coze.com/open_api/v2/chat', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${cozeApiKey}`,
            'Content-Type': 'application/json',
            'Accept': '*/*',
            'Host': 'api.coze.com',
            'Connection': 'keep-alive'
          },
          body: JSON.stringify({
            conversation_id: conversationId || '123', 
            bot_id: cozeBotId,
            user: 'visitor_user',
            query: renderedPrompt || text,
            stream: false,
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
    
        const data = await response.json();
        if (data.messages && data.messages.length > 0) {
          const answer = data.messages.find((message: { type?: string; content?: unknown }) => message.type === 'answer');
          if (answer) return nonEmptyText(answer.content);
        }
      } catch (e) {
        console.error('Coze API Error:', e);
        lastError = `Coze API Error: ${e instanceof Error ? e.message : String(e)}`;
      }
  }

  // 2. Try Deepseek API if configured
  const deepseekApiKey = settings?.deepseekApiKey || settings?.deepseek?.apiKey || process.env.DEEPSEEK_API_KEY;
  if (selectedProvider === 'deepseek' && deepseekApiKey) {
      try {
          const baseUrl = settings?.deepseekBaseUrl || settings?.deepseek?.baseUrl || 'https://api.deepseek.com';
          const model = settings?.deepseekModel || settings?.deepseek?.model || 'deepseek-chat';
          
          console.log('[Chat] Attempting to call Deepseek API:', { baseUrl, model });
          
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 120000); // Increased to 120s
          const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
              method: 'POST',
              headers: {
                  'Authorization': `Bearer ${deepseekApiKey}`,
                  'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                  model: model,
                  messages: [
                      { role: 'system', content: renderedPrompt || 'You are a helpful AI assistant.' },
                      { role: 'user', content: text }
                  ],
                  stream: false
              }),
              signal: controller.signal
          });
          clearTimeout(timeoutId);

          if (response.ok) {
              const data = await response.json();
              if (data.choices && data.choices.length > 0) {
                  return nonEmptyText(data.choices[0].message.content);
              }
          } else {
              const errorText = await response.text();
              console.error('Deepseek API Failed:', response.status, errorText);
              lastError = `Deepseek API Failed: ${response.status}`;
          }
      } catch (e) {
          console.error('Deepseek API Error:', e);
          lastError = `Deepseek API Error: ${e instanceof Error ? e.message : String(e)}`;
      }
  }

  // 3. Fallback to Doubao/Volcengine API (OpenAI Compatible)
  const arkCredentials = getArkCredentials(settings);
  const doubaoAppId = arkCredentials.model;
  const doubaoApiSecret = arkCredentials.secretKey;
  
  const defaultArkUrl = arkCredentials.baseUrl || 'https://ark.cn-beijing.volces.com/api/v3';
  const configuredUrl = settings?.arkChat?.baseUrl || process.env.NEXT_PUBLIC_DOBAO_BASE_URL;
  
  const bearerToken = arkCredentials.apiKey || null;

  if (selectedProvider === 'ark' && bearerToken) {
      try {
          console.log('[Chat AI] Attempting Ark API with bearer authentication.');
          
          const buildUrl = (base: string) => {
              if (!base) return null;
              if (base.includes('/chat/completions')) return base;
              return `${base.replace(/\/$/, '')}/chat/completions`;
          };
          
          const urlsToTry = [];
          const bUrl = buildUrl(configuredUrl || '');
          if (bUrl) urlsToTry.push(bUrl);
          urlsToTry.push(buildUrl(defaultArkUrl));
          
          let success = false;
          let responseData = null;
          
          for (const url of urlsToTry) {
               if (!url) continue;
               try {
                   console.log(`[Chat] Trying URL: ${url}`);
                   const model = doubaoAppId || 'doubao-pro-4k';
                   
                   const controller = new AbortController();
                   const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s
                   const response = await fetch(url, {
                       method: 'POST',
                       headers: {
                           'Authorization': `Bearer ${bearerToken}`,
                           'Content-Type': 'application/json'
                       },
                       body: JSON.stringify({
                           model: model, 
                           messages: [
                               { role: 'system', content: renderedPrompt || 'You are a helpful AI assistant.' },
                               { role: 'user', content: text }
                           ],
                           stream: false
                       }),
                       signal: controller.signal
                   });
                   clearTimeout(timeoutId);

                   if (response.ok) {
                       const data = await response.json();
                       if (data.choices && data.choices.length > 0) {
                           responseData = nonEmptyText(data.choices[0].message.content);
                           success = Boolean(responseData);
                           break; 
                       }
                   } else {
                       const errorText = await response.text();
                       console.error(`Doubao API Failed (${url}):`, response.status, errorText);
                       lastError = `Doubao API (${url}) Failed: ${response.status} ${errorText.substring(0, 100)}`;
                   }
               } catch (e) {
                   console.error(`Doubao API Network Error (${url}):`, e);
                   lastError = `Doubao API (${url}) Network Error: ${e instanceof Error ? e.message : String(e)}`;
               }
          }
          
          if (success && responseData) {
              return responseData;
          }
          
      } catch (e) {
          console.error('Doubao API Error:', e);
          lastError = `Doubao API Error: ${e instanceof Error ? e.message : String(e)}`;
      }
  }

  // 4. Fallback to Volcengine IAM Authentication (Ark API)
   const volcConfig = getVolcanoEngineConfig({
       accessKey: arkCredentials.accessKey || undefined,
       secretKey: doubaoApiSecret || undefined,
       appKey: doubaoAppId || undefined
   });
   
   // Only AKLT access keys use IAM signing. An Ark bearer API key must never
   // fall through to IAM with the voice-service secret after a model error.
   if (selectedProvider === 'ark' && !bearerToken && volcConfig.accessKey && volcConfig.secretKey) {
       try {
           console.log('[Chat AI] Attempting Ark API with Access Key authentication.');
           const host = 'ark.cn-beijing.volces.com';
           const path = '/api/v3/chat/completions';
           const endpoint = `https://${host}${path}`;
           
           const model = doubaoAppId || process.env.DOUBAO_MODEL_ENDPOINT || 'doubao-pro-4k';
           
           const body = JSON.stringify({
               model: model,
               messages: [
                   { role: 'system', content: renderedPrompt || 'You are a helpful AI assistant.' },
                   { role: 'user', content: text }
               ],
               stream: false
           });

           const timestamp = Math.floor(Date.now() / 1000);
           const xDate = new Date(timestamp * 1000).toISOString().replace(/[:-]|\.\d{3}/g, '');
           const payloadHash = crypto.createHash('sha256').update(body).digest('hex');
           // These headers must be included in the canonical signature. Adding
           // them only after signing causes Ark to reject valid AKLT requests.
           const headers: Record<string, string> = {
               'Content-Type': 'application/json',
               'Host': host,
               'X-Date': xDate,
               'X-Content-Sha256': payloadHash,
           };
           
           const sigResult = generateVolcanoEngineSignature(
               'POST',
               path,
               {},
               headers,
               body,
               timestamp,
               { ...volcConfig, serviceName: 'ark' }
           );
           
           const authHeader = `${sigResult.algorithm} Credential=${volcConfig.accessKey}/${sigResult.credentialScope}, SignedHeaders=${sigResult.signedHeaders}, Signature=${sigResult.signature}`;
           
           const controller = new AbortController();
           const timeoutId = setTimeout(() => controller.abort(), 60000);
           const response = await fetch(endpoint, {
               method: 'POST',
               headers: {
                   'Content-Type': 'application/json',
                   'Host': host,
                   'Authorization': authHeader,
                   'X-Date': sigResult.xDate,
                   'X-Content-Sha256': payloadHash
               },
               body: body,
               signal: controller.signal
           });
           clearTimeout(timeoutId);

           if (response.ok) {
               const data = await response.json();
               if (data.choices && data.choices.length > 0) {
                    return nonEmptyText(data.choices[0].message.content);
               }
           } else {
               const errorText = await response.text();
               console.error('Ark IAM API Failed:', response.status, errorText);
               lastError = `Ark IAM API Failed: ${response.status} ${errorText.substring(0, 100)}`;
           }

       } catch (e) {
           console.error('Ark IAM API Error:', e);
           lastError = `Ark IAM API Error: ${e instanceof Error ? e.message : String(e)}`;
       }
   }

  console.warn('[Chat AI] No upstream answer; grounded fallback will be used.', {
    selectedProvider,
    arkAuth: arkCredentials.apiKey ? 'api_key' : arkCredentials.accessKey && arkCredentials.secretKey ? 'access_key' : 'missing',
    modelConfigured: Boolean(arkCredentials.model),
    lastError,
  });
  return null;
}
