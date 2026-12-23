import { getVolcanoEngineConfig, generateVolcanoEngineSignature } from '@/lib/volcanoEngine';
import crypto from 'crypto';

export async function generateEmbedding(text: string): Promise<number[] | null> {
  if (!text) return null;

  try {
    const config = getVolcanoEngineConfig();
    const endpoint = 'https://ark.cn-beijing.volces.com/api/v3/embeddings';
    const model = process.env.DOUBAO_EMBEDDING_MODEL || 'doubao-embedding'; // User needs to set this

    // If using mock/dev without API key, return random vector (for testing only)
    if (!config.accessKey && !config.secretKey && !process.env.DOUBAO_API_KEY) {
        console.warn('No API Key for embeddings, returning mock vector.');
        return new Array(1536).fill(0).map(() => Math.random());
    }

    // Try Bearer Token first (Doubao API style)
    const apiKey = process.env.DOUBAO_API_KEY || config.accessKey;
    if (apiKey && apiKey.startsWith('sk-')) {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                input: text
            })
        });

        if (response.ok) {
            const data = await response.json();
            if (data.data && data.data.length > 0) {
                return data.data[0].embedding;
            }
        } else {
             console.error('Embedding API Failed (Bearer):', await response.text());
        }
    }

    // Fallback to IAM Signature
    if (config.accessKey && config.secretKey) {
        const host = 'ark.cn-beijing.volces.com';
        const path = '/api/v3/embeddings';
        const body = JSON.stringify({
            model: model,
            input: text
        });

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'Host': host
        };

        const timestamp = Math.floor(Date.now() / 1000);
        const sigResult = generateVolcanoEngineSignature(
            'POST',
            path,
            {},
            headers,
            body,
            timestamp,
            { ...config, serviceName: 'ark' }
        );

        const authHeader = `${sigResult.algorithm} Credential=${config.accessKey}/${sigResult.credentialScope}, SignedHeaders=${sigResult.signedHeaders}, Signature=${sigResult.signature}`;

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Host': host,
                'Authorization': authHeader,
                'X-Date': sigResult.xDate,
                'X-Content-Sha256': crypto.createHash('sha256').update(body).digest('hex')
            },
            body: body
        });

        if (response.ok) {
            const data = await response.json();
            if (data.data && data.data.length > 0) {
                return data.data[0].embedding;
            }
        } else {
            console.error('Embedding API Failed (IAM):', await response.text());
        }
    }

  } catch (error) {
    console.error('Generate Embedding Error:', error);
  }

  return null;
}

export function cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) return 0;
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
