
import pako from 'pako';

const MSG_TYPE_FULL_SERVER_RESPONSE = 0b1001;
const MSG_TYPE_AUDIO_ONLY_RESPONSE = 0b1011;
const MSG_TYPE_ERROR_RESPONSE = 0b1111;

const SERIALIZATION_RAW = 0b0000;
const SERIALIZATION_JSON = 0b0001;

const FLAG_NO_SEQ = 0b0000;
const FLAG_POSITIVE_SEQ = 0b0001;
const FLAG_NEGATIVE_SEQ = 0b0011;
const FLAG_WITH_EVENT = 0b0100;

const EVENT_TTS_SENTENCE_END = 351;
const EVENT_SESSION_FINISHED = 152;

export class DoubaoTTSPlayer {
    private ws: WebSocket | null = null;
    private audioContext: AudioContext | null = null;
    private nextStartTime: number = 0;
    private isPlaying: boolean = false;
    private audioQueue: AudioBuffer[] = [];
    private retryCount: number = 0;
    private maxRetries: number = 3;
    
    private connectionTimeoutId: any = null;
    private readonly CONNECTION_TIMEOUT_MS = 10000;

    private listeners: ((state: string) => void)[] = [];
    private _currentState: string = 'idle';

    // Callbacks
    onError: (error: string) => void = () => {};
    
    constructor() {
        // Initialize AudioContext lazily
    }

    subscribe(callback: (state: string) => void) {
        this.listeners.push(callback);
        return () => {
            this.listeners = this.listeners.filter(cb => cb !== callback);
        };
    }

    private emitStateChange(state: 'idle' | 'connecting' | 'playing' | 'finished' | 'error' | 'paused') {
        this.listeners.forEach(cb => cb(state));
        this._currentState = state;
    }

    public initAudioContext() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }

    public stop(emitIdle = true) {
        this.isPlaying = false;
        if (this.audioContext) {
            this.audioContext.suspend();
        }
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.audioQueue = [];
        this.clearTimeouts();
        if (emitIdle) {
            this.emitStateChange('idle');
        }
    }

    public pause() {
        if (this.audioContext) {
            this.audioContext.suspend();
        }
        this.isPlaying = false;
        this.emitStateChange('paused');
    }

    public resume() {
        if (this.audioContext) {
            this.audioContext.resume();
        }
        this.isPlaying = true;
        this.processQueue();
        this.emitStateChange('playing');
    }

    private clearTimeouts() {
        if (this.connectionTimeoutId) clearTimeout(this.connectionTimeoutId);
    }

    private async processQueue() {
        if (!this.isPlaying || this.audioQueue.length === 0 || !this.audioContext) return;

        const buffer = this.audioQueue.shift();
        if (!buffer) return;

        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(this.audioContext.destination);
        
        const currentTime = this.audioContext.currentTime;
        // Schedule next chunk
        const startTime = Math.max(currentTime, this.nextStartTime);
        source.start(startTime);
        
        this.nextStartTime = startTime + buffer.duration;

        source.onended = () => {
            if (this.audioQueue.length === 0 && !this.ws) { // WS closed and queue empty
                 this.emitStateChange('finished');
            }
        };
        
        // Process next immediately
        this.processQueue();
    }

    public async play(text: string, voiceId: string = 'zh_female_wanwanxiaohe_moon_bigtts', speed: number = 1.0) {
        const cleanedText = this.cleanText(text);
        console.log('[DoubaoTTSPlayer] Text cleaning:', { original: text, cleaned: cleanedText });

        this.stop(false); // Stop previous without emitting idle to prevent UI flicker/reset
        this.initAudioContext();
        this.isPlaying = true;
        this.nextStartTime = this.audioContext?.currentTime || 0;
        
        this.connectAndPlay(cleanedText, voiceId, speed);
    }

    private cleanText(text: string): string {
        if (!text) return "";
        return text
            .replace(/\*/g, '')        // Remove all asterisks (bold/italic/list)
            .replace(/^#+\s+/gm, '')   // Remove headers
            .replace(/`/g, '')         // Remove code markers
            .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // Remove links, keep text
            .replace(/!\[[^\]]*\]\([^\)]+\)/g, '');   // Remove images
    }

    private async connectAndPlay(text: string, voiceId: string, speed: number) {
        this.emitStateChange('connecting');
        this.clearTimeouts();

        this.connectionTimeoutId = setTimeout(() => {
            if (this.ws?.readyState !== WebSocket.OPEN) {
                this.handleError('Connection Timeout');
            }
        }, this.CONNECTION_TIMEOUT_MS);

        try {
            // Get credentials (reuse podcast token endpoint as it provides appid/token)
            const response = await fetch('/api/doubao/podcast/token');
            if (!response.ok) throw new Error('Failed to get token');
            const tokenData = await response.json() as any;
            const { appId, accessToken, secretKey } = tokenData;

            // Ensure proxy is running
            await fetch('/api/doubao/podcast/proxy');

            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const host = window.location.host;
            const proxyUrl = `${protocol}//${host}/ws`;
            
            this.ws = new WebSocket(proxyUrl);
            this.ws.binaryType = 'arraybuffer';

            this.ws.onopen = () => {
                console.log('[DoubaoTTSPlayer] WebSocket Connected');
                this.retryCount = 0; 
                // Connect to TTS
                // Use resource ID from demo logic: "volc.service_type.10029" (for standard TTS) or map from voice
                // The demo uses "volc.service_type.10029" for non-S_ voices.
                const resourceId = voiceId.startsWith('S_') ? 'volc.megatts.default' : 'volc.service_type.10029';

                console.log(`[DoubaoTTSPlayer] Sending connect_tts with resourceId: ${resourceId}`);
                this.ws?.send(JSON.stringify({
                    type: 'connect_tts',
                    data: { appId, accessToken, secretKey, resourceId }
                }));
            };

            this.ws.onmessage = (event) => {
                const data = event.data;
                if (typeof data === 'string') {
                    // Control Messages from Proxy
                    console.log('[DoubaoTTSPlayer] Received control message:', data);
                    try {
                        const msg = JSON.parse(data);
                        if (msg.type === 'connected') { // Proxy connected to us
                             // We can send synthesis request immediately after sending connect_tts? 
                             // Or wait a bit? The proxy establishes upstream connection upon 'connect_tts'.
                             // Let's send synthesis request.
                             // But better to wait for a signal? The proxy sends {type: 'connected'} when WS to client is open.
                             // It doesn't send "Upstream connected".
                             // However, we can send synthesis and proxy will buffer or forward.
                        } else if (msg.type === 'podcast_connected') {
                            console.log('[DoubaoTTSPlayer] Upstream TTS Connected. Sending synthesis request...');
                            this.sendTTSRequest(text, voiceId, speed);
                        } else if (msg.type === 'error' || msg.type === 'podcast_error') {
                            console.error('[DoubaoTTSPlayer] Proxy Error:', msg);
                            this.handleError(msg.data?.message || 'Proxy Error');
                        }
                        
                        // Wait, we need to send the request.
                        // Since proxy connects to upstream inside 'connect_tts', we should send request after that.
                        // We can send it immediately.
                        // this.sendTTSRequest(text, voiceId);

                    } catch (e) {
                         console.error('JSON Parse Error:', e);
                    }
                } else {
                    // Binary Data from Upstream
                    console.log(`[DoubaoTTSPlayer] Received binary data: ${data.byteLength} bytes`);
                    this.handleMessage(data as ArrayBuffer);
                }
            };

            this.ws.onerror = (e) => {
                console.error('WS Error', e);
                this.handleError('Proxy Connection Failed');
            };

            this.ws.onclose = (event) => {
                if (this.isPlaying) {
                   // If closed but we still have audio, let it play.
                   // But if we haven't finished, it's a finish event.
                }
            };

        } catch (e: any) {
            this.handleError(e.message);
        }
    }

    private sendTTSRequest(text: string, voiceId: string, speed: number) {
        if (!this.ws) return;

        // Construct payload as per UnidirectionalStream.java
        const request = {
            user: { uid: this.generateId() },
            req_params: {
                speaker: voiceId,
                audio_params: {
                    format: "pcm",
                    sample_rate: 24000,
                    enable_timestamp: true,
                    speed_ratio: speed
                },
                text: text
            }
        };

        this.ws.send(JSON.stringify({
            type: 'tts_synthesis',
            data: request
        }));
        
        this.emitStateChange('playing'); // Or buffering
    }

    private handleError(msg: string) {
        console.error(msg);
        this.onError(msg);
        this.emitStateChange('error');
        this.stop();
    }

    private generateId(size: number = 21): string {
         return Math.random().toString(36).substring(2, 15);
    }

    private async handleMessage(data: ArrayBuffer) {
        if (data.byteLength < 4) return;
        
        const view = new DataView(data);
        const bytes = new Uint8Array(data);

        // Byte 0: Version & Header Size
        const versionAndHeaderSize = bytes[0];
        const headerSize = versionAndHeaderSize & 0x0F;
        const headerSizeBytes = 4 * headerSize;

        // Byte 1: Type & Flag
        const typeAndFlag = bytes[1];
        const msgType = (typeAndFlag >> 4) & 0x0F;
        const flags = typeAndFlag & 0x0F;

        // Byte 2: Serialization & Compression
        const serialAndComp = bytes[2];
        const compression = serialAndComp & 0x0F;

        let offset = headerSizeBytes;

        // Sequence
        if (flags === 0b0001 || flags === 0b0011) { // POSITIVE or NEGATIVE SEQ
            if (offset + 4 > data.byteLength) return;
            offset += 4; // Skip sequence
        }

        // Event
        if (flags === 0b0100) { // WITH_EVENT
            if (offset + 4 > data.byteLength) return;
            const eventId = view.getInt32(offset, false); // Big Endian
            offset += 4;
            
            // Event logic based on Message.java
            const isConnectionEvent = [1, 2, 50, 51, 52].includes(eventId);
            const isError = msgType === 0b1111;

            if (!isError && !isConnectionEvent) {
                // Read SessionID
                if (offset + 4 <= data.byteLength) {
                    const sessionIdLength = view.getInt32(offset, false);
                    offset += 4;
                    if (sessionIdLength > 0) offset += sessionIdLength;
                }
            }
            
            if ([50, 51, 52].includes(eventId)) {
                 // Read ConnectID
                 if (offset + 4 <= data.byteLength) {
                    const connectIdLength = view.getInt32(offset, false);
                    offset += 4;
                    if (connectIdLength > 0) offset += connectIdLength;
                 }
            }
        }
        
        // Error Code
        if (msgType === 0b1111) { // ERROR
             if (offset + 4 <= data.byteLength) offset += 4;
        }
        
        // Payload Length
        if (offset + 4 <= data.byteLength) {
             const payloadLength = view.getInt32(offset, false);
             offset += 4;
             
             if (payloadLength > 0 && offset + payloadLength <= data.byteLength) {
                 const payload = bytes.slice(offset, offset + payloadLength);
                 
                 if (compression === 1) { // Gzip
                     try {
                         const decompressed = pako.inflate(payload);
                         this.processPayload(decompressed, msgType);
                     } catch (e) {
                         console.error('[DoubaoTTSPlayer] Gzip inflate failed', e);
                     }
                 } else {
                     this.processPayload(payload, msgType);
                 }
             }
        }
    }

    private processPayload(payload: Uint8Array, msgType: number) {
        // MsgType.AUDIO_ONLY_SERVER = 0b1011 = 11
        if (msgType === MSG_TYPE_AUDIO_ONLY_RESPONSE) {
             // Audio payload
             if (payload.length > 0) {
                  // Convert to AudioBuffer
                  // 24000Hz, 1 channel, 16-bit PCM (Little Endian)
                  
                  // Create DataView from the payload
                  const dataView = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
                  const sampleCount = payload.byteLength / 2;
                  const float32Data = new Float32Array(sampleCount);
                  
                  for (let i = 0; i < sampleCount; i++) {
                      // Standard PCM is Little Endian
                      const int16 = dataView.getInt16(i * 2, true); 
                      float32Data[i] = int16 / 32768.0;
                  }
                  
                  const audioBuffer = this.audioContext!.createBuffer(1, float32Data.length, 24000);
                  audioBuffer.getChannelData(0).set(float32Data);
                  
                  this.audioQueue.push(audioBuffer);
                  
                  if (!this.isPlaying) {
                      // If we were waiting/buffering, we could start?
                      // But handleMessage is async.
                  }
                  
                  // Trigger processing
                  this.processQueue();
             }
        } else if (msgType === MSG_TYPE_FULL_SERVER_RESPONSE) {
            // JSON response
            try {
                const jsonStr = new TextDecoder().decode(payload);
                const response = JSON.parse(jsonStr);
                console.log('[DoubaoTTSPlayer] Received JSON:', response);
                
                if (response.sequence && response.sequence < 0) {
                     // End of stream?
                }
            } catch (e) {
                console.error('Failed to parse JSON payload', e);
            }
        }
    }
}
