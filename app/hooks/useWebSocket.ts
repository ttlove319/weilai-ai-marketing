import { useEffect, useState, useRef, useCallback, useMemo } from 'react';

export interface WebSocketState {
  isConnected: boolean;
  connectionError: Error | null;
  message: any;
  connect: () => void;
  disconnect: () => void;
  reconnect: () => void;
  sendMessage: (message: any) => boolean;
  sendBinary: (data: Uint8Array) => boolean;
  // 兼容旧接口
  isWebSocketConnected: boolean;
}

export interface WebSocketOptions {
  url?: string;
  reconnectAttempts?: number;
  reconnectDelay?: number;
  onOpen?: (event: Event) => void;
  onMessage?: (event: MessageEvent) => void;
  onClose?: (event: CloseEvent) => void;
  onError?: (event: Event) => void;
  // 开发模式下是否使用模拟连接
  useMockConnection?: boolean;
}

/**
 * WebSocket连接钩子，处理连接状态、自动重连和消息收发
 * 支持两种调用方式：
 * 1. useWebSocket(url, options)
 * 2. useWebSocket({url, options...})
 */
export default function useWebSocket(
  urlOrOptions: string | WebSocketOptions,
  options: WebSocketOptions = {}
): WebSocketState {
  // 参数合并和解析
  let url = '';
  let mergedOptions: WebSocketOptions = { ...options };
  
  if (typeof urlOrOptions === 'string') {
    url = urlOrOptions;
  } else {
    url = urlOrOptions.url || '';
    mergedOptions = { ...mergedOptions, ...urlOrOptions };
  }
  
  // 设置默认选项
  const reconnectAttempts = mergedOptions.reconnectAttempts || 5;
  const reconnectDelay = mergedOptions.reconnectDelay || 1000;
  const useMockConnection = mergedOptions.useMockConnection || false;

  // 使用 Ref 存储最新的 options，避免依赖变化导致重连
  const optionsRef = useRef(mergedOptions);
  useEffect(() => {
    optionsRef.current = mergedOptions;
  }, [mergedOptions]); // 这里的依赖可以是 mergedOptions，或者深度比较

  // 状态
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<Error | null>(null);
  const [message, setMessage] = useState<any>(null);
  
  // Refs
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectCountRef = useRef(0);
  const shouldReconnectRef = useRef(true);
  const mockConnectionRef = useRef<boolean>(false);
  const reconnectRef = useRef<() => void>(() => {});
  
  // 清除重连计时器
  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);
  
  // 模拟连接模式
  const setupMockConnection = useCallback(() => {
    mockConnectionRef.current = true;
    setIsConnected(true);
    setConnectionError(null);
    
    // 模拟onOpen事件
    setTimeout(() => {
      if (optionsRef.current.onOpen) {
        try {
          optionsRef.current.onOpen(new Event('open'));
        } catch (error) {
          // console.warn('执行onOpen回调时出错:', error);
        }
      }
    }, 100);
    
    // 注意：为避免渲染循环，在模拟模式下不再自动发送消息
    // 如果需要测试消息接收，可以通过UI手动触发
  }, []); // 不再依赖 optionsRef.current.onOpen
  
  // 连接函数
  const connect = useCallback(() => {
    // 清理之前的连接
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    
    // 重置状态
    setIsConnected(false);
    setConnectionError(null);
    mockConnectionRef.current = false;
    
    // 检查是否使用模拟连接
    if (useMockConnection) {
      setupMockConnection();
      return;
    }
    
    // 创建新连接
    try {
      // 构建完整URL
      const fullUrl = url.startsWith('ws://') || url.startsWith('wss://') 
        ? url 
        : `${window.location.protocol === 'https:' ? 'wss://' : 'ws://'}${window.location.host}${url}`;
      
      wsRef.current = new WebSocket(fullUrl);
      
      // 设置事件监听器
      wsRef.current.onopen = (event) => {
        setIsConnected(true);
        setConnectionError(null);
        reconnectCountRef.current = 0;
        
        // 调用外部提供的onOpen回调
        if (optionsRef.current.onOpen) {
          optionsRef.current.onOpen(event);
        }
      };
      
      wsRef.current.onmessage = (event) => {
        setMessage(event.data);
        
        // 调用外部提供的onMessage回调
        if (optionsRef.current.onMessage) {
          optionsRef.current.onMessage(event);
        }
      };
      
      wsRef.current.onclose = (event) => {
        setIsConnected(false);
        
        // 调用外部提供的onClose回调
        if (optionsRef.current.onClose) {
          optionsRef.current.onClose(event);
        }
        
        // 尝试重新连接
        if (shouldReconnectRef.current && !mockConnectionRef.current) {
          reconnectRef.current();
        }
      };
      
      wsRef.current.onerror = (event) => {
        const error = new Error('WebSocket连接错误');
        setConnectionError(error);
        
        // 调用外部提供的onError回调
        if (optionsRef.current.onError) {
          optionsRef.current.onError(event);
        }
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error('WebSocket连接失败');
      setConnectionError(err);
      
      // 如果连接失败且配置了使用模拟连接，则启动模拟连接
      if (process.env.NODE_ENV === 'development') {
        // console.warn('WebSocket连接失败，自动切换到模拟连接模式');
        setupMockConnection();
      }
    }
  }, [url, useMockConnection, setupMockConnection]); // 移除 options 相关依赖
  
  // 断开连接函数
  const disconnect = useCallback(() => {
    shouldReconnectRef.current = false;
    clearReconnectTimer();
    
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    
    setIsConnected(false);
    mockConnectionRef.current = false;
  }, [clearReconnectTimer]);
  
  // 重连函数
  const reconnect = useCallback(() => {
    clearReconnectTimer();
    
    // 检查是否达到最大重连次数
    if (reconnectCountRef.current < reconnectAttempts && shouldReconnectRef.current && !mockConnectionRef.current) {
      reconnectCountRef.current += 1;
      
      // 设置重连计时器
      reconnectTimerRef.current = setTimeout(() => {
        // console.log(`尝试重新连接 WebSocket (${reconnectCountRef.current}/${reconnectAttempts})...`);
        connect();
      }, reconnectDelay);
    }
  }, [reconnectAttempts, reconnectDelay, connect, clearReconnectTimer]);

  // 更新 reconnectRef
  useEffect(() => {
    reconnectRef.current = reconnect;
  }, [reconnect]);
  
  // 发送消息函数
  const sendMessage = useCallback((message: any): boolean => {
    // 如果是模拟连接，模拟消息发送和响应
    if (mockConnectionRef.current) {
      // console.log('模拟发送消息:', message);
      
      // 模拟收到响应
      setTimeout(() => {
        if (optionsRef.current.onMessage) {
          try {
            // 判断消息类型，返回相应的模拟响应
            let responseData;
            const msgContent = typeof message === 'string' ? message : JSON.stringify(message);
            
            if (msgContent.includes('connect_volcano')) {
              responseData = JSON.stringify({
                type: 'volcano_connected',
                data: { message: '已成功连接到语音引擎' }
              });
            } else {
              responseData = JSON.stringify({
                type: 'text_result',
                data: { text: '这是模拟的语音识别结果' }
              });
            }
            
            const messageEvent = new MessageEvent('message', {
              data: responseData
            });
            optionsRef.current.onMessage(messageEvent);
          } catch (error) {
            // console.warn('执行onMessage回调时出错:', error);
          }
        }
      }, 300);
      
      return true;
    }
    
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        const messageString = typeof message === 'string' ? message : JSON.stringify(message);
        wsRef.current.send(messageString);
        return true;
      } catch (error) {
        // console.error('发送WebSocket消息失败:', error);
        return false;
      }
    }
    return false;
  }, []); // 无依赖，引用 optionsRef.current
  
  // 发送二进制数据函数
  const sendBinary = useCallback((data: Uint8Array): boolean => {
    // 如果是模拟连接，模拟二进制数据发送和响应
    if (mockConnectionRef.current) {
      // console.log('模拟发送二进制数据，大小:', data.length, 'bytes');
      
      // 随机模拟收到语音识别结果
      const randomValue = Math.random();
      // 有10%的概率返回识别结果，模拟真实场景下的语音识别
      if (randomValue < 0.1) {
        setTimeout(() => {
          if (optionsRef.current.onMessage) {
            try {
              const responseData = JSON.stringify({
                type: 'text_result',
                data: { text: '正在识别您的语音...' }
              });
              
              const messageEvent = new MessageEvent('message', {
                data: responseData
              });
              optionsRef.current.onMessage(messageEvent);
            } catch (error) {
              // console.warn('执行onMessage回调时出错:', error);
            }
          }
        }, 500 + Math.random() * 1000); // 随机延迟，增加真实感
      }
      
      return true;
    }
    
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(data);
        return true;
      } catch (error) {
        // console.error('发送WebSocket二进制数据失败:', error);
        return false;
      }
    }
    return false;
  }, []); // 无依赖
  
  // 初始化连接
  useEffect(() => {
    shouldReconnectRef.current = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (url) {
      // 延迟连接，避免 Strict Mode 下的即时调用问题
      timer = setTimeout(() => {
        connect();
      }, 0);
    }
    
    // 组件卸载时清理连接
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      disconnect();
    };
  }, [url, connect, disconnect]);
  
  // 返回WebSocket状态和控制函数
  return useMemo(() => ({
    isConnected,
    connectionError,
    message,
    sendMessage,
    reconnect,
    disconnect,
    connect,
    sendBinary,
    isWebSocketConnected: isConnected // 兼容旧接口
  }), [isConnected, connectionError, message, sendMessage, reconnect, disconnect, connect, sendBinary]);
}
