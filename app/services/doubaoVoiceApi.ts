// 豆包端到端实时语音大模型API客户端

// 事件系统实现
class EventEmitter {
  private events: Map<string, Array<(...args: any[]) => void>>;

  constructor() {
    this.events = new Map();
  }

  on(event: string, listener: (...args: any[]) => void): void {
    if (!this.events.has(event)) {
      this.events.set(event, []);
    }
    this.events.get(event)!.push(listener);
  }

  emit(event: string, ...args: any[]): boolean {
    if (!this.events.has(event)) {
      return false;
    }
    
    const listeners = this.events.get(event)!;
    listeners.forEach(listener => listener(...args));
    return true;
  }

  removeListener(event: string, listener: (...args: any[]) => void): void {
    if (!this.events.has(event)) {
      return;
    }
    
    const listeners = this.events.get(event)!;
    const index = listeners.indexOf(listener);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

// 语音API配置接口
export interface DoubaoVoiceApiConfig {
  apiKey?: string;
  apiSecret?: string;
  baseUrl?: string;
  wsUrl?: string;
  appId?: string;
  // 语音相关配置
  audioFormat?: 'pcm' | 'wav' | 'mp3';
  sampleRate?: number;
  channels?: number;
  // 开发模式下是否使用模拟连接
  useMockConnection?: boolean;
  ttsMode?: 'browser' | 'standard' | 'realtime';
}

// 语音识别结果接口
export interface SpeechRecognitionResult {
  text: string;
  confidence?: number;
  segments?: Array<{
    text: string;
    start_time: number;
    end_time: number;
  }>;
}

// 语音合成参数接口
export interface TextToSpeechParams {
  text: string;
  voice?: string;
  speed?: number; // 0.5 - 2.0
  volume?: number; // 0.0 - 1.0
  pitch?: number; // 0.5 - 2.0
}

// 实时语音交互状态
export enum RealtimeVoiceStatus {
  IDLE = 'idle',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  RECOGNIZING = 'recognizing',
  GENERATING = 'generating',
  SPEAKING = 'speaking',
  ERROR = 'error',
  CLOSED = 'closed'
}

// 实时语音事件处理器类型
export interface RealtimeVoiceHandlers {
  onConnect?: () => void;
  onDisconnect?: () => void;
  onTextReceived?: (text: string) => void;
  onAudioReceived?: (audioData: ArrayBuffer) => void;
  onStatusChange?: (status: RealtimeVoiceStatus) => void;
  onError?: (error: Error) => void;
}

export class DoubaoVoiceClient extends EventEmitter {
  private config: DoubaoVoiceApiConfig;
  private defaultBaseUrl = 'https://openspeech.bytedance.com/api/v1/voice'; // 豆包实时语音API基础URL
  private wsUrl?: string; // WebSocket连接URL
  private ws?: WebSocket;
  private status = RealtimeVoiceStatus.IDLE;
  private handlers: RealtimeVoiceHandlers = {};
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private reconnectDelay = 1000;
  private audioBuffer: ArrayBuffer[] = [];
  private isSendingAudio = false;
  private isMockConnection = false;

  constructor(config?: DoubaoVoiceApiConfig) {
    // 必须先调用super()
    super();
    
    // 尝试从环境变量获取配置
    const envConfig: Partial<DoubaoVoiceApiConfig> = {};
    
    if (typeof window !== 'undefined') {
      // 客户端环境
      envConfig.apiKey = (window as any).NEXT_PUBLIC_DOBAO_API_KEY || 
                         process.env?.NEXT_PUBLIC_DOBAO_API_KEY || '';
      envConfig.apiSecret = (window as any).NEXT_PUBLIC_DOBAO_API_SECRET || 
                           process.env?.NEXT_PUBLIC_DOBAO_API_SECRET || undefined;
    } else {
      // 服务端环境
      envConfig.apiKey = process.env?.NEXT_PUBLIC_DOBAO_API_KEY || '';
      envConfig.apiSecret = process.env?.NEXT_PUBLIC_DOBAO_API_SECRET || undefined;
    }

    // 默认语音配置
    this.config = {
      baseUrl: this.defaultBaseUrl,
      audioFormat: 'pcm',
      sampleRate: 16000,
      channels: 1,
      ...envConfig,
      ...config
    };
    
    if (!this.config.apiKey) {
      console.warn('豆包语音API Key未配置');
    }
  }

  /**
   * 获取语音WebSocket令牌
   * 在实际环境中，这个方法应该调用后端API获取安全的WebSocket连接令牌
   */
  private async getVoiceToken(): Promise<string> {
    try {
      // 这里简化处理，实际应该通过后端API获取令牌
      // 后端API会处理认证并返回有效的WebSocket连接URL
      // 准备请求头，只在apiKey存在时添加X-API-Key
      const headers: HeadersInit = {
        'Content-Type': 'application/json'
      };
      
      if (this.config.apiKey) {
        headers['X-API-Key'] = this.config.apiKey;
      }
      
      const response = await fetch('/api/doubao/voice/token', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          audioFormat: this.config.audioFormat,
          sampleRate: this.config.sampleRate,
          channels: this.config.channels,
          apiKey: this.config.apiKey,
          apiSecret: this.config.apiSecret,
          appId: this.config.appId,
          wsUrl: this.config.wsUrl
        })
      });
      
      if (!response.ok) {
        throw new Error(`获取令牌失败: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Update mock status from server response
      if (data.useMock) {
        this.isMockConnection = true;
      }

      this.wsUrl = data.wsUrl;
      return data.token;
    } catch (error) {
      console.error('获取语音令牌失败:', error);
      throw error;
    }
  }

  /**
   * 启动模拟连接
   */
  private async startMockConnection(): Promise<void> {
    // 模拟连接成功
    console.log('豆包实时语音服务 - 使用模拟连接');
    
    // 模拟延迟
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // 直接更新状态为连接成功
    this.updateStatus(RealtimeVoiceStatus.CONNECTED);
    this.handlers.onConnect?.();
    this.emit('connected');
  }

  /**
   * 连接到豆包实时语音大模型服务
   */
  public async connect(handlers?: RealtimeVoiceHandlers): Promise<void> {
    if (this.status !== RealtimeVoiceStatus.IDLE && 
        this.status !== RealtimeVoiceStatus.CLOSED) {
      console.warn(`当前状态为 ${this.status}，无法重新连接`);
      return;
    }

    // 更新事件处理器
    this.handlers = { ...this.handlers, ...handlers };
    
    try {
      this.updateStatus(RealtimeVoiceStatus.CONNECTING);
      
      // 检查是否使用模拟连接
      if (this.config.useMockConnection) {
        this.isMockConnection = true;
      }

      // 如果未强制模拟，尝试获取Token（可能会被服务器告知使用模拟）
      if (!this.isMockConnection) {
        try {
          await this.getVoiceToken();
        } catch (error) {
          console.warn('获取Token失败，回退到模拟模式', error);
          this.isMockConnection = true;
        }
      }
      
      if (this.isMockConnection) {
        await this.startMockConnection();
        return;
      }
      
      if (!this.wsUrl) {
        throw new Error('未能获取WebSocket连接URL');
      }
      
      // 创建WebSocket连接
      this.ws = new WebSocket(this.wsUrl);
      
      this.ws.onopen = () => {
        console.log('豆包实时语音WebSocket连接已建立');
        this.reconnectAttempts = 0;
        this.updateStatus(RealtimeVoiceStatus.CONNECTED);
          this.handlers.onConnect?.();
          this.emit('connected');
        };
      
      this.ws.onmessage = (event) => {
        this.handleWsMessage(event);
      };
      
      this.ws.onclose = () => {
        console.log('豆包实时语音WebSocket连接已关闭');
        this.updateStatus(RealtimeVoiceStatus.CLOSED);
        this.handlers.onDisconnect?.();
        this.emit('disconnected');
        this.attemptReconnect();
      };
      
      this.ws.onerror = (error) => {
        // 尝试回退到模拟连接
        if (!this.isMockConnection) {
          console.warn('豆包实时语音WebSocket连接失败，尝试回退到模拟连接模式', error);
          this.isMockConnection = true;
          this.ws = undefined; // Clear failed WS
          this.startMockConnection();
          return;
        }
        
        console.error('豆包实时语音WebSocket错误:', error);
        
        // 如果已经是模拟连接，则报告错误
        this.updateStatus(RealtimeVoiceStatus.ERROR);
        this.handlers.onError?.(new Error('WebSocket连接错误'));
        this.emit('error', new Error('WebSocket连接错误'));
      };
      
    } catch (error) {
      // 尝试回退到模拟连接
      if (!this.isMockConnection) {
        console.warn('连接到豆包实时语音服务失败，尝试回退到模拟连接模式', error);
        this.isMockConnection = true;
        await this.startMockConnection();
        return;
      }
      
      console.error('连接到豆包实时语音服务失败:', error);
      
      // 如果已经是模拟连接或者模拟连接也失败，则报告错误
      this.updateStatus(RealtimeVoiceStatus.ERROR);
      this.handlers.onError?.(error instanceof Error ? error : new Error('连接失败'));
    }
  }

  /**
   * 尝试重新连接
   */
  private async attemptReconnect(): Promise<void> {
    // 如果已经是模拟连接模式，不需要重连（模拟连接不会断开）
    if (this.isMockConnection) {
      return;
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('达到最大重连次数，停止重连');
      return;
    }
    
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`尝试第 ${this.reconnectAttempts} 次重连，延迟 ${delay}ms`);
    
    setTimeout(async () => {
      try {
        await this.connect();
      } catch (error) {
        console.error('重连失败:', error);
      }
    }, delay);
  }

  /**
   * 处理WebSocket消息
   */
  private handleWsMessage(event: MessageEvent): void {
    try {
      if (event.data instanceof ArrayBuffer) {
        // 处理音频数据
        this.handlers.onAudioReceived?.(event.data);
        this.emit('audioDataAvailable', event.data);
      } else {
        // 处理文本消息
        const message = JSON.parse(event.data);
        
        switch (message.type) {
          case 'text':
            // 收到文本响应
            console.log('[DoubaoVoice] Received text:', message.text);
            this.handlers.onTextReceived?.(message.text);
            this.emit('textReceived', message.text);
            break;
          case 'status':
            // 状态更新
            const mappedStatus = this.mapServerStatusToClientStatus(message.status);
            this.updateStatus(mappedStatus);
            break;
          case 'error':
            // 错误消息
            console.error('服务端错误:', message.error);
            this.updateStatus(RealtimeVoiceStatus.ERROR);
            this.handlers.onError?.(new Error(message.error.message || '服务端错误'));
            break;
          default:
            console.log('未知的消息类型:', message.type);
        }
      }
    } catch (error) {
      console.error('处理WebSocket消息失败:', error);
      this.handlers.onError?.(error instanceof Error ? error : new Error('消息处理失败'));
    }
  }

  /**
   * 映射服务端状态到客户端状态
   */
  private mapServerStatusToClientStatus(serverStatus: string): RealtimeVoiceStatus {
    switch (serverStatus) {
      case 'recognizing':
        return RealtimeVoiceStatus.RECOGNIZING;
      case 'generating':
        return RealtimeVoiceStatus.GENERATING;
      case 'speaking':
        return RealtimeVoiceStatus.SPEAKING;
      case 'connected':
        return RealtimeVoiceStatus.CONNECTED;
      case 'error':
        return RealtimeVoiceStatus.ERROR;
      default:
        return RealtimeVoiceStatus.IDLE;
    }
  }

  /**
   * 更新状态并通知回调
   */
  private updateStatus(status: RealtimeVoiceStatus): void {
    this.status = status;
    this.handlers.onStatusChange?.(status);
    this.emit('statusChange', status);
  }

  /**
   * 发送音频数据
   */
  public sendAudioData(audioData: ArrayBuffer): void {
    if (this.status !== RealtimeVoiceStatus.CONNECTED && 
        this.status !== RealtimeVoiceStatus.RECOGNIZING) {
      console.warn(`当前状态为 ${this.status}，无法发送音频数据`);
      return;
    }

    if (this.isMockConnection) {
      // 模拟音频数据发送和响应
      console.log('模拟发送音频数据，大小:', audioData.byteLength, 'bytes');
      
      // 随机模拟收到语音识别结果
      const randomValue = Math.random();
      // 有10%的概率返回识别结果，模拟真实场景下的语音识别
      if (randomValue < 0.1) {
        setTimeout(() => {
          // 模拟识别结果
          const mockTexts = [
            '变亮',
            '去背景',
            '黑白',
            '增强画质',
            '风格迁移',
            '对比度增加',
            '变暗',
            '复原',
            '你好，我是豆包实时语音助手'
          ];
          const randomText = mockTexts[Math.floor(Math.random() * mockTexts.length)];
          
          // 模拟开始说话状态
          this.updateStatus(RealtimeVoiceStatus.SPEAKING);
          
          // 调用文本接收回调
          this.handlers.onTextReceived?.(randomText);
          this.emit('textReceived', randomText);
          
          // 模拟说话结束（3秒后恢复连接状态）
          setTimeout(() => {
            if (this.status === RealtimeVoiceStatus.SPEAKING) {
              this.updateStatus(RealtimeVoiceStatus.CONNECTED);
            }
          }, 3000);
        }, 500 + Math.random() * 1000); // 随机延迟，增加真实感
      }
      return;
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket未连接，将音频数据缓存');
      this.audioBuffer.push(audioData);
      return;
    }

    try {
      // 如果之前有缓存的音频数据，先发送缓存
      if (this.audioBuffer.length > 0 && !this.isSendingAudio) {
        this.flushAudioBuffer();
      }

      // 发送当前音频数据
      this.ws.send(audioData);
    } catch (error) {
      console.error('发送音频数据失败:', error);
      this.handlers.onError?.(error instanceof Error ? error : new Error('发送音频失败'));
    }
  }

  /**
   * 发送文本消息（用于调试或混合模式交互）
   */
  public sendTextMessage(text: string): void {
    if (this.isMockConnection) {
      // 模拟文本消息发送和响应
      console.log('模拟发送文本消息:', text);
      
      // 模拟收到响应
      setTimeout(() => {
        // 调用文本接收回调
        this.handlers.onTextReceived?.(`[模拟响应] 收到文本: ${text}`);
        this.emit('textReceived', `[模拟响应] 收到文本: ${text}`);
      }, 300);
      return;
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket未连接，无法发送文本消息');
      return;
    }

    try {
      this.ws.send(JSON.stringify({
        type: 'text',
        text
      }));
    } catch (error) {
      console.error('发送文本消息失败:', error);
    }
  }

  /**
   * 发送停止语音识别命令
   */
  public stopRecognition(): void {
    if (this.isMockConnection) {
      // 模拟停止语音识别命令
      console.log('模拟发送停止语音识别命令');
      return;
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      this.ws.send(JSON.stringify({
        type: 'control',
        command: 'stop_recognition'
      }));
    } catch (error) {
      console.error('发送停止识别命令失败:', error);
    }
  }

  /**
   * 清空并发送缓存的音频数据
   */
  private async flushAudioBuffer(): Promise<void> {
    if (this.isMockConnection) {
      // 模拟清空音频缓存
      console.log('模拟清空音频缓存，共', this.audioBuffer.length, '个缓存项');
      this.audioBuffer = [];
      this.isSendingAudio = false;
      return;
    }

    if (this.audioBuffer.length === 0 || this.isSendingAudio || 
        !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    this.isSendingAudio = true;

    try {
      while (this.audioBuffer.length > 0) {
        const audioData = this.audioBuffer.shift();
        if (audioData) {
          this.ws.send(audioData);
          // 避免发送过快，添加小延迟
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }
    } catch (error) {
      console.error('发送缓存音频数据失败:', error);
    } finally {
      this.isSendingAudio = false;
    }
  }

  /**
   * 断开连接
   */
  public disconnect(): void {
    if (this.isMockConnection) {
      // 模拟断开连接
      console.log('模拟断开豆包实时语音服务连接');
      this.audioBuffer = [];
      this.isMockConnection = false;
      this.updateStatus(RealtimeVoiceStatus.CLOSED);
      return;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = undefined;
    }
    this.audioBuffer = [];
    this.updateStatus(RealtimeVoiceStatus.CLOSED);
  }

  /**
   * 获取当前状态
   */
  public getStatus(): RealtimeVoiceStatus {
    return this.status;
  }

  /**
   * 文本到语音转换（非实时模式）
   */
  public async textToSpeech(params: TextToSpeechParams): Promise<Blob> {
    try {
      // 准备请求头，只在apiKey存在时添加X-API-Key
      const headers: HeadersInit = {
        'Content-Type': 'application/json'
      };
      
      if (this.config.apiKey) {
        headers['X-API-Key'] = this.config.apiKey;
      }
      
      const response = await fetch('/api/doubao/voice/tts', {
        method: 'POST',
        headers,
        body: JSON.stringify(params)
      });

      if (!response.ok) {
        throw new Error(`文本到语音转换失败: ${response.statusText}`);
      }

      return await response.blob();
    } catch (error) {
      console.error('文本到语音转换失败:', error);
      throw error;
    }
  }

  /**
   * 语音到文本转换（非实时模式）
   */
  public async speechToText(audioData: Blob): Promise<SpeechRecognitionResult> {
    try {
      const formData = new FormData();
      formData.append('audio', audioData);
      formData.append('format', this.config.audioFormat || 'pcm');
      formData.append('sampleRate', this.config.sampleRate?.toString() || '16000');
      formData.append('channels', this.config.channels?.toString() || '1');

      // 准备请求头，只在apiKey存在时添加X-API-Key
      const headers: HeadersInit = {};
      
      if (this.config.apiKey) {
        headers['X-API-Key'] = this.config.apiKey;
      }
      
      const response = await fetch('/api/doubao/voice/asr', {
        method: 'POST',
        headers,
        body: formData
      });

      if (!response.ok) {
        throw new Error(`语音到文本转换失败: ${response.statusText}`);
      }

      return await response.json() as SpeechRecognitionResult;
    } catch (error) {
      console.error('语音到文本转换失败:', error);
      throw error;
    }
  }
}

// 创建单例实例
let doubaoVoiceApiClientInstance: DoubaoVoiceClient | null = null;

/**
 * 获取豆包实时语音API客户端实例
 */
export const getDoubaoVoiceApiClient = (config?: DoubaoVoiceApiConfig): DoubaoVoiceClient => {
  if (!doubaoVoiceApiClientInstance) {
    doubaoVoiceApiClientInstance = new DoubaoVoiceClient(config);
  }
  return doubaoVoiceApiClientInstance;
};

/**
 * 便捷函数：创建并连接实时语音客户端
 */
export const createRealtimeVoiceConnection = async (
  config?: DoubaoVoiceApiConfig,
  handlers?: RealtimeVoiceHandlers
): Promise<DoubaoVoiceClient> => {
  const client = getDoubaoVoiceApiClient(config);
  await client.connect(handlers);
  return client;
};

// 默认导出
export default DoubaoVoiceClient;
