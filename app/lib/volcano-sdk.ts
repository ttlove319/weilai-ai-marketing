import crypto from 'crypto';
import { Readable } from 'stream';

interface VolcanoConfig {
    accessKeyId: string;
    secretAccessKey: string;
    region?: string;
    service?: string;
    host?: string;
    sessionToken?: string;
}

interface RequestOptions {
    method: string;
    path: string;
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: any;
    timeout?: number;
}

export class VolcanoClient {
    private config: VolcanoConfig;

    constructor(config: VolcanoConfig) {
        this.config = {
            region: 'cn-beijing',
            service: 'cv', // Default to CV (Computer Vision)
            host: 'visual.volcengineapi.com',
            ...config
        };
    }

    private hmac(key: string | Buffer, data: string): Buffer {
        return crypto.createHmac('sha256', key).update(data).digest();
    }

    private sha256(data: string): string {
        return crypto.createHash('sha256').update(data).digest('hex');
    }

    private getISODate(): { date: string, dateTime: string } {
        const now = new Date();
        const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
        return {
            date: iso.substring(0, 8),
            dateTime: iso
        };
    }

    public async request(options: RequestOptions): Promise<any> {
        const { date, dateTime } = this.getISODate();
        const method = options.method.toUpperCase();
        const path = options.path;
        const query = new URLSearchParams(options.query || {}).toString();
        
        // 1. Canonical Headers
        const headers: Record<string, string> = {
            'Host': this.config.host!,
            'Content-Type': 'application/json; charset=utf-8',
            'X-Date': dateTime,
            ...options.headers
        };
        
        if (this.config.sessionToken) {
            headers['X-Security-Token'] = this.config.sessionToken;
        }

        const signedHeaders = Object.keys(headers)
            .map(k => k.toLowerCase())
            .sort()
            .join(';');

        const canonicalHeaders = Object.keys(headers)
            .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
            .map(k => `${k.toLowerCase()}:${headers[k].trim()}\n`)
            .join('');

        const payloadHash = this.sha256(options.body ? JSON.stringify(options.body) : '');

        // 2. Canonical Request
        const canonicalRequest = [
            method,
            path,
            query,
            canonicalHeaders,
            signedHeaders,
            payloadHash
        ].join('\n');

        // 3. String to Sign
        const credentialScope = `${date}/${this.config.region}/${this.config.service}/request`;
        const stringToSign = [
            'HMAC-SHA256',
            dateTime,
            credentialScope,
            this.sha256(canonicalRequest)
        ].join('\n');

        // 4. Calculate Signature
        const kDate = this.hmac(this.config.secretAccessKey, date);
        const kRegion = this.hmac(kDate, this.config.region!);
        const kService = this.hmac(kRegion, this.config.service!);
        const kSigning = this.hmac(kService, 'request');
        const signature = this.hmac(kSigning, stringToSign).toString('hex');

        // 5. Authorization Header
        const authHeader = `HMAC-SHA256 Credential=${this.config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
        headers['Authorization'] = authHeader;

        // Execute Request
        const url = `https://${this.config.host}${path}${query ? '?' + query : ''}`;
        
        // Retry Logic with Exponential Backoff
        let retries = 3;
        let lastError: any;

        while (retries > 0) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), options.timeout || 10000);

                const response = await fetch(url, {
                    method,
                    headers,
                    body: options.body ? JSON.stringify(options.body) : undefined,
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                if (!response.ok) {
                    const errorText = await response.text();
                    let errorJson;
                    try { errorJson = JSON.parse(errorText); } catch { }
                    
                    // Handle 429 and 5xx
                    if (response.status === 429 || response.status >= 500) {
                        throw new Error(`Volcano API Error ${response.status}: ${errorText}`);
                    }
                    
                    throw new Error(`Volcano API Error ${response.status}: ${errorJson?.ResponseMetadata?.Error?.Message || errorText}`);
                }

                return await response.json();
            } catch (err: any) {
                lastError = err;
                if (err.name === 'AbortError' || err.message.includes('429') || err.message.includes('50')) {
                    retries--;
                    await new Promise(r => setTimeout(r, (4 - retries) * 500)); // 500ms, 1000ms, 1500ms
                    continue;
                }
                throw err;
            }
        }
        throw lastError;
    }
}
