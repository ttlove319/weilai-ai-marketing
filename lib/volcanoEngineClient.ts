// 火山引擎WebSocket客户端
import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { getVolcanoEngineConfig, createVolcanoEngineWsUrl, generateVolcanoEngineToken } from './volcanoEngine';

export interface VolcanoEngineClientOptions {
  debug?: boolean;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  pingInterval?: number;
  audioFormat?: 'pcm' | 'opus';
  sampleRate?: number;
  channels?: number;
}

export enum VolcanoEngineEvent {
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  MESSAGE = 'message',
  ERROR = 'error',
  AUDIO_DATA = 'audio_data',
  TEXT_RESULT = 'text_result',
  PING = 'ping',
  PONG = 'pong',
  RECONNECT_ATTEMPT = 'reconnect_attempt',
  RECONNECT_FAILED = 'reconnect_failed'
}

export interface VolcanoEngineMessage {
  type: string;
  data?: any;
  timestamp: number;
}

export interface AudioFrame {
  data: ArrayBuffer | Buffer;
  timestamp: number;
  duration?: number;
}

export interface TextResult {
  text: string;
  confidence?: number;
  startTimestamp: number;
  endTimestamp?: number;
  isFinal?: boolean;
}

export class VolcanoEngineClient extends EventEmitter {
  private ws: WebSocket | null = null;
  private options: VolcanoEngineClientOptions;
  private reconnectAttempts = 0;
  private pingIntervalId: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private isAuthenticated = false;
  private messageQueue: any[] = [];
  private url: string = '';

  constructor(options: VolcanoEngineClientOptions = {}) {
    super();
    
    this.options = {
      debug: false,
      reconnectInterval: 5000,
      maxReconnectAttempts: 5,
      pingInterval: 30000,
      audioFormat: 'pcm',
      sampleRate: 16000,
      channels: 1,
      ...options
    };

    // 设置最大监听器数，防止内存泄漏警告
    this.setMaxListeners(100);
  }

  // 连接到火山引擎
  async connect(): Promise<boolean> {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) {
      return true;
    }

    this.isConnecting = true;

    try {
      // 生成临时令牌
      const token = await generateVolcanoEngineToken();
      
      if (!token) {
        throw new Error('无法生成火山引擎认证令牌');
      }

      // 创建WebSocket URL
      this.url = createVolcanoEngineWsUrl({
        token: token.accessToken,
        format: this.options.audioFormat as string,
        sample_rate: (this.options.sampleRate as number).toString(),
        channels: (this.options.channels as number).toString()
      });

      // 创建WebSocket连接
      this.ws = new WebSocket(this.url);

      // 设置事件处理器
      this.setupEventHandlers();

      // 返回一个Promise，在连接成功时resolve
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('连接超时'));
          this.isConnecting = false;
        }, 10000); // 10秒超时

        this.once(VolcanoEngineEvent.CONNECTED, () => {
          clearTimeout(timeout);
          resolve(true);
          this.isConnecting = false;
        });

        this.once(VolcanoEngineEvent.ERROR, (error) => {
          clearTimeout(timeout);
          reject(error);
          this.isConnecting = false;
        });
      });
    } catch (error) {
      this.isConnecting = false;
      this.emit(VolcanoEngineEvent.ERROR, error);
      this.log('连接失败:', error);
      return false;
    }
  }

  // 设置事件处理器
  private setupEventHandlers(): void {
    if (!this.ws) return;

    // 连接打开事件
    this.ws.on('open', () => {
      this.log('WebSocket连接已打开');
      this.reconnectAttempts = 0;
      this.isAuthenticated = true;
      
      // 发送队列中的消息
      this.flushMessageQueue();
      
      // 开始ping/pong
      this.startPingInterval();
      
      // 触发连接成功事件
      this.emit(VolcanoEngineEvent.CONNECTED);
    });

    // 消息接收事件
    this.ws.on('message', (data: Buffer | string) => {
      this.handleMessage(data);
    });

    // 错误事件
    this.ws.on('error', (error) => {
      this.log('WebSocket错误:', error);
      this.emit(VolcanoEngineEvent.ERROR, error);
    });

    // 关闭事件
    this.ws.on('close', (code, reason) => {
      this.log(`WebSocket连接已关闭，代码: ${code}, 原因: ${reason}`);
      
      // 清理
      this.stopPingInterval();
      this.isAuthenticated = false;
      
      // 触发断开连接事件
      this.emit(VolcanoEngineEvent.DISCONNECTED, { code, reason });
      
      // 尝试重连
      this.attemptReconnect();
    });
  }

  // 处理接收到的消息
  private handleMessage(data: Buffer | string): void {
    try {
      let message: any;
      
      // 解析消息
      if (typeof data === 'string') {
        message = JSON.parse(data);
      } else {
        // 尝试作为字符串解析，如果失败则作为二进制数据处理
        try {
          message = JSON.parse(data.toString('utf8'));
        } catch {
          // 处理二进制音频数据
          this.handleAudioData(data);
          return;
        }
      }
      
      // 根据消息类型处理
      switch (message.type) {
        case 'text':
        case 'result':
          // 文本识别结果
          const textResult: TextResult = {
            text: message.text || '',
            confidence: message.confidence,
            startTimestamp: message.start_timestamp || Date.now(),
            endTimestamp: message.end_timestamp,
            isFinal: message.is_final !== false
          };
          this.emit(VolcanoEngineEvent.TEXT_RESULT, textResult);
          break;
          
        case 'audio':
          // 音频数据
          const audioFrame: AudioFrame = {
            data: Buffer.from(message.audio || message.data, 'base64'),
            timestamp: message.timestamp || Date.now(),
            duration: message.duration
          };
          this.emit(VolcanoEngineEvent.AUDIO_DATA, audioFrame);
          break;
          
        case 'pong':
          // Pong响应
          this.emit(VolcanoEngineEvent.PONG, message);
          break;
          
        case 'ping':
          // Ping请求，回复pong
          this.emit(VolcanoEngineEvent.PING, message);
          this.sendPong();
          break;
          
        case 'error':
          // 错误消息
          this.emit(VolcanoEngineEvent.ERROR, new Error(message.message || '未知错误'));
          break;
          
        default:
          // 其他消息类型
          this.emit(VolcanoEngineEvent.MESSAGE, message);
      }
    } catch (error) {
      this.log('处理消息失败:', error);
      this.emit(VolcanoEngineEvent.ERROR, error);
    }
  }

  // 处理二进制音频数据
  private handleAudioData(data: Buffer): void {
    const audioFrame: AudioFrame = {
      data,
      timestamp: Date.now()
    };
    
    this.emit(VolcanoEngineEvent.AUDIO_DATA, audioFrame);
    this.emit(VolcanoEngineEvent.MESSAGE, {
      type: 'binary_audio',
      data: audioFrame,
      timestamp: Date.now()
    });
  }

  // 发送消息
  send(message: any): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      // 如果未连接，将消息加入队列
      this.messageQueue.push(message);
      return false;
    }

    try {
      const serializedMessage = typeof message === 'string' ? message : JSON.stringify(message);
      this.ws.send(serializedMessage);
      return true;
    } catch (error) {
      this.log('发送消息失败:', error);
      this.emit(VolcanoEngineEvent.ERROR, error);
      return false;
    }
  }

  // 发送音频数据
  sendAudio(audioData: ArrayBuffer | Buffer | Int16Array): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      // 如果未连接，将消息加入队列
      this.messageQueue.push({ type: 'audio', data: audioData });
      return false;
    }

    try {
      // 确保数据是Buffer类型
      let buffer: Buffer;
      if (audioData instanceof Buffer) {
        buffer = audioData;
      } else if (audioData instanceof Int16Array) {
        // 处理Int16Array，先获取其buffer
        buffer = Buffer.from(audioData.buffer as ArrayBufferLike);
      } else {
        // 处理ArrayBuffer
        buffer = Buffer.from(audioData as ArrayBufferLike);
      }
      
      // 直接发送二进制数据
      this.ws.send(buffer);
      return true;
    } catch (error) {
      this.log('发送音频数据失败:', error);
      this.emit(VolcanoEngineEvent.ERROR, error);
      return false;
    }
  }

  // 发送ping
  sendPing(): boolean {
    return this.send({ type: 'ping', timestamp: Date.now() });
  }

  // 发送pong
  sendPong(): boolean {
    return this.send({ type: 'pong', timestamp: Date.now() });
  }

  // 开始ping间隔
  private startPingInterval(): void {
    this.stopPingInterval();
    
    this.pingIntervalId = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.sendPing();
      }
    }, this.options.pingInterval);
  }

  // 停止ping间隔
  private stopPingInterval(): void {
    if (this.pingIntervalId) {
      clearInterval(this.pingIntervalId);
      this.pingIntervalId = null;
    }
  }

  // 尝试重连
  private attemptReconnect(): void {
    if (this.reconnectAttempts < this.options.maxReconnectAttempts!) {
      this.reconnectAttempts++;
      
      this.log(`尝试重连 (${this.reconnectAttempts}/${this.options.maxReconnectAttempts!})...`);
      this.emit(VolcanoEngineEvent.RECONNECT_ATTEMPT, this.reconnectAttempts);
      
      setTimeout(() => {
        this.connect().catch(error => {
          this.log('重连失败:', error);
          
          if (this.reconnectAttempts >= this.options.maxReconnectAttempts!) {
            this.emit(VolcanoEngineEvent.RECONNECT_FAILED, error);
          }
        });
      }, this.options.reconnectInterval!);
    } else {
      this.log('达到最大重连次数，停止重连');
      this.emit(VolcanoEngineEvent.RECONNECT_FAILED, new Error('达到最大重连次数'));
    }
  }

  // 刷新消息队列
  private flushMessageQueue(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    
    // 发送队列中的消息
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      
      if (message) {
        if (message.type === 'audio') {
          this.sendAudio(message.data);
        } else {
          this.send(message);
        }
      }
    }
  }

  // 断开连接
  disconnect(): void {
    this.stopPingInterval();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    this.messageQueue = [];
    this.reconnectAttempts = 0;
    this.isAuthenticated = false;
    this.isConnecting = false;
  }

  // 获取连接状态
  getConnectionState(): {
    connected: boolean;
    connecting: boolean;
    authenticated: boolean;
    reconnectAttempts: number;
    messageQueueLength: number;
    wsState?: number;
  } {
    return {
      connected: this.ws?.readyState === WebSocket.OPEN,
      connecting: this.isConnecting,
      authenticated: this.isAuthenticated,
      reconnectAttempts: this.reconnectAttempts,
      messageQueueLength: this.messageQueue.length,
      wsState: this.ws?.readyState
    };
  }

  // 调试日志
  private log(...args: any[]): void {
    if (this.options.debug) {
      console.log('[VolcanoEngineClient]', ...args);
    }
  }
}
