// WebSocket Proxy Service - Fixed
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import { EventEmitter } from 'events';
import { VolcanoEngineClient, VolcanoEngineEvent } from './volcanoEngineClient';
import { getApiKeyFromRequest, verifyApiKey } from './apiKeyAuth';
import { rateLimitByResource } from './rateLimiter';
import * as VolcanoEngine from './volcanoEngine';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { ProtocolMessage, MsgType, MsgTypeFlagBits, EventType } from './volcengine/protocol';
import { prisma } from '../app/lib/prisma';

export interface WebSocketProxyOptions {
  port?: number;
  httpServer?: http.Server;
  path?: string;
  debug?: boolean;
}


export interface ClientConnection {
  id: string;
  socket: any;
  volcanoClient?: VolcanoEngineClient;
  podcastWs?: WebSocket; // Podcast connection
  connectedAt: number;
  metadata: Record<string, any>;
  
  // File saving state
  fileStream?: fs.WriteStream;
  articleId?: string;
  textHash?: string;
  tempFilePath?: string;
  finalFilePath?: string;
  audioReceived?: boolean;
}


// Use imported Enums instead of local definitions
// Removed local PodcastMsgType, PodcastMsgTypeFlagBits, PodcastEventType

function buildPodcastMessage(params: {
  type: MsgType;
  flag: MsgTypeFlagBits;
  event?: EventType;
  sessionId?: string;
  connectId?: string;
  sequence?: number;
  errorCode?: number;
  payload?: Buffer | string;
  serialization?: number;
  compression?: number;
}): Buffer {
  const version = 0x1;
  const headerSize = 0x1;
  const serialization = params.serialization ?? 0x1;
  const compression = params.compression ?? 0x0;

  const header = Buffer.alloc(4);
  header[0] = ((version & 0x0f) << 4) | (headerSize & 0x0f);
  header[1] = ((params.type & 0x0f) << 4) | (params.flag & 0x0f);
  header[2] = ((serialization & 0x0f) << 4) | (compression & 0x0f);
  header[3] = 0x00;

  const parts: Buffer[] = [header];

  // 1. Event (if present in flag)
  if (params.flag === MsgTypeFlagBits.WITH_EVENT) {
    if (typeof params.event !== 'number') {
        throw new Error('Event type required when flag has WITH_EVENT');
    }
    const buf = Buffer.alloc(4);
    buf.writeInt32BE(params.event, 0);
    parts.push(buf);
  }

  // 2. SessionId
  if (params.sessionId) {
    const buf = Buffer.from(params.sessionId, 'utf8');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeInt32BE(buf.length, 0);
    parts.push(lenBuf, buf);
  }

  // 3. ConnectId
  if (params.connectId) {
    const buf = Buffer.from(params.connectId, 'utf8');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeInt32BE(buf.length, 0);
    parts.push(lenBuf, buf);
  }

  // 4. Sequence (if present in flag)
  if (
    params.flag === MsgTypeFlagBits.POSITIVE_SEQ || 
    params.flag === MsgTypeFlagBits.NEGATIVE_SEQ
  ) {
    const buf = Buffer.alloc(4);
    buf.writeInt32BE(params.sequence || 0, 0);
    parts.push(buf);
  }

  // 5. ErrorCode
  if (params.errorCode !== undefined && params.errorCode !== 0) {
    const buf = Buffer.alloc(4);
    buf.writeInt32BE(params.errorCode, 0);
    parts.push(buf);
  }

  // 6. Payload
  if (params.payload !== undefined) {
    const payloadBuf = Buffer.isBuffer(params.payload)
      ? params.payload
      : Buffer.from(params.payload, 'utf8');
    
    if (payloadBuf.length > 0) {
        const lenBuf = Buffer.alloc(4);
        lenBuf.writeInt32BE(payloadBuf.length, 0);
        parts.push(lenBuf, payloadBuf);
    }
  }

  return Buffer.concat(parts);
}


export class WebSocketProxy extends EventEmitter {
  private wss: WebSocketServer | null = null;
  private clients = new Map<string, ClientConnection>();
  private options: WebSocketProxyOptions;
  private httpServer?: http.Server;
  private serverStarted = false;

  constructor(options: WebSocketProxyOptions = {}) {
    super();

    this.options = {
      port: 8081,
      path: '/ws',
      debug: false,
      ...options
    };

    // 设置最大监听器数
    this.setMaxListeners(100);
  }

  // 启动代理服务器
  start(): void {
    if (this.serverStarted) {
      this.log('代理服务器已经启动');
      return;
    }

    try {
      // 如果提供了HTTP服务器，使用它；否则创建一个新的
      if (this.options.httpServer) {
        this.httpServer = this.options.httpServer;
      } else {
        this.httpServer = http.createServer((req, res) => {
          res.writeHead(404).end();
        });
        this.httpServer.listen(this.options.port);
        this.log(`HTTP服务器正在端口${this.options.port}上监听`);
      }

      // 创建WebSocket服务器
      this.wss = new WebSocketServer({
        server: this.httpServer,
        path: this.options.path,
        verifyClient: this.verifyClient.bind(this)
      });

      // 设置事件处理器
      this.setupEventHandlers();

      this.serverStarted = true;
      this.log(`WebSocket代理服务器已启动，路径: ${this.options.path}`);
    } catch (error) {
      this.log('启动WebSocket代理服务器失败:', error);
      throw error;
    }
  }

  // 验证客户端连接
  private async verifyClient(info: any, callback: (result: boolean, code?: number, message?: string) => void): Promise<void> {
    try {
      // 应用速率限制 (开发环境增加限制)
      const { success } = await rateLimitByResource(info.req, 'websocket');
      if (!success) {
        this.log(`Connection rejected: Rate limit exceeded for ${this.getClientIp(info.req)}`);
        callback(false, 429, '请求过于频繁，请稍后再试');
        return;
      }

      // 验证API密钥
      // 如果没有配置INTERNAL_API_KEY，则不需要验证
      console.log('Checking API Key. Env:', process.env.INTERNAL_API_KEY);
      if (process.env.INTERNAL_API_KEY) {
          const apiKey = getApiKeyFromRequest(info.req);
          if (!apiKey || !(await verifyApiKey(apiKey))) {
            callback(false, 401, '无效的API密钥');
            return;
          }
      }

      // 生成临时令牌
      const token = await VolcanoEngine.generateVolcanoEngineToken();
      if (token) {
        // 保存令牌到请求对象，以便后续使用
        (info.req as any).volcanoToken = token;
      } else {
         // If we can't generate token, it might be fine if the client uses 'connect_podcast'
         // But we should log it.
         this.log('Warning: Could not generate Volcano Engine token. Default service might not work.');
      }

      // 允许连接
      callback(true);
    } catch (error) {
      this.log('验证客户端连接失败:', error);
      callback(false, 500, '内部服务器错误');
    }
  }

  // 设置事件处理器
  private setupEventHandlers(): void {
    if (!this.wss) {
      throw new Error('WebSocket服务器未初始化');
    }

    // 连接事件
    this.wss.on('connection', (socket, request) => {
      this.handleConnection(socket, request);
    });

    // 错误事件
    this.wss.on('error', (error) => {
      this.log('WebSocket服务器错误:', error);
      this.emit('error', error);
    });

    // 关闭事件
    this.wss.on('close', () => {
      this.log('WebSocket服务器已关闭');
      this.emit('close');
    });
  }

  // 处理新连接
  private async handleConnection(socket: any, request: any): Promise<void> {
    try {
      // 生成客户端ID
      const clientId = this.generateClientId();
      
      // 获取火山引擎令牌
      const volcanoToken = (request as any).volcanoToken;

      // 创建客户端连接对象
      const client: ClientConnection = {
        id: clientId,
        socket,
        connectedAt: Date.now(),
        metadata: {
          ip: this.getClientIp(request),
          userAgent: request.headers['user-agent'],
          token: volcanoToken
        }
      };

      // 存储客户端连接
      this.clients.set(clientId, client);
      this.log(`客户端连接: ${clientId}`);

      // 设置客户端事件处理器
      this.setupClientHandlers(client);

      // 通知客户端连接成功
      this.sendToClient(clientId, {
        type: 'connected',
        data: {
          clientId,
          message: 'WebSocket连接已建立'
        },
        timestamp: Date.now()
      });

      // 触发连接事件
      this.emit('client_connected', client);
    } catch (error) {
      this.log('处理客户端连接失败:', error);
      
      // 关闭连接
      try {
        socket.close(1000, '连接初始化失败');
      } catch (e) {
        // 忽略错误
      }
    }
  }

  // 设置客户端事件处理器
  private setupClientHandlers(client: ClientConnection): void {
    const { id, socket } = client;

    // 消息事件
    socket.on('message', async (data: any) => {
      console.log(`[WebSocketProxy] Raw message received from ${client.id}, type: ${typeof data}, length: ${data.length || data.byteLength}`);
      await this.handleClientMessage(client, data);
    });

    // 关闭事件
    socket.on('close', (code: number, reason: string) => {
      this.handleClientDisconnect(client, code, reason);
    });

    // 错误事件
    socket.on('error', (error: Error) => {
      this.log(`客户端错误 [${id}]:`, error);
      this.emit('client_error', { client, error });
    });
  }

  // 处理客户端消息
    private async handleClientMessage(client: ClientConnection, data: any): Promise<void> {
      try {
        // 解析消息
        let message;
        let isBinary = false;

        if (typeof data === 'string') {
          message = JSON.parse(data);
        } else if (Buffer.isBuffer(data)) {
          // 尝试将其解析为JSON
          try {
            const str = data.toString('utf8');
            // 简单的启发式检查：如果它看起来像JSON对象
            if (str.trim().startsWith('{')) {
                message = JSON.parse(str);
            } else {
                isBinary = true;
            }
          } catch (e) {
            isBinary = true;
          }
        } else {
          throw new Error('未知消息格式');
        }

        if (isBinary) {
          // 处理二进制音频数据
          this.handleBinaryMessage(client, data as Buffer);
          return;
        }

        this.log(`接收到来自客户端 [${client.id}] 的消息:`, message?.type || 'Unknown');

      // 根据消息类型处理
      switch (message?.type) {
        case 'connect_volcano':
          // 连接到火山引擎
          await this.connectToVolcanoEngine(client, message.data);
          break;
          
        case 'disconnect_volcano':
          // 断开与火山引擎的连接
          this.disconnectFromVolcanoEngine(client);
          break;
          
        case 'ping':
          // 响应ping
          this.sendToClient(client.id, {
            type: 'pong',
            timestamp: Date.now()
          });
          break;

        case 'connect_podcast':
          await this.connectToPodcast(client, message.data);
          break;
          
        case 'podcast_synthesis':
        if (client.podcastWs && client.podcastWs.readyState === WebSocket.OPEN) {
            let text: string;
            if (typeof message.data === 'string') {
                text = message.data;
            } else {
                text = message.data?.text || message.data?.input_text || '';
            }

            // --- File Saving Setup ---
            try {
                const articleId = message.data?.extra_info?.article_id || message.data?.input_id;
                
                if (articleId && text) {
                    const textHash = crypto.createHash('md5').update(text).digest('hex');
                    const outputPath = path.join(process.cwd(), 'public', 'podcasts');
                    
                    if (!fs.existsSync(outputPath)) {
                        fs.mkdirSync(outputPath, { recursive: true });
                    }

                    const finalFileName = `${articleId}_${textHash}.wav`;
                    const finalFilePath = path.join(outputPath, finalFileName);
                    
                    // Only save if it doesn't exist
                    if (!fs.existsSync(finalFilePath)) {
                         // Use client ID to avoid conflicts if multiple clients request same audio
                         const tempFileName = `${articleId}_${textHash}_${client.id}_temp.pcm`;
                         const tempFilePath = path.join(outputPath, tempFileName);
                         
                         client.articleId = articleId;
                         client.textHash = textHash;
                         client.tempFilePath = tempFilePath;
                         client.finalFilePath = finalFilePath;
                         client.fileStream = fs.createWriteStream(tempFilePath);
                         client.audioReceived = false;
                         
                         // Update DB to processing
                         // We use fire-and-forget here to not block the WS loop
                         prisma.podcastplayback.upsert({
                            where: { articleId_textHash: { articleId, textHash } },
                            update: { status: 'processing', updatedAt: new Date() },
                            create: { articleId, textHash, status: 'processing', audioUrl: null, duration: 0 }
                         }).catch(e => console.error('DB Upsert Error:', e));
                         
                         this.log(`[Proxy] Started saving audio to ${tempFilePath}`);
                    } else {
                        this.log(`[Proxy] Audio file already exists: ${finalFilePath}`);
                    }
                }
            } catch (e) {
                this.log('Error setting up file save:', e);
            }
            // -------------------------

            const sessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2)}`;

            const reqParams: any = {
                input_id: message.data?.input_id || 'mobile_podcast',
                input_text: text,
                prompt_text: message.data?.prompt_text || '',
                action: message.data?.action ?? 0,
                use_head_music: message.data?.use_head_music ?? true,
                use_tail_music: message.data?.use_tail_music ?? false,
                audio_config: {
                    format: 'pcm',
                    sample_rate: 24000,
                    speech_rate: 0
                },
                input_info: {
                    input_url: message.data?.input_url || '',
                    return_audio_url: message.data?.return_audio_url ?? false,
                    only_nlp_text: message.data?.only_nlp_text ?? false
                }
            };

            // Remove retry_info for now as we want fresh start
            // if (!isPodcastRoundEnd) { ... }

            if (message.data?.nlp_texts) {
                reqParams.nlp_texts = message.data.nlp_texts;
            }

            // 1. 发送 Start Session 消息 (不再重复发送 Start Connection)
            const startSession = buildPodcastMessage({
                type: MsgType.FULL_CLIENT_REQUEST,
                flag: MsgTypeFlagBits.WITH_EVENT,
                event: EventType.START_SESSION,
                sessionId,
                payload: JSON.stringify(reqParams)
            });

            // 2. 发送 Finish Session 消息
            const finishSession = buildPodcastMessage({
                type: MsgType.FULL_CLIENT_REQUEST,
                flag: MsgTypeFlagBits.WITH_EVENT,
                event: EventType.FINISH_SESSION,
                sessionId,
                payload: '{}'
            });

            this.log(`[Podcast] Sending StartSession [${client.id}]: ${sessionId}`);
            client.podcastWs.send(startSession);
            this.log(`[Podcast] Sending FinishSession [${client.id}]: ${sessionId}`);
            client.podcastWs.send(finishSession);
        } else {
            throw new Error('Podcast未连接');
        }
          break;
        case 'podcast_start':
          if (client.podcastWs && client.podcastWs.readyState === WebSocket.OPEN) {
              const mode = client.metadata.podcastMode || 'v3';
              const appid = client.metadata.podcastAppId || client.metadata.appId || '2620211546';
              const cluster = client.metadata.podcastCluster || 'volcano_tts';
              const startPayload = {
                  app: { appid, cluster },
                  user: { uid: 'start_user' },
                  request: { reqid: Math.random().toString(36).slice(2), operation: 'start' }
              };
              const payloadStr = JSON.stringify(startPayload);
              const payloadBytes = Buffer.from(payloadStr);
              let packet: Buffer;
              if (mode === 'v1') {
                  const header = Buffer.from([0x11, 0x10, 0x10, 0x00]);
                  const sizeBuffer = Buffer.alloc(4);
                  sizeBuffer.writeInt32BE(payloadBytes.length, 0);
                  packet = Buffer.concat([header, sizeBuffer, payloadBytes]);
              } else {
                  const header = Buffer.from([0x11, 0x11, 0x10, 0x00]);
                  const seqBuffer = Buffer.alloc(4);
                  seqBuffer.writeInt32BE(1, 0);
                  const sizeBuffer = Buffer.alloc(4);
                  sizeBuffer.writeInt32BE(payloadBytes.length, 0);
                  packet = Buffer.concat([header, seqBuffer, sizeBuffer, payloadBytes]);
              }
              client.podcastWs.send(packet);
          } else {
              throw new Error('Podcast未连接');
          }
          break;

        default:
          // 将其他消息转发到火山引擎
          this.forwardToVolcanoEngine(client, message);
      }
    } catch (error) {
      this.log(`处理客户端消息失败 [${client.id}]:`, error);
      
      // 发送错误消息
      this.sendToClient(client.id, {
        type: 'error',
        data: {
          message: error instanceof Error ? error.message : '处理消息失败'
        },
        timestamp: Date.now()
      });
    }
  }

  // 处理二进制消息
  private handleBinaryMessage(client: ClientConnection, data: any): void {
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
    this.log(`Received binary message from client [${client.id}], size: ${buffer.length}, header: ${buffer.slice(0, 8).toString('hex')}`);
    
    // 如果连接了Podcast，优先转发给Podcast
    if (client.podcastWs && client.podcastWs.readyState === WebSocket.OPEN) {
        client.podcastWs.send(buffer);
        return;
    }

    // 否则转发二进制数据到火山引擎
    this.forwardBinaryToVolcanoEngine(client, buffer);
  }

  // 连接到Podcast
  private async connectToPodcast(client: ClientConnection, options: any): Promise<void> {
    try {
      this.log(`Received options for Podcast [${client.id}]:`, JSON.stringify(options));
      const urlStr = options.url || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts';
      const { appId, accessToken, secretKey } = options;
      
      if (client.podcastWs) {
        client.podcastWs.close();
        client.podcastWs = undefined;
      }

      this.log(`正在连接到Podcast [${client.id}]: ${urlStr}`);
      
      const resourceId = options.resourceId || options.resource_id || 'volc.service_type.10050';
      const url = new URL(urlStr);
      
      // Base headers: according to Podcast API docs, X-Api-App-Key is a fixed value
      const appKey = options.appKey || 'aGjiRDfUWi';
      
      const headers: any = {
        'Host': url.host,
        'X-Api-App-Id': appId,
        'X-Api-App-Key': appKey,
        'X-Api-Resource-Id': resourceId,
        'X-Api-Access-Key': accessToken,
        'X-Api-Connect-Id': crypto.randomUUID() // Use UUID
      };

      // Authentication Logic
      // The official Java demo relies solely on the X-Api-Access-Key header (Access Token).
      // It does NOT use SigV4 (AK/SK) authentication.
      // Therefore, we default to passing the accessToken directly in the header.
      
      // Check for common configuration error: User provided AK instead of Token
      if (accessToken && accessToken.startsWith('AKLT')) {
          this.log(`[Podcast] Critical Configuration Error: Access Token appears to be an Access Key ID (starts with AKLT).`);
          // We will still attempt connection (in case it's a weird token), but logs will be clear.
          // And we will send a specific error if it fails.
      }
      
      // Ensure X-Api-Access-Key is set
      headers['X-Api-Access-Key'] = accessToken;
      
      // Add X-Api-Connect-Id as per official demo (random UUID)
      headers['X-Api-Connect-Id'] = crypto.randomUUID();

      this.log(`连接Podcast [${client.id}], URL: ${url.toString()}, Headers:`, headers);

      const wsOptions: any = { headers: { ...headers }, perMessageDeflate: false, skipUTF8Validation: true };
      const ws = new WebSocket(url.toString(), wsOptions);
      client.podcastWs = ws;
      client.metadata.podcastMode = url.pathname.includes('/api/v1/tts/ws_binary') ? 'v1' : 'v3';
      client.metadata.podcastAppId = appId;
      client.metadata.podcastCluster = options.cluster || 'volcano_tts';

      ws.on('open', () => {
        this.log(`Podcast连接已建立 [${client.id}]`);
        
        // 1. Send START_CONNECTION immediately upon open (Required by protocol state machine)
        const startConnection = buildPodcastMessage({
            type: MsgType.FULL_CLIENT_REQUEST,
            flag: MsgTypeFlagBits.WITH_EVENT,
            event: EventType.START_CONNECTION,
            payload: '{}'
        });
        ws.send(startConnection);
        
        this.sendToClient(client.id, {
          type: 'podcast_connected',
          timestamp: Date.now()
        });
      });

      ws.on('message', (data: any, isBinary: boolean) => {
        if (isBinary) {
            const buffer = Buffer.from(data);
            
            // Forward to Client
            if (client.socket.readyState === WebSocket.OPEN) {
                client.socket.send(buffer);
            }
            
            // --- Protocol Parsing & File Saving ---
            try {
                  // Use robust ProtocolMessage parser
                  const msg = ProtocolMessage.unmarshal(buffer);
                  
                  // Logging
                  if (msg.serialization === 1 && msg.payload) { // JSON
                       const jsonPayload = msg.payload.toString('utf8');
                       this.log(`Podcast upstream JSON [${client.id}]: MsgType=${msg.type}, Event=${msg.event}, Payload=`, jsonPayload);
                  } else {
                       this.log(`Podcast upstream Binary [${client.id}]: MsgType=${msg.type}, Event=${msg.event}, Size=${msg.payload?.length || 0}, TotalSize=${buffer.length}`);
                  }

                // File Saving Logic
                if (client.fileStream) {
                    // Save Audio
                    // We save if it is AUDIO_ONLY_SERVER or FULL_SERVER_RESPONSE with payload. 
                    // Note: Some packets might not have the event flag set if they are just chunks, 
                    // so we rely on MsgType and Payload presence.
                    if (msg.type === MsgType.AUDIO_ONLY_SERVER || (msg.type === MsgType.FULL_SERVER_RESPONSE && msg.payload && msg.payload.length > 0)) {
                         if (msg.payload && msg.payload.length > 0) {
                             // Check if it's JSON? FULL_SERVER_RESPONSE implies it might be JSON if serialization is JSON.
                             // But usually audio data is raw.
                             // Let's check serialization.
                             if (msg.serialization === 1) { // JSON
                                 // Skip JSON payloads (they are likely control messages)
                             } else {
                                 client.fileStream.write(msg.payload);
                                 client.audioReceived = true;
                             }
                         }
                    }

                    // Handle Session Finish
                    if (msg.event === EventType.SESSION_FINISHED || msg.event === EventType.PODCAST_END) {
                        this.log(`[Proxy] Session finished for [${client.id}]`);
                        client.fileStream.end();
                        client.fileStream = undefined; // Prevent double closing

                        if (client.audioReceived && client.tempFilePath && client.finalFilePath && client.articleId && client.textHash) {
                             try {
                                 // Convert PCM to WAV
                                 if (fs.existsSync(client.tempFilePath)) {
                                     const pcmData = fs.readFileSync(client.tempFilePath);
                                     const wavHeader = Buffer.alloc(44);
                                     
                                     // RIFF chunk descriptor
                                     wavHeader.write('RIFF', 0);
                                     wavHeader.writeUInt32LE(36 + pcmData.length, 4);
                                     wavHeader.write('WAVE', 8);
                                     
                                     // fmt sub-chunk
                                     wavHeader.write('fmt ', 12);
                                     wavHeader.writeUInt32LE(16, 16); // Subchunk1Size
                                     wavHeader.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
                                     wavHeader.writeUInt16LE(1, 22); // NumChannels (1)
                                     wavHeader.writeUInt32LE(24000, 24); // SampleRate
                                     wavHeader.writeUInt32LE(24000 * 2, 28); // ByteRate (SampleRate * NumChannels * BitsPerSample/8)
                                     wavHeader.writeUInt16LE(2, 32); // BlockAlign (NumChannels * BitsPerSample/8)
                                     wavHeader.writeUInt16LE(16, 34); // BitsPerSample
                                     
                                     // data sub-chunk
                                     wavHeader.write('data', 36);
                                     wavHeader.writeUInt32LE(pcmData.length, 40);
                                     
                                     const wavData = Buffer.concat([wavHeader, pcmData]);
                                     fs.writeFileSync(client.finalFilePath, wavData);
                                     
                                     // Clean up temp PCM file
                                     fs.unlinkSync(client.tempFilePath);

                                     const finalFileName = path.basename(client.finalFilePath);
                                     const audioUrl = `/podcasts/${finalFileName}`;
                                     const duration = pcmData.length / (24000 * 2); // SampleRate * 2 bytes/sample

                                     this.log(`[Proxy] Saved WAV file: ${client.finalFilePath}, Duration: ${duration}s`);
                                     
                                     // Update DB to completed
                                     prisma.podcastplayback.update({
                                         where: { articleId_textHash: { articleId: client.articleId, textHash: client.textHash } },
                                         data: { 
                                             status: 'completed', 
                                             audioUrl: audioUrl,
                                             duration: duration,
                                             updatedAt: new Date()
                                         }
                                     }).then(() => {
                                         this.log(`[Proxy] DB updated to completed for ${client.articleId}`);
                                     }).catch(e => {
                                         console.error('[Proxy] DB Update Error:', e);
                                     });

                                 }
                             } catch (e) {
                                 this.log('[Proxy] Error converting/saving WAV:', e);
                             }
                        } else {
                            // Cleanup empty/failed temp file
                            if (client.tempFilePath && fs.existsSync(client.tempFilePath)) {
                                fs.unlinkSync(client.tempFilePath);
                            }
                            // Mark failed if no audio received but session ended?
                             if (client.articleId && client.textHash && !client.audioReceived) {
                                  prisma.podcastplayback.update({
                                     where: { articleId_textHash: { articleId: client.articleId, textHash: client.textHash } },
                                     data: { status: 'failed' }
                                  }).catch(() => {});
                             }
                        }
                    }
                }

            } catch (e) {
                // Fallback to basic logging if parsing fails (e.g. partial packet?)
                this.log(`[Proxy] Protocol Parse Error or Save Error [${client.id}]:`, e);
                // Still log the raw header for debugging
                 if (buffer.length >= 8) {
                    const header = buffer.slice(0, 4);
                    const msgType = header[1] >> 4;
                    this.log(`(Raw) Podcast upstream Binary [${client.id}]: MsgType=${msgType}, Size=${buffer.length}`);
                }
            }
            // --------------------------------------

        } else {
            this.log(`Podcast upstream Text [${client.id}]:`, data.toString());
        }

        if (client.socket.readyState === 1) {
          client.socket.send(data);
        }
      });

      ws.on('unexpected-response', (req: any, res: any) => {
        this.log(`Podcast upstream error [${client.id}]: Error: Unexpected server response: ${res.statusCode}`);
        if (res.statusCode === 401) {
             this.sendToClient(client.id, {
                type: 'podcast_error',
                data: {
                    message: 'Authentication failed: 401 Unauthorized. Please ensure you are using a valid Access Token, NOT an Access Key ID (AK).',
                    code: 'AUTH_FAILED_TOKEN_REQUIRED'
                },
                timestamp: Date.now()
            });
        } else {
             this.sendToClient(client.id, {
                type: 'podcast_error',
                data: {
                    message: `Podcast服务连接失败: Unexpected server response: ${res.statusCode}`,
                    code: 'UPSTREAM_CONNECTION_FAILED'
                },
                timestamp: Date.now()
            });
        }
      });

      ws.on('error', (error: Error) => {
        this.log(`Podcast upstream error [${client.id}]:`, error);
        // Try to see if there's more info in the error object
        if ((error as any).response) {
            this.log(`Podcast upstream error response:`, (error as any).response.statusCode, (error as any).response.statusMessage);
        }
        this.sendToClient(client.id, {
          type: 'podcast_error',
          data: { 
              message: `Podcast服务连接失败: ${error.message}`,
              code: 'UPSTREAM_CONNECTION_FAILED' 
          },
          timestamp: Date.now()
        });
      });

      ws.on('close', (code, reason) => {
        this.log(`Podcast连接已关闭 [${client.id}], Code: ${code}`);
        this.sendToClient(client.id, {
          type: 'podcast_disconnected',
          timestamp: Date.now()
        });
        client.podcastWs = undefined;
      });

    } catch (error) {
      this.log(`连接Podcast失败 [${client.id}]:`, error);
      this.sendToClient(client.id, {
        type: 'error',
        data: { message: error instanceof Error ? error.message : '连接Podcast失败' },
        timestamp: Date.now()
      });
    }
  }

  // 连接到火山引擎
  private async connectToVolcanoEngine(client: ClientConnection, options: any = {}): Promise<void> {
    try {
      // 如果已经连接，先断开
      if (client.volcanoClient) {
        this.disconnectFromVolcanoEngine(client);
      }

      // 创建火山引擎客户端
      client.volcanoClient = new VolcanoEngineClient({
        debug: this.options.debug,
        audioFormat: options.audioFormat || 'pcm',
        sampleRate: options.sampleRate || 16000,
        channels: options.channels || 1
      });

      // 设置火山引擎客户端事件处理器
      this.setupVolcanoClientHandlers(client);

      // 连接到火山引擎
      const connected = await client.volcanoClient.connect();

      if (connected) {
        this.log(`客户端 [${client.id}] 已连接到火山引擎`);
        
        // 通知客户端
        this.sendToClient(client.id, {
          type: 'volcano_connected',
          timestamp: Date.now()
        });
      } else {
        throw new Error('连接火山引擎失败');
      }
    } catch (error) {
      this.log(`连接火山引擎失败 [${client.id}]:`, error);
      
      // 清理
      client.volcanoClient = undefined;
      
      // 通知客户端
      this.sendToClient(client.id, {
        type: 'volcano_connection_error',
        data: {
          message: error instanceof Error ? error.message : '连接火山引擎失败'
        },
        timestamp: Date.now()
      });
    }
  }

  // 设置火山引擎客户端事件处理器
  private setupVolcanoClientHandlers(client: ClientConnection): void {
    if (!client.volcanoClient) return;

    // 连接事件
    client.volcanoClient.on(VolcanoEngineEvent.CONNECTED, () => {
      this.log(`火山引擎连接已建立 [${client.id}]`);
    });

    // 断开连接事件
    client.volcanoClient.on(VolcanoEngineEvent.DISCONNECTED, () => {
      this.log(`火山引擎连接已断开 [${client.id}]`);
      
      this.sendToClient(client.id, {
        type: 'volcano_disconnected',
        timestamp: Date.now()
      });
    });

    // 消息事件
    client.volcanoClient.on(VolcanoEngineEvent.MESSAGE, (message) => {
      // 转发消息到客户端
      this.sendToClient(client.id, message);
    });

    // 音频数据事件
    client.volcanoClient.on(VolcanoEngineEvent.AUDIO_DATA, (audioFrame) => {
      // 转发音频数据
      if (client.socket.readyState === 1) {
        client.socket.send(Buffer.from(audioFrame.data));
      }
    });

    // 文本结果事件
    client.volcanoClient.on(VolcanoEngineEvent.TEXT_RESULT, (textResult) => {
      // 转发文本结果
      this.sendToClient(client.id, {
        type: 'text_result',
        data: textResult,
        timestamp: Date.now()
      });
    });

    // 错误事件
    client.volcanoClient.on(VolcanoEngineEvent.ERROR, (error) => {
      this.log(`火山引擎客户端错误 [${client.id}]:`, error);
      
      // 转发错误
      this.sendToClient(client.id, {
        type: 'volcano_error',
        data: {
          message: error instanceof Error ? error.message : '未知错误'
        },
        timestamp: Date.now()
      });
    });
  }

  // 断开与火山引擎的连接
  private disconnectFromVolcanoEngine(client: ClientConnection): void {
    if (client.volcanoClient) {
      try {
        client.volcanoClient.disconnect();
        this.log(`已断开与火山引擎的连接 [${client.id}]`);
      } catch (error) {
        this.log(`断开火山引擎连接时出错 [${client.id}]:`, error);
      } finally {
        client.volcanoClient = undefined;
      }
    }
  }

  // 将消息转发到火山引擎
  private forwardToVolcanoEngine(client: ClientConnection, message: any): void {
    if (!client.volcanoClient) {
      this.sendToClient(client.id, {
        type: 'error',
        data: {
          message: '未连接到火山引擎'
        },
        timestamp: Date.now()
      });
      return;
    }

    try {
      client.volcanoClient.send(message);
    } catch (error) {
      this.log(`转发消息到火山引擎失败 [${client.id}]:`, error);
    }
  }

  // 将二进制数据转发到火山引擎
  private forwardBinaryToVolcanoEngine(client: ClientConnection, data: Buffer): void {
    if (!client.volcanoClient) {
      this.sendToClient(client.id, {
        type: 'error',
        data: {
          message: '未连接到火山引擎'
        },
        timestamp: Date.now()
      });
      return;
    }

    try {
      client.volcanoClient.sendAudio(data);
    } catch (error) {
      this.log(`转发二进制数据到火山引擎失败 [${client.id}]:`, error);
    }
  }

  // 发送消息到客户端
  sendToClient(clientId: string, message: any): boolean {
    const client = this.clients.get(clientId);
    
    if (!client || !client.socket) {
      return false;
    }

    try {
      const serializedMessage = typeof message === 'string' ? message : JSON.stringify(message);
      client.socket.send(serializedMessage);
      return true;
    } catch (error) {
      this.log(`发送消息到客户端失败 [${clientId}]:`, error);
      return false;
    }
  }

  // 广播消息到所有客户端
  broadcast(message: any): void {
    const serializedMessage = typeof message === 'string' ? message : JSON.stringify(message);
    
    this.clients.forEach((client) => {
      try {
        if (client.socket.readyState === 1) {
          client.socket.send(serializedMessage);
        }
      } catch (error) {
        this.log(`广播消息到客户端失败 [${client.id}]:`, error);
      }
    });
  }

  // 处理客户端断开连接
  private handleClientDisconnect(client: ClientConnection, code: number, reason: string): void {
    try {
      // 断开与火山引擎的连接
      this.disconnectFromVolcanoEngine(client);
      
      // Close Podcast connection
      if (client.podcastWs) {
          client.podcastWs.close();
          client.podcastWs = undefined;
      }

      // 移除客户端
      this.clients.delete(client.id);
      
      const duration = Date.now() - client.connectedAt;
      this.log(`客户端断开连接: ${client.id}, 持续时间: ${duration}ms, 代码: ${code}, 原因: ${reason}`);

      // 触发断开连接事件
      this.emit('client_disconnected', { client, code, reason, duration });
    } catch (error) {
      this.log(`处理客户端断开连接失败 [${client.id}]:`, error);
    }
  }

  // 停止代理服务器
  stop(): void {
    if (!this.serverStarted) {
      this.log('代理服务器未启动');
      return;
    }

    // 断开所有客户端连接
    this.clients.forEach((client) => {
      try {
        this.disconnectFromVolcanoEngine(client);
        if (client.socket) {
          client.socket.close(1000, '服务器关闭');
        }
      } catch (error) {
        // 忽略错误
      }
    });
    this.clients.clear();

    // 关闭WebSocket服务器
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }

    // 如果我们创建了HTTP服务器，则关闭它
    if (this.httpServer && !this.options.httpServer) {
      this.httpServer.close();
      this.httpServer = undefined;
    }

    this.serverStarted = false;
    this.log('代理服务器已停止');
  }

  // 生成客户端ID
  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // 获取客户端IP地址
  private getClientIp(request: any): string {
    return (
      request.headers['x-forwarded-for'] ||
      request.headers['x-real-ip'] ||
      request.connection.remoteAddress ||
      request.socket.remoteAddress ||
      'unknown'
    ).split(',')[0].trim();
  }

  // 获取客户端数量
  getClientCount(): number {
    return this.clients.size;
  }

  // 获取客户端列表
  getClients(): Array<ClientConnection> {
    return Array.from(this.clients.values());
  }

  // 根据ID查找客户端
  getClient(clientId: string): ClientConnection | undefined {
    return this.clients.get(clientId);
  }

  // 调试日志
  private log(...args: any[]): void {
    if (this.options.debug) {
      console.log('[WebSocketProxy]', ...args);
    }
  }
}

// 创建单例实例
let wsProxyInstance: WebSocketProxy | null = null;

export function createWebSocketProxy(options?: WebSocketProxyOptions): WebSocketProxy {
  if (!wsProxyInstance) {
    wsProxyInstance = new WebSocketProxy(options);
  }
  return wsProxyInstance;
}

export function getWebSocketProxy(): WebSocketProxy | null {
  return wsProxyInstance;
}
