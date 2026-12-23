"use client";

import { base64ToArrayBuffer } from '../utils/audioUtils';

export interface WSMessage {
  type: string;
  data?: any;
  timestamp: number;
  sequenceId?: number;
}

export interface AudioFrameMessage extends WSMessage {
  type: 'audio';
  data: {
    audioData: ArrayBuffer | number[];
    sampleRate?: number;
    sequenceId: number;
  };
}

export interface TextMessage extends WSMessage {
  type: 'text';
  data: {
    content: string;
    role: 'user' | 'assistant';
  };
}

export interface StatusMessage extends WSMessage {
  type: 'status';
  data: {
    code: string;
    message: string;
  };
}

export interface WebSocketServiceOptions {
  url: string;
  onMessage?: (message: WSMessage) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Event) => void;
}

export class WebSocketService {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 2000;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private messageQueue: any[] = [];
  private lastSequenceId = 0;
  private readonly maxQueueSize = 100;
  
  // 事件处理函数
  private onMessage?: (message: WSMessage) => void;
  private onConnect?: () => void;
  private onDisconnect?: () => void;
  private onError?: (error: Event) => void;

  constructor(options: WebSocketServiceOptions) {
    this.url = options.url;
    this.onMessage = options.onMessage;
    this.onConnect = options.onConnect;
    this.onDisconnect = options.onDisconnect;
    this.onError = options.onError;
  }

  /**
   * 连接WebSocket
   */
  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) {
      return;
    }

    this.isConnecting = true;
    
    try {
      this.ws = new WebSocket(this.url);
      
      this.ws.onopen = () => {
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        
        // 调用连接回调
        if (this.onConnect) {
          this.onConnect();
        }
        
        // 发送队列中的消息
        this.flushMessageQueue();
        
        console.log('WebSocket已连接');
      };
      
      this.ws.onmessage = (event) => {
        this.handleMessage(event);
      };
      
      this.ws.onclose = () => {
        this.isConnecting = false;
        
        // 调用断开连接回调
        if (this.onDisconnect) {
          this.onDisconnect();
        }
        
        console.log('WebSocket已断开');
        
        // 尝试重连
        this.attemptReconnect();
      };
      
      this.ws.onerror = (error) => {
        this.isConnecting = false;
        
        // 调用错误回调
        if (this.onError) {
          this.onError(error);
        }
        
        console.error('WebSocket错误:', error);
      };
      
    } catch (error) {
      this.isConnecting = false;
      console.error('创建WebSocket连接失败:', error);
    }
  }

  /**
   * 断开连接
   */
  disconnect(): void {
    this.stopReconnectTimer();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * 发送消息
   */
  send(message: any): boolean {
    // 确保消息有时间戳
    if (!message.timestamp) {
      message.timestamp = Date.now();
    }
    
    // 确保消息有序列号
    if (message.type === 'audio' && (message as any).data && !(message as any).data.sequenceId) {
      (message as any).data.sequenceId = this.lastSequenceId++;
    }
    
    // 如果已连接，直接发送
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        const jsonMessage = JSON.stringify(message);
        this.ws.send(jsonMessage);
        return true;
      } catch (error) {
        console.error('发送消息失败:', error);
        return false;
      }
    } 
    // 否则，加入队列
    else {
      if (this.messageQueue.length < this.maxQueueSize) {
        this.messageQueue.push(message);
        console.log('消息已加入队列');
      } else {
        console.warn('消息队列已满，丢弃消息');
      }
      
      // 如果未连接，则尝试连接
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        this.connect();
      }
      
      return false;
    }
  }

  /**
   * 发送音频数据
   */
  sendAudio(audioData: ArrayBuffer | number[], sampleRate: number = 16000): boolean {
    const message: AudioFrameMessage = {
      type: 'audio',
      timestamp: Date.now(),
      data: {
        audioData: Array.isArray(audioData) ? audioData : Array.from(new Uint8Array(audioData)),
        sampleRate,
        sequenceId: this.lastSequenceId++
      }
    };
    
    return this.send(message);
  }

  /**
   * 发送文本消息
   */
  sendText(content: string, role: 'user' | 'assistant' = 'user'): boolean {
    const message: TextMessage = {
      type: 'text',
      timestamp: Date.now(),
      data: {
        content,
        role
      }
    };
    
    return this.send(message);
  }

  /**
   * 处理接收到的消息
   */
  private handleMessage(event: MessageEvent): void {
    try {
      // 解析消息
      const message: WSMessage = typeof event.data === 'string' 
        ? JSON.parse(event.data)
        : { type: 'binary', timestamp: Date.now() };
      
      // 确保消息有时间戳
      if (!message.timestamp) {
        message.timestamp = Date.now();
      }
      
      // 调用消息回调
      if (this.onMessage) {
        this.onMessage(message);
      }
      
      // 根据消息类型进行特殊处理
      switch (message.type) {
        case 'audio':
          this.handleAudioMessage(message as AudioFrameMessage);
          break;
        case 'text':
          this.handleTextMessage(message as TextMessage);
          break;
        case 'status':
          this.handleStatusMessage(message as StatusMessage);
          break;
        default:
          console.log('未处理的消息类型:', message.type);
      }
    } catch (error) {
      console.error('解析WebSocket消息失败:', error);
    }
  }

  /**
   * 处理音频消息
   */
  private handleAudioMessage(message: AudioFrameMessage): void {
    // 这里可以对音频消息进行特殊处理
    // 例如转换base64到ArrayBuffer等
    const audioLength = Array.isArray(message.data.audioData) ? message.data.audioData.length : (message.data.audioData as ArrayBuffer).byteLength;
    console.log('收到音频消息，长度:', audioLength);
  }

  /**
   * 处理文本消息
   */
  private handleTextMessage(message: TextMessage): void {
    // 这里可以对文本消息进行特殊处理
    console.log(`收到文本消息 [${message.data.role}]: ${message.data.content}`);
  }

  /**
   * 处理状态消息
   */
  private handleStatusMessage(message: StatusMessage): void {
    // 这里可以对状态消息进行特殊处理
    console.log(`状态更新: ${message.data.code} - ${message.data.message}`);
  }

  /**
   * 尝试重连
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.stopReconnectTimer();
      
      this.reconnectTimer = setTimeout(() => {
        this.reconnectAttempts++;
        console.log(`尝试重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
        this.connect();
      }, this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1)); // 指数退避
    } else {
      console.error('达到最大重连次数，停止重连');
    }
  }

  /**
   * 停止重连定时器
   */
  private stopReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * 发送队列中的消息
   */
  private flushMessageQueue(): void {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      this.send(message);
    }
  }

  /**
   * 获取连接状态
   */
  getReadyState(): number {
    return this.ws ? this.ws.readyState : WebSocket.CLOSED;
  }

  /**
   * 检查是否已连接
   */
  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}
