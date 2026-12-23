import { getVolcanoEngineConfig, generateVolcanoEngineSignature } from '@/lib/volcanoEngine';
import crypto from 'crypto';

export class ContextEnhancer {
    
    static async resolveCoreference(history: {role: string, content: string}[], currentInput: string): Promise<string> {
        // If history is short, no need to resolve
        if (history.length === 0) return currentInput;

        // Build prompt
        const historyText = history.slice(-5).map(h => `[${h.role}]: ${h.content}`).join('\n');
        const prompt = `
Task: Rewrite the last user input to resolve any coreferences (pronouns like "it", "that", "the article") based on the history.
Make the query self-contained.
Do NOT change the intent.
Return ONLY the rewritten text.

History:
${historyText}

User Input: ${currentInput}
Rewritten Input:`;

        try {
             // Reuse Volcano/Doubao logic (Simplified here)
             const config = getVolcanoEngineConfig();
             // Use API Key if available (Simpler)
             const apiKey = process.env.DOUBAO_API_KEY || config.accessKey;
             const model = process.env.DOUBAO_MODEL_ENDPOINT || 'doubao-pro-4k';
             
             if (apiKey && apiKey.startsWith('sk-')) {
                 const controller = new AbortController();
                 const timeoutId = setTimeout(() => controller.abort(), 1500); // 1.5s timeout

                 try {
                     const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/chat/completions', {
                         method: 'POST',
                         headers: {
                             'Content-Type': 'application/json',
                             'Authorization': `Bearer ${apiKey}`
                         },
                         body: JSON.stringify({
                             model: model,
                             messages: [
                                 { role: 'system', content: 'You are a helpful assistant for coreference resolution.' },
                                 { role: 'user', content: prompt }
                             ],
                             temperature: 0.1 // Low temp for deterministic rewriting
                         }),
                         signal: controller.signal
                     });
                     clearTimeout(timeoutId);
                     
                     if (response.ok) {
                         const data = await response.json();
                         const rewritten = data.choices[0]?.message?.content?.trim();
                         return rewritten || currentInput;
                     }
                 } catch (fetchError: any) {
                     clearTimeout(timeoutId);
                     if (fetchError.name === 'AbortError') {
                         console.warn('Coreference resolution timed out, using original input.');
                     } else {
                         throw fetchError;
                     }
                 }
             }
             // Fallback to original if API fails or not configured
             return currentInput;

        } catch (e) {
            console.error('Coreference resolution failed:', e);
            return currentInput;
        }
    }
}
