
import { api } from './api';

export type PodcastGenerationMode = 'summary' | 'prompt' | 'dialog';

export interface PodcastPlayOptions {

    voiceId?: string;
    speedRatio?: number;
    pitchRatio?: number;
    mode?: PodcastGenerationMode;
    promptText?: string;
    dialogText?: string;
}

const MSG_TYPE_FULL_SERVER_RESPONSE = 0b1001;
const MSG_TYPE_AUDIO_ONLY_RESPONSE = 0b1011;
const MSG_TYPE_ERROR_RESPONSE = 0b1111;

const SERIALIZATION_RAW = 0b0000;
const SERIALIZATION_JSON = 0b0001;

const FLAG_NO_SEQ = 0b0000;
const FLAG_POSITIVE_SEQ = 0b0001;
const FLAG_NEGATIVE_SEQ = 0b0011;
const FLAG_WITH_EVENT = 0b0100;

const EVENT_START_CONNECTION = 1;
const EVENT_FINISH_CONNECTION = 2;
const EVENT_CONNECTION_STARTED = 50;
const EVENT_CONNECTION_FAILED = 51;
const EVENT_CONNECTION_FINISHED = 52;

const EVENT_SESSION_FINISHED = 152;
const EVENT_PODCAST_ROUND_RESPONSE = 361;

export class DoubaoPodcastPlayer {
    private ws: WebSocket | null = null;
    private audioContext: AudioContext | null = null;
    private activeSources: AudioBufferSourceNode[] = []; // Track active sources to stop them manually
    private nextStartTime: number = 0;
    private isPlaying: boolean = false;
    private audioQueue: AudioBuffer[] = [];
    private isProcessing: boolean = false;
    private retryCount: number = 0;
    private maxRetries: number = 3;
    
    private connectionTimeoutId: any = null;
    private bufferingTimeoutId: any = null;
    private readonly CONNECTION_TIMEOUT_MS = 10000;
    private readonly BUFFERING_TIMEOUT_MS = 30000;
    private readonly SAMPLE_RATE = 24000;
    private readonly PREBUFFER_SECONDS = 0.5; // Reduced back to 0.5s for faster start
    private readonly MIN_MERGE_SAMPLES = Math.floor(24000 * 0.5); // 0.5s merge window
    private pendingPCMChunks: Float32Array[] = [];
    private pendingSamples: number = 0;

    private listeners: ((state: string) => void)[] = [];
    private progressListeners: ((current: number, total: number) => void)[] = [];
    public currentArticleId: string | null = null;
    
    // Cache for PCM data
    // Key: Generated from articleId + options
    // Value: List of Float32Array chunks
    private pcmCache: Map<string, { chunks: Float32Array[], complete: boolean }> = new Map();
    private readonly MAX_CACHE_SIZE = 3;

    private currentCacheKey: string | null = null;
    private currentSessionChunks: Float32Array[] = [];

    // Callbacks
    onError: (error: string) => void = () => {};
    // onProgress removed in favor of subscribeProgress
    
    constructor() {
        // Initialize AudioContext lazily (must be user initiated)
    }

    subscribe(callback: (state: string) => void) {
        this.listeners.push(callback);
        return () => {
            this.listeners = this.listeners.filter(cb => cb !== callback);
        };
    }

    subscribeProgress(callback: (current: number, total: number) => void) {
        this.progressListeners.push(callback);
        return () => {
            this.progressListeners = this.progressListeners.filter(cb => cb !== callback);
        };
    }
    
    private progressInterval: any = null;
    private playbackStartTime: number = 0;
    private totalDuration: number = 0;

    private startProgressTracking() {
        if (this.progressInterval) clearInterval(this.progressInterval);
        this.progressInterval = setInterval(() => {
            if (this.audioContext && this.isPlaying) {
                const currentTime = this.audioContext.currentTime;
                // If playbackStartTime is 0, we haven't started playing yet
                if (this.playbackStartTime > 0) {
                    const elapsed = Math.max(0, currentTime - this.playbackStartTime);
                    // For streaming, duration is dynamic (at least elapsed). 
                    // For file, totalDuration is set.
                    const duration = Math.max(this.totalDuration, elapsed);
                    
                    this.progressListeners.forEach(cb => cb(elapsed, duration));
                }
            }
        }, 100);
    }

    private stopProgressTracking() {
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
            this.progressInterval = null;
        }
    }

    private addToCache(key: string, data: { chunks: Float32Array[], complete: boolean }) {
        // Simple LRU: Delete oldest if full
        if (this.pcmCache.size >= this.MAX_CACHE_SIZE) {
            const firstKey = this.pcmCache.keys().next().value;
            if (firstKey) {
                console.log('[PodcastPlayer] Cache full, removing:', firstKey);
                this.pcmCache.delete(firstKey);
            }
        }
        this.pcmCache.set(key, data);
    }

    private emitStateChange(state: 'idle' | 'connecting' | 'playing' | 'buffering' | 'finished' | 'error' | 'paused') {
        this.listeners.forEach(cb => cb(state));
        this._currentState = state;
    }

    private initAudioContext() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }

    public get state() {
        if (!this.audioContext) return 'idle';
        // Need to track internal state better because audioContext state is simple
        // For now, return what we last emitted? 
        // We don't store internal state variable except isPlaying boolean which is insufficient
        return this._currentState;
    }
    
    private _currentState: 'idle' | 'connecting' | 'playing' | 'buffering' | 'finished' | 'error' | 'paused' = 'idle';

    async pause() {
        console.log('[PodcastPlayer] Pause called. Context state:', this.audioContext?.state);
        this.isPlaying = false; // Mark as not playing
        if (this.audioContext) {
            try {
                if (this.audioContext.state === 'running') {
                    await this.audioContext.suspend();
                }
                // Force state update regardless of previous state if we want to pause
                this.emitStateChange('paused');
            } catch (e) {
                console.error('[PodcastPlayer] Pause failed:', e);
            }
        } else {
             this.emitStateChange('paused');
        }
    }

    async resume() {
        if (this.audioContext) {
            try {
                if (this.audioContext.state === 'suspended') {
                    await this.audioContext.resume();
                }
                this.isPlaying = true;
                this.emitStateChange('playing');
                // Trigger queue processing in case we have pending chunks
                this.processQueue();
            } catch (e) {
                console.error('[PodcastPlayer] Resume failed:', e);
            }
        }
    }
    
    private isSameOptions(options?: PodcastPlayOptions) {
        // We can't easily check previous options unless we store them. 
        // For now, assume if articleId matches and we are paused, it's a resume.
        return true; 
    }

    private getCacheKey(articleId: string, text: string, options?: PodcastPlayOptions): string {
        const mode = options?.mode || 'summary';
        const voice = options?.voiceId || 'default';
        const speed = options?.speedRatio || 1.0;
        const pitch = options?.pitchRatio || 1.0;
        // Include length/hash of variable texts to differentiate
        const promptLen = options?.promptText?.length || 0;
        const dialogLen = options?.dialogText?.length || 0;
        return `${articleId}|${mode}|${voice}|${speed}|${pitch}|${promptLen}|${dialogLen}`;
    }

    async play(text: string, articleId: string, options?: PodcastPlayOptions) {
        // Generate new session ID for this play attempt
        const playSessionId = Math.random().toString(36).substring(2);
        this.currentPlaySessionId = playSessionId;

        // Resume check
        const cacheKey = this.getCacheKey(articleId, text, options);
        if (this.currentArticleId === articleId && this._currentState === 'paused' && this.currentCacheKey === cacheKey) {
             console.log('[PodcastPlayer] Resuming playback');
             this.resume();
             return;
        }

        this.stop();
            this.currentArticleId = articleId;
            this.retryCount = 0;
            this.initAudioContext();
            
            // Reset tracking
            this.playbackStartTime = 0;
            this.totalDuration = 0;
            this.isSessionFinished = false; // Reset session status

            // 1. Check if server has generated file
        try {
            if (this.currentPlaySessionId !== playSessionId) return;
            this.emitStateChange('connecting'); // Indicate we are doing something
            const checkResponse = await fetch('/api/doubao/podcast/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, articleId, promptText: options?.promptText })
            });
            
            if (this.currentPlaySessionId !== playSessionId) return;

            if (checkResponse.ok) {
                const checkData = await checkResponse.json();
                if (checkData.status === 'completed' && checkData.audioUrl) {
                    console.log('[PodcastPlayer] Found existing audio file:', checkData.audioUrl);
                    await this.playAudioFile(checkData.audioUrl, playSessionId);
                    return;
                }
            }
        } catch (e) {
            console.warn('[PodcastPlayer] Failed to check status, falling back to stream:', e);
        }

        if (this.currentPlaySessionId !== playSessionId) return;

        // 2. Fallback to WebSocket Streaming (and existing cache logic)
        const cached = this.pcmCache.get(cacheKey);

        if (cached && cached.complete && cached.chunks.length > 0) {
            console.log('[PodcastPlayer] Playing from cache:', cacheKey);
            this.playFromCache(cached.chunks);
        } else {
            console.log('[PodcastPlayer] No cache found, requesting API:', cacheKey);
            this.currentCacheKey = cacheKey;
            this.currentSessionChunks = [];
            await this.connectAndPlay(text, articleId, options, playSessionId);
        }
    }

    private async playAudioFile(url: string, playSessionId: string) {
        if (!this.audioContext) return;
        if (this.currentPlaySessionId !== playSessionId) return;
        
        this.emitStateChange('buffering');
        
        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            
            if (this.currentPlaySessionId !== playSessionId) return;

            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            
            this.totalDuration = audioBuffer.duration;
            
            // Treat the whole file as one chunk for simplicity in current architecture
            // Or better, just play it.
            // But to maintain "queue" logic and visualizations if any, we can push to queue.
            // However, decodeAudioData gives the full buffer.
            
            this.audioQueue.push(audioBuffer);
            this.processQueue();
            
            // We need to simulate the "session finished" state
            this.emitStateChange('playing');
        } catch (e) {
            console.error('[PodcastPlayer] File playback failed:', e);
            this.onError('File playback failed');
            this.emitStateChange('error');
        }
    }

    private async playFromCache(chunks: Float32Array[]) {
        if (!this.audioContext) return;
        
        // Emit buffering state briefly so UI can react
        this.emitStateChange('buffering');
        
        try {
            for (const chunk of chunks) {
                const audioBuffer = this.audioContext.createBuffer(1, chunk.length, 24000);
                audioBuffer.getChannelData(0).set(chunk);
                this.audioQueue.push(audioBuffer);
            }
            
            // Start playing
            this.processQueue();
        } catch (e: any) {
            console.error('Error playing from cache:', e);
            this.onError('Cache playback failed');
            this.emitStateChange('error');
        }
    }

    private async connectAndPlay(text: string, articleId: string, options?: PodcastPlayOptions, playSessionId?: string) {
        if (playSessionId && this.currentPlaySessionId !== playSessionId) return;

        this.emitStateChange('connecting');
        this.clearTimeouts();

        // Set Connection Timeout
        this.connectionTimeoutId = setTimeout(() => {
            if (playSessionId && this.currentPlaySessionId !== playSessionId) return;
            if (this.ws?.readyState !== WebSocket.OPEN) {
                this.handleError('Connection Timeout', text, articleId, playSessionId);
            }
        }, this.CONNECTION_TIMEOUT_MS);

        try {
            const response = await fetch('/api/doubao/podcast/token');
            if (playSessionId && this.currentPlaySessionId !== playSessionId) return;

            if (!response.ok) throw new Error('Failed to get podcast token');
            const tokenData = await response.json() as any;
            const { appId, accessToken, secretKey, resourceId, voiceId: defaultVoiceId, wsUrl } = tokenData;

            const selectedVoiceId = options?.voiceId || defaultVoiceId;

            await fetch('/api/doubao/podcast/proxy');
            if (playSessionId && this.currentPlaySessionId !== playSessionId) return;

            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const hostname = window.location.hostname;
            // Connect to Proxy Server on port 8081 (default for dev)
            // In production, this should likely be behind Nginx/Next.js rewrite
            const proxyUrl = `${protocol}//${hostname}:8081/ws`;
            
            console.log('Connecting to Proxy:', proxyUrl);
            
            this.ws = new WebSocket(proxyUrl);
            this.ws.binaryType = 'arraybuffer';

            this.ws.onopen = () => {
                if (playSessionId && this.currentPlaySessionId !== playSessionId) {
                    this.ws?.close();
                    return;
                }
                this.retryCount = 0; 
                this.initAudioContext();
                // 4. Send Connect Command to Proxy
                this.ws?.send(JSON.stringify({
                    type: 'connect_podcast',
                    data: { appId, accessToken, secretKey, resourceId, url: wsUrl }
                }));
            };

            this.ws.onmessage = (event) => {
                if (playSessionId && this.currentPlaySessionId !== playSessionId) return;

                const data = event.data;
                if (typeof data === 'string') {
                    console.log('[PodcastPlayer] Received text message:', data);
                    // Control Messages from Proxy
                    let msg: any = null;
                    try {
                        msg = JSON.parse(data);
                    } catch (e) {
                         console.error('JSON Parse Error:', e, data);
                         return;
                    }

                    try {
                        if (msg.type === 'podcast_connected') {
                            this.clearTimeouts(); // Clear connection timeout
                            this.initAudioContext();
                            this.emitStateChange('buffering');
                            
                            // Set Buffering Timeout
                            this.bufferingTimeoutId = setTimeout(() => {
                                if (playSessionId && this.currentPlaySessionId !== playSessionId) return;
                                // Don't timeout if we are paused
                                if (!this.isPlaying && this._currentState !== 'paused') {
                                     this.handleError('Buffering Timeout', text, articleId, playSessionId);
                                }
                            }, this.BUFFERING_TIMEOUT_MS);
                            this.sendRequest(text, resourceId, selectedVoiceId, options);
                        } else if (msg.type === 'podcast_error' || msg.type === 'error') {
                            this.handleError(msg.error || msg.data?.message || 'Proxy Error', text, articleId, playSessionId);
                        } else if (msg.type === 'podcast_disconnected') {
                             console.log('Podcast Disconnected');
                             if (this.isPlaying) {
                                 // Maybe finished? Or error?
                                 // If we haven't finished playing queue, we just let it play out.
                                 // But we should stop expecting more data.
                             }
                        }
                    } catch (e: any) {
                        console.error('Logic Error in onmessage:', e);
                        // Do not confuse logic error with parse error
                    }
                } else {
                    // Binary Data from Upstream
                    this.handleMessage(data as ArrayBuffer);
                }
            };

            this.ws.onerror = (e) => {
                if (playSessionId && this.currentPlaySessionId !== playSessionId) return;
                console.error('WS Error', e);
                this.handleError('Proxy Connection Failed', text, articleId, playSessionId);
            };

            this.ws.onclose = (event) => {
                console.log('WS Closed:', event.code, event.reason);
                if (this.isPlaying) {
                    this.emitStateChange('finished');
                }
            };

        } catch (e: any) {
            this.handleError(e.message, text, articleId, playSessionId);
        }
    }

    private handleError(msg: string, text: string, articleId: string, playSessionId?: string) {
        if (playSessionId && this.currentPlaySessionId !== playSessionId) return;

        if (this.retryCount < this.maxRetries) {
            this.retryCount++;
            const delay = 1000 * Math.pow(2, this.retryCount - 1);
            console.log(`Retrying podcast connection (${this.retryCount}/${this.maxRetries}) in ${delay}ms...`);
            setTimeout(() => {
                if (playSessionId && this.currentPlaySessionId !== playSessionId) return;
                this.connectAndPlay(text, articleId, undefined, playSessionId);
            }, delay);
        } else {
            this.onError(msg);
            this.emitStateChange('error');
        }
    }

    private generateId(size: number = 21): string {
        if (typeof window !== 'undefined' && (window as any).nanoid) {
             return (window as any).nanoid(size);
        }
        // Fallback random ID if nanoid not available
        return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    }

    private sendRequest(text: string, resourceId: string, voiceId: string = 'zh_female_vv_uranus_bigtts', options?: PodcastPlayOptions) {
        if (!this.ws) return;

        const effectiveVoiceId = voiceId || 'zh_female_vv_uranus_bigtts';

        const rawSpeed = options?.speedRatio ?? 1.0;
        const rawPitch = options?.pitchRatio ?? 1.0;
        const clampedSpeed = Math.min(Math.max(rawSpeed, 0.5), 2.0);
        const clampedPitch = Math.min(Math.max(rawPitch, 0.5), 2.0);
        const mode: PodcastGenerationMode = options?.mode || 'summary';
        
        // Use articleId as input_id so Proxy can identify it for saving
        // Append random suffix to avoid session conflicts if multiple users/tabs
        // But we want Proxy to extract articleId. 
        // Let's pass articleId in a custom field if possible, or encoded in input_id.
        // Protocol: "articleId:TEXTHASH" or just "articleId".
        // Let's just use the currentArticleId.
        const inputId = this.currentArticleId || this.generateId();
        
        if (mode === 'prompt') {
            const effectivePrompt = (options?.promptText && options.promptText.trim().length > 0) ? options.promptText : text;
            const payload = {
                input_id: inputId,
                prompt_text: effectivePrompt,
                action: 4,
                use_head_music: true,
                use_tail_music: false,
                extra_info: { article_id: this.currentArticleId } // Custom field for Proxy
            };
            this.ws.send(JSON.stringify({
                type: 'podcast_synthesis',
                data: payload
            }));
            return;
        }
        if (mode === 'dialog') {
            const rawDialog = (options?.dialogText && options.dialogText.trim().length > 0) ? options.dialogText : text;
            const lines = rawDialog.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
            const speakers = [effectiveVoiceId, 'zh_male_qn_sirius_bigtts'];
            const nlpTexts = lines.map((line, index) => ({
                text: line,
                speaker: speakers[index % speakers.length]
            }));
            const payload = {
                input_id: inputId,
                nlp_texts: nlpTexts,
                action: 3,
                use_head_music: true,
                use_tail_music: false,
                extra_info: { article_id: this.currentArticleId }
            };
            this.ws.send(JSON.stringify({
                type: 'podcast_synthesis',
                data: payload
            }));
            return;
        }
        const payload = {
            input_id: inputId,
            input_text: text,
            action: 0,
            use_head_music: true,
            use_tail_music: false,
            extra_info: { article_id: this.currentArticleId }
        };
        this.ws.send(JSON.stringify({
            type: 'podcast_synthesis',
            data: payload
        }));
    }

    private async handleMessage(data: ArrayBuffer) {
        if (data.byteLength < 4) {
            console.warn('[PodcastPlayer] Received too short message:', data.byteLength);
            return;
        }

        const bytes = new Uint8Array(data);
        const view = new DataView(data);

        const versionAndHeaderSize = bytes[0];
        const typeAndFlag = bytes[1];
        const serializationCompression = bytes[2];

        const msgType = (typeAndFlag >> 4) & 0x0F;
        const flag = typeAndFlag & 0x0F;
        const serialization = (serializationCompression >> 4) & 0x0F;
        const compression = serializationCompression & 0x0F;

        // Debug Log
        console.log(`[PodcastPlayer] Binary Msg: Type=${msgType}, Flag=${flag}, Ser=${serialization}, Size=${data.byteLength}`);

        const headerSizeNibble = versionAndHeaderSize & 0x0F;
        const headerSizeInt = 4 * headerSizeNibble;
        
        let offset = headerSizeInt; // Start after header (usually 4)

        let sequence: number | undefined;
        let event: number | undefined;
        let payload: Uint8Array | null = null;

        if (flag === FLAG_POSITIVE_SEQ || flag === FLAG_NEGATIVE_SEQ) {
            if (offset + 4 <= data.byteLength) {
                sequence = view.getInt32(offset, false);
                offset += 4;
            }
        }

        if (flag === FLAG_WITH_EVENT) {
            if (offset + 4 <= data.byteLength) {
                event = view.getInt32(offset, false);
                offset += 4;
            }
        }

        if (flag === FLAG_WITH_EVENT) {
            const skipSessionIdEvents = [
                EVENT_START_CONNECTION, 
                EVENT_FINISH_CONNECTION, 
                EVENT_CONNECTION_STARTED, 
                EVENT_CONNECTION_FAILED, 
                EVENT_CONNECTION_FINISHED
            ];
            
            // 1. Read SessionId (if not skipped and not Error type)
            if (msgType !== MSG_TYPE_ERROR_RESPONSE && !skipSessionIdEvents.includes(event || 0)) {
                if (offset + 4 <= data.byteLength) {
                    const sidLen = view.getInt32(offset, false);
                    offset += 4;
                    if (sidLen > 0 && offset + sidLen <= data.byteLength) {
                        offset += sidLen;
                    }
                }
            }

            // 2. Read ConnectId (ONLY for specific connection events)
            const includeConnectIdEvents = [
                EVENT_CONNECTION_STARTED,
                EVENT_CONNECTION_FAILED,
                EVENT_CONNECTION_FINISHED
            ];
            
            if (includeConnectIdEvents.includes(event || 0)) {
                if (offset + 4 <= data.byteLength) {
                    const cidLen = view.getInt32(offset, false);
                    offset += 4;
                    if (cidLen > 0 && offset + cidLen <= data.byteLength) {
                        offset += cidLen;
                    }
                }
            }
        }

        if (msgType === MSG_TYPE_ERROR_RESPONSE) {
            if (offset + 4 <= data.byteLength) {
                const errCode = view.getInt32(offset, false);
                offset += 4;
                console.warn('[PodcastPlayer] Error Code:', errCode);
            }
        }
        
        // Now we should be at payload
        if (offset + 4 <= data.byteLength) {
            const len = view.getInt32(offset, false);
            offset += 4;
            if (len > 0 && offset + len <= data.byteLength) {
                payload = new Uint8Array(data, offset, len);

                // Decompress if needed
                if (compression === 1) { // Gzip
                    try {
                        const ds = new DecompressionStream('gzip');
                        const writer = ds.writable.getWriter();
                        writer.write(payload);
                        writer.close();
                        const output = await new Response(ds.readable).arrayBuffer();
                        payload = new Uint8Array(output);
                    } catch (e) {
                        console.error('Decompression failed', e);
                    }
                }
            }
        }

        if (payload && serialization === SERIALIZATION_JSON) {
             try {
                const jsonStr = new TextDecoder().decode(payload);
                const json = JSON.parse(jsonStr);
                console.log('[PodcastPlayer] JSON:', json);
             } catch (e) { console.error('JSON parse err', e); }
        }

        if (msgType === MSG_TYPE_AUDIO_ONLY_RESPONSE && serialization === SERIALIZATION_RAW && payload) {
            console.log(`[PodcastPlayer] Queuing Audio: ${payload.byteLength} bytes`);
            // Copy buffer to avoid reference issues
            const audioData = payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
            await this.queueAudio(audioData);
        } else if (msgType === MSG_TYPE_FULL_SERVER_RESPONSE && serialization === SERIALIZATION_RAW && payload) {
             // Fallback: Sometimes audio comes in full response?
             console.log(`[PodcastPlayer] Queuing Audio (FullResponse): ${payload.byteLength} bytes`);
             const audioData = payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
             await this.queueAudio(audioData);
        }

        if (event === EVENT_SESSION_FINISHED) {
            console.log('[PodcastPlayer] Session finished');
            this.isSessionFinished = true;
            if (this.currentCacheKey && this.currentSessionChunks.length > 0) {
                 this.addToCache(this.currentCacheKey, {
                     chunks: [...this.currentSessionChunks],
                     complete: true
                 });
            }
            // Trigger processQueue to potentially flush pending PCM and finish state
            this.processQueue();
        }
    }

    private async queueAudio(data: ArrayBuffer) {
        if (!this.audioContext) return;
        
        // Debug: Log received audio size
        // console.log(`[PodcastPlayer] queueAudio: ${data.byteLength} bytes`);

        try {
            // Treat as PCM (16-bit LE, 24kHz)
            const sampleCount = Math.floor(data.byteLength / 2);
            const float32Data = new Float32Array(sampleCount);
            const view = new DataView(data);
            for (let i = 0; i < sampleCount; i++) {
                float32Data[i] = view.getInt16(i * 2, true) / 32768.0;
            }
            
            if (this.currentCacheKey) {
                this.currentSessionChunks.push(float32Data);
            }
            
            // Merge PCM chunks
            this.pendingPCMChunks.push(float32Data);
            this.pendingSamples += float32Data.length;
            
            // Push if we have enough samples OR if session is finished (flush)
            if (this.pendingSamples >= this.MIN_MERGE_SAMPLES || (this.isSessionFinished && this.pendingSamples > 0)) {
                this.flushPendingPCM();
            }
            
            this.processQueue();
        } catch (e: any) {
            console.error('PCM Processing Error', e);
            this.onError('Audio decode failed');
            this.emitStateChange('error');
        }
    }

    private flushPendingPCM() {
        if (this.pendingSamples === 0 || !this.audioContext) return;

        const merged = new Float32Array(this.pendingSamples);
        let offset = 0;
        for (const ch of this.pendingPCMChunks) {
            merged.set(ch, offset);
            offset += ch.length;
        }
        this.pendingPCMChunks = [];
        this.pendingSamples = 0;
        
        const pcmBuffer = this.audioContext.createBuffer(1, merged.length, this.SAMPLE_RATE);
        pcmBuffer.getChannelData(0).set(merged);
        this.audioQueue.push(pcmBuffer);
    }

    private async processQueue() {
        if (this.isProcessing || !this.audioContext) return;
        
        // If queue is empty but we have pending samples and session is finished, flush them now
        if (this.audioQueue.length === 0 && this.pendingSamples > 0 && this.isSessionFinished) {
            this.flushPendingPCM();
        }

        if (this.audioQueue.length === 0) {
            // Queue empty. 
            // If session is finished and no pending samples -> Real Finish
            // If session NOT finished -> Buffering
            if (this.isPlaying) {
                 if (this.isSessionFinished && this.pendingSamples === 0) {
                     // Wait for last chunk to finish playing
                     // This is handled in onended
                 } else {
                     // We ran out of data but session isn't done -> Buffering
                     if (this._currentState !== 'buffering') {
                        console.log('[PodcastPlayer] Queue empty, buffering...');
                        this.emitStateChange('buffering');
                     }
                 }
            }
            return;
        }
        
        // If paused, do not process queue or resume
        if (this._currentState === 'paused') {
            return;
        }

        if (this.audioContext.state === 'suspended') {
            try {
                await this.audioContext.resume();
            } catch (e) {
                console.error('Auto-resume failed:', e);
            }
        }

        // Prebuffer gating
        // Only apply if we haven't started playing yet AND session is not finished (if session finished, play whatever we have)
        if (this.playbackStartTime === 0 && !this.isSessionFinished) {
            const bufferedDuration = this.audioQueue.reduce((sum, b) => sum + b.duration, 0);
            if (bufferedDuration < this.PREBUFFER_SECONDS) {
                if (this._currentState !== 'buffering') {
                     this.emitStateChange('buffering');
                }
                return;
            }
        }

        this.isProcessing = true;
        const buffer = this.audioQueue.shift();
        
        if (buffer) {
            const source = this.audioContext.createBufferSource();
            source.buffer = buffer;
            source.connect(this.audioContext.destination);
            
            // Schedule
            const currentTime = this.audioContext.currentTime;
            // Add a small safety offset (0.05s) to nextStartTime if it fell behind currentTime
            // This prevents "glitch" where audio tries to catch up by skipping
            let startTime = this.nextStartTime;
            if (startTime < currentTime) {
                startTime = currentTime + 0.05; 
            }
            
            source.start(startTime);
            this.nextStartTime = startTime + buffer.duration;
            
            if (this.playbackStartTime === 0) {
                 this.playbackStartTime = startTime;
                 this.startProgressTracking();
            }
            
            source.onended = () => {
                // Check if queue empty
                // We use a small tolerance
                const isQueueEmpty = this.audioQueue.length === 0 && this.pendingSamples === 0;
                
                if (isQueueEmpty) {
                    if (this.isSessionFinished) {
                        this.emitStateChange('finished');
                    } else {
                        // Ran out of data, waiting for more
                        this.emitStateChange('buffering');
                    }
                }
            };

            this.isPlaying = true;
            this.clearTimeouts(); // Clear buffering timeout
            
            // Only emit playing if we were buffering or connecting
            if (this._currentState !== 'playing') {
                this.emitStateChange('playing');
            }
        }
        
        this.isProcessing = false;
        // Trigger next immediately if we have more
        if (this.audioQueue.length > 0) {
            this.processQueue();
        }
    }

    private clearTimeouts() {
        if (this.connectionTimeoutId) {
            clearTimeout(this.connectionTimeoutId);
            this.connectionTimeoutId = null;
        }
        if (this.bufferingTimeoutId) {
            clearTimeout(this.bufferingTimeoutId);
            this.bufferingTimeoutId = null;
        }
    }

    stop() {
        this.stopProgressTracking();
        this.playbackStartTime = 0;
        this.totalDuration = 0;
        this.clearTimeouts();
        
        // Stop all active sources immediately
        this.stopAllSources();

        if (this.ws) {
            try {
                this.ws.close();
            } catch {}
            this.ws = null;
        }
        
        // DO NOT close AudioContext, reuse it to avoid race conditions and latency
        // if (this.audioContext) {
        //    this.audioContext.close(); 
        //    this.audioContext = null;
        // }
        
        this.isPlaying = false;
        this.nextStartTime = 0;
        this.audioQueue = [];
        this.pendingPCMChunks = [];
        this.pendingSamples = 0;
        this.currentArticleId = null;
        this.isSessionFinished = false;
        this.emitStateChange('idle');
    }
}

export const podcastPlayer = new DoubaoPodcastPlayer();
