
import crypto from 'crypto';
import WebSocket from 'ws';
import { getSettings } from '@/app/lib/settings';
import zlib from 'zlib';

import { Readable, PassThrough } from 'stream';

// Protocol Constants
const PROTOCOL_VERSION = 1;
const HEADER_SIZE = 1;
const MSG_TYPE_FULL_CLIENT_REQUEST = 1; // 0b0001
const MSG_TYPE_AUDIO_ONLY_SERVER = 11; // 0b1011
const MSG_TYPE_FULL_SERVER_RESPONSE = 9; // 0b1001
const MSG_TYPE_ERROR = 15; // 0b1111
const SERIALIZATION_JSON = 1;
const SERIALIZATION_RAW = 0;
const COMPRESSION_NONE = 0;
const COMPRESSION_GZIP = 1;

function getTTSCandidates(voice: string, configuredCluster: string | undefined): Array<{ cluster: string; speaker: string }> {
    const candidates: Array<{ cluster: string; speaker: string }> = [];
    const s1 = voice;
    const s2 = voice.replace('_bigtts', '');
    
    // Default/Configured Cluster Logic
    let defaultCluster = configuredCluster;
    if (!defaultCluster || defaultCluster === 'volc.tts_logic.default') {
        if (voice.includes('wanwanxiaohe')) {
            defaultCluster = 'volc.service_type.10029'; 
        } else if (voice.startsWith('S_') || voice.includes('bigtts')) {
            defaultCluster = 'volc.megatts.default';
        } else {
            defaultCluster = 'volc.tts_logic.default';
        }
    }
    
    // Priority 1: Configured/Inferred
    if (defaultCluster) {
        candidates.push({ cluster: defaultCluster, speaker: s1 });
    }
    
    // Priority 2: Standard BigTTS if applicable
    if (s1.includes('bigtts')) {
        candidates.push({ cluster: 'volc.bigtts.synthesis', speaker: s1 });
    }
    
    // Priority 3: MegaTTS (for S_ voices or as general fallback)
    candidates.push({ cluster: 'volc.megatts.default', speaker: s1 });
    
    // Priority 4: Service Type 10029 (from official demo)
    candidates.push({ cluster: 'volc.service_type.10029', speaker: s1 });
    
    // Priority 5: Standard Defaults
    candidates.push({ cluster: 'volc.tts_logic.default', speaker: s2 });
    candidates.push({ cluster: 'volc.tts_logic.benchmark', speaker: s2 });
    
    // Deduplicate
    return candidates.filter((c, index, self) => 
        index === self.findIndex((t) => (
            t.cluster === c.cluster && t.speaker === c.speaker
        ))
    );
}

export async function streamTTS(text: string, voice: string = 'zh_female_cancan_mars_bigtts'): Promise<Readable> {
    const settings = await getSettings();
    const VOLC_APPID = settings.podcast?.appId;
    const VOLC_TOKEN = settings.podcast?.accessToken;
    const configuredCluster = settings.podcast?.cluster;

    const VOLC_TTS_WS_URL = 'wss://openspeech.bytedance.com/api/v3/tts/unidirectional/stream';
    if (!text) throw new Error('Text is required');
    if (!VOLC_APPID || !VOLC_TOKEN) throw new Error('Server config missing');

    const outStream = new PassThrough();
    const candidates = getTTSCandidates(voice, configuredCluster);
    
    const tryCandidate = (index: number) => {
        if (index >= candidates.length) {
            outStream.destroy(new Error("All TTS candidates failed"));
            return;
        }

        const candidate = candidates[index];
        // console.log(`[TTS Stream] Trying candidate ${index + 1}/${candidates.length}: Cluster=${candidate.cluster}, Speaker=${candidate.speaker}`);

        const headers = {
            'X-Api-App-Key': VOLC_APPID,
            'X-Api-Access-Key': VOLC_TOKEN,
            'X-Api-Resource-Id': candidate.cluster,
            'X-Api-Connect-Id': crypto.randomUUID()
        };

        const ws = new WebSocket(VOLC_TTS_WS_URL, { headers });
        let isConnected = false;
        let hasError = false;
        let hasReceivedAudio = false;

        const timeout = setTimeout(() => {
            if (!hasError && ws.readyState !== WebSocket.CLOSED) {
                ws.close();
                if (!hasReceivedAudio) {
                    // Try next candidate
                    tryCandidate(index + 1);
                } else {
                    outStream.end(); 
                }
            }
        }, 15000);

        ws.on('unexpected-response', (req, res) => {
            let body = '';
            res.on('data', (chunk) => { body += chunk; });
            res.on('end', () => {
                hasError = true;
                ws.close();
                if (!hasReceivedAudio) {
                    // console.warn(`[TTS Stream] Handshake failed for cluster ${candidate.cluster}: ${res.statusCode} ${res.statusMessage}`);
                    tryCandidate(index + 1);
                } else {
                     outStream.destroy(new Error(`TTS Handshake Error mid-stream: ${res.statusCode}`));
                }
            });
        });

        ws.on('open', () => {
            isConnected = true;
            const reqPayload = {
                user: { uid: crypto.randomUUID() },
                req_params: {
                    speaker: candidate.speaker,
                    audio_params: {
                        format: "mp3",
                        sample_rate: 24000,
                        enable_timestamp: true
                    },
                    additions: JSON.stringify({ disable_markdown_filter: false }),
                    text: text
                }
            };

            const payloadBuffer = Buffer.from(JSON.stringify(reqPayload));
            const header = Buffer.alloc(HEADER_SIZE);
            header[0] = (PROTOCOL_VERSION << 4) | MSG_TYPE_FULL_CLIENT_REQUEST;
            
            const sizeBuffer = Buffer.alloc(4);
            sizeBuffer.writeUInt32BE(payloadBuffer.length);
            
            const metaBuffer = Buffer.alloc(4);
            metaBuffer[0] = (SERIALIZATION_JSON << 4) | COMPRESSION_NONE;

            ws.send(Buffer.concat([header, sizeBuffer, metaBuffer, payloadBuffer]));
        });

        ws.on('message', (data: Buffer) => {
            try {
                const header = data[0];
                const msgType = header & 0x0F;
                const msgVersion = header >> 4;

                if (msgVersion !== PROTOCOL_VERSION) return;

                if (msgType === MSG_TYPE_AUDIO_ONLY_SERVER) {
                    if (data.length <= 5) return;
                    const payload = data.subarray(5);
                    hasReceivedAudio = true;
                    outStream.write(payload);
                } else if (msgType === MSG_TYPE_FULL_SERVER_RESPONSE) {
                    if (data.length < 9) return;
                    const size = data.readUInt32BE(1);
                    const meta = data.readUInt32BE(5);
                    const compression = meta & 0x0F;
                    
                    let payload = data.subarray(9, 9 + size);
                    
                    if (compression === COMPRESSION_GZIP) {
                        try {
                            payload = zlib.gunzipSync(payload);
                        } catch (e) {
                            // console.error('Gunzip error', e);
                            return;
                        }
                    }
                    
                    try {
                        const json = JSON.parse(payload.toString());
                        if (json.data) {
                            const audioBuffer = Buffer.from(json.data, 'base64');
                            hasReceivedAudio = true;
                            outStream.write(audioBuffer);
                        }
                        if (json.sequence < 0) {
                            ws.close();
                            outStream.end();
                            clearTimeout(timeout);
                        }
                    } catch (e) {
                        // console.error('JSON parse error', e);
                    }
                } else if (msgType === MSG_TYPE_ERROR) {
                    const size = data.readUInt32BE(1);
                    const payload = data.subarray(9, 9 + size);
                    const errorMsg = payload.toString();
                    
                    hasError = true;
                    ws.close();
                    
                    if (!hasReceivedAudio) {
                        // console.warn(`[TTS Stream] Error from cluster ${candidate.cluster}: ${errorMsg}`);
                        tryCandidate(index + 1);
                    } else {
                        // console.error('[TTS Stream] Error mid-stream:', errorMsg);
                        outStream.destroy(new Error(errorMsg));
                    }
                }
            } catch (e) {
                // console.error('Stream Parse Error:', e);
            }
        });

        ws.on('close', () => {
            if (!hasError && !hasReceivedAudio && isConnected) {
                 // Closed without error but also no audio? strange.
                 // Maybe just finished?
                 outStream.end();
            } else if (!hasError && hasReceivedAudio) {
                 outStream.end();
            }
            clearTimeout(timeout);
        });

        ws.on('error', (err) => {
            hasError = true;
            clearTimeout(timeout);
            if (!hasReceivedAudio) {
                // console.warn(`[TTS Stream] Socket error for cluster ${candidate.cluster}: ${err.message}`);
                tryCandidate(index + 1);
            } else {
                outStream.destroy(err);
            }
        });
    };

    tryCandidate(0);
    return outStream;
}

export async function generateTTS(text: string, voice: string = 'zh_female_cancan_mars_bigtts', signal?: AbortSignal): Promise<Buffer> {
    const settings = await getSettings();
    const VOLC_APPID = settings.podcast?.appId;
    const VOLC_TOKEN = settings.podcast?.accessToken;
    const configuredCluster = settings.podcast?.cluster;

    const VOLC_TTS_WS_URL = 'wss://openspeech.bytedance.com/api/v3/tts/unidirectional/stream';
    if (!text) throw new Error('Text is required');
    if (!VOLC_APPID || !VOLC_TOKEN) throw new Error('Server config missing');
    if (signal?.aborted) {
        const error = new Error('TTS request aborted');
        error.name = 'AbortError';
        throw error;
    }

    const candidates = getTTSCandidates(voice, configuredCluster);

    const tryOnce = (clusterId: string, speaker: string): Promise<Buffer> => {
        return new Promise<Buffer>((resolve, reject) => {
            const headers = {
                'X-Api-App-Key': VOLC_APPID,
                'X-Api-Access-Key': VOLC_TOKEN,
                'X-Api-Resource-Id': clusterId,
                'X-Api-Connect-Id': crypto.randomUUID()
            };
            const ws = new WebSocket(VOLC_TTS_WS_URL, { headers });
            const chunks: Buffer[] = [];
            let isConnected = false;
            let hasError = false;
            let settled = false;
            const abortError = () => {
                const error = new Error('TTS request aborted');
                error.name = 'AbortError';
                return error;
            };
            const cleanup = () => {
                clearTimeout(timeout);
                signal?.removeEventListener('abort', onAbort);
            };
            const complete = (error?: Error) => {
                if (settled) return;
                settled = true;
                cleanup();
                if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close();
                if (error) reject(error);
                else if (chunks.length > 0) resolve(Buffer.concat(chunks));
                else reject(new Error('TTS finished without audio'));
            };
            const finish = () => complete();
            const onAbort = () => complete(abortError());
            const timeout = setTimeout(() => {
                if (settled || hasError) return;
                if (chunks.length > 0) complete();
                else if (!isConnected) complete(new Error('TTS Connection Timeout (Handshake not completed)'));
                else complete(new Error('TTS Response Timeout (Server accepted connection but sent no audio)'));
            }, 15000);
            signal?.addEventListener('abort', onAbort, { once: true });
            ws.on('unexpected-response', (req, res) => {
                let body = '';
                res.on('data', (chunk) => { body += chunk; });
                res.on('end', () => {
                    let errorMsg = `TTS Handshake Error: ${res.statusCode} ${res.statusMessage}`;
                    try {
                        const jsonBody = JSON.parse(body);
                        if (jsonBody.message) errorMsg += ` - ${jsonBody.message}`;
                        if (jsonBody.error) errorMsg += ` - ${JSON.stringify(jsonBody.error)}`;
                    } catch {
                        errorMsg += ` - ${body}`;
                    }
                    complete(new Error(errorMsg));
                });
            });
            ws.on('open', () => {
                isConnected = true;
                const reqPayload = {
                    user: { uid: crypto.randomUUID() },
                    req_params: {
                        speaker: speaker,
                        audio_params: {
                            format: "mp3",
                            sample_rate: 24000,
                            enable_timestamp: true
                        },
                        additions: JSON.stringify({
                            disable_markdown_filter: false
                        }),
                        text: text
                    }
                };
                const payloadBytes = Buffer.from(JSON.stringify(reqPayload));
                const header = Buffer.alloc(4);
                header[0] = 0x11;
                header[1] = 0x10;
                header[2] = 0x10;
                header[3] = 0x00;
                const sizeBytes = Buffer.alloc(4);
                sizeBytes.writeInt32BE(payloadBytes.length, 0);
                const msg = Buffer.concat([header, sizeBytes, payloadBytes]);
                ws.send(msg, (err) => {
                    if (err) {
                        complete(err);
                    }
                });
            });
            const handleMessage = (data: Buffer) => {
                if (hasError) return;
                if (data.length < 4) return;
                
                const msgType = (data[1] >> 4) & 0x0F;
                const msgTypeSpecificFlags = data[1] & 0x0F;
                const compression = data[2] & 0x0F;
                
                let offset = 4;
                let serverEvent: number | undefined;
                
                if (msgTypeSpecificFlags === 1 || msgTypeSpecificFlags === 3) {
                    offset += 4; 
                }
                
                if (msgTypeSpecificFlags === 4) {
                    if (offset + 4 > data.length) return;
                    const event = data.readInt32BE(offset);
                    serverEvent = event;
                    offset += 4;
                    const isConnectionEvent = [1, 2, 50, 51, 52].includes(event);
                    
                    if (msgType !== MSG_TYPE_ERROR && !isConnectionEvent) {
                         if (offset + 4 > data.length) return;
                         const sessionIdLen = data.readInt32BE(offset);
                         offset += 4;
                         offset += sessionIdLen;
                    }
                    if ([50, 51, 52].includes(event)) {
                         if (offset + 4 > data.length) return;
                         const connectIdLen = data.readInt32BE(offset);
                         offset += 4;
                         offset += connectIdLen;
                    }
                }
                
                if (msgType === MSG_TYPE_ERROR) {
                     offset += 4;
                }
                
                if (offset + 4 > data.length) return;
                const size = data.readInt32BE(offset);
                offset += 4;
                
                if (offset + size > data.length) return;
                const payload = data.subarray(offset, offset + size);
                
                if (msgType === MSG_TYPE_AUDIO_ONLY_SERVER) {
                    let chunkToAdd = payload;
                    if (compression === COMPRESSION_GZIP) {
                        try {
                            chunkToAdd = zlib.gunzipSync(payload);
                        } catch (err) {
                            // console.error('Decompression error:', err);
                            chunkToAdd = payload;
                        }
                    }
                    chunks.push(chunkToAdd);
                } else if (msgType === MSG_TYPE_ERROR) {
                    hasError = true;
                    // console.error('[TTS] Server Error:', payload.toString());
                    complete(new Error(payload.toString()));
                } else if (msgType === MSG_TYPE_FULL_SERVER_RESPONSE) {
                    if (serverEvent === 152 || serverEvent === 102) finish();
                }
            };
            
            ws.on('message', handleMessage);
            ws.on('close', (code, reason) => {
                if (settled) return;
                if (hasError) return; 
                if (chunks.length > 0) {
                    complete();
                } else {
                    complete(new Error(`TTS Connection Closed (Code: ${code}, Reason: ${reason.toString() || 'Unknown'}) - No audio received`));
                }
            });
            ws.on('error', (err) => {
                complete(err);
            });
        });
    };

    // Iterate candidates
    for (const c of candidates) {
        if (signal?.aborted) {
            const error = new Error('TTS request aborted');
            error.name = 'AbortError';
            throw error;
        }
        try {
            // console.log(`[TTS Generate] Trying Cluster: ${c.cluster}, Speaker: ${c.speaker}`);
            return await tryOnce(c.cluster, c.speaker);
        } catch (err: unknown) {
            if (err instanceof Error && err.name === 'AbortError') throw err;
            const m = String(err instanceof Error ? err.message : err || '');
            if (!(m.includes('403') || m.toLowerCase().includes('forbidden') || m.toLowerCase().includes('resource'))) {
                throw err;
            }
            // Otherwise loop to next candidate
        }
    }
    throw new Error('All TTS candidates failed');
}
