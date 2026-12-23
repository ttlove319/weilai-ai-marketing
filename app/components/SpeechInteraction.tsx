"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, MessageSquare, Volume2, VolumeX, Loader2 } from 'lucide-react';

interface SpeechInteractionProps {
  apiEndpoint?: string;
}

export default function SpeechInteraction({ apiEndpoint = '/api/speech' }: SpeechInteractionProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [transcript, setTranscript] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  // 音频相关的引用
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  
  // 连接WebSocket
  const connectWebSocket = useCallback(async () => {
    try {
      // 获取WebSocket URL (从后端API获取)
      const response = await fetch(apiEndpoint + '/token');
      const { wsUrl } = await response.json();
      
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onopen = () => {
        setIsConnected(true);
        // console.log('WebSocket连接已建立');
      };
      
      wsRef.current.onmessage = (event) => {
        // 处理收到的消息
        handleWebSocketMessage(event);
      };
      
      wsRef.current.onclose = () => {
        setIsConnected(false);
        // console.log('WebSocket连接已关闭');
      };
      
      wsRef.current.onerror = (error) => {
        // console.error('WebSocket错误:', error);
        setIsConnected(false);
      };
    } catch (error) {
      // console.error('连接WebSocket失败:', error);
    }
  }, [apiEndpoint]);
  
  // 处理WebSocket消息
  const handleWebSocketMessage = useCallback((event: MessageEvent) => {
    try {
      const data = JSON.parse(event.data);
      
      switch (data.type) {
        case 'text':
          setTranscript(prev => [...prev, `AI: ${data.content}`]);
          setIsLoading(false);
          break;
        case 'audio':
          // 处理音频数据并播放
          playAudioFromData(data.audioData);
          break;
        case 'error':
          // console.error('服务端错误:', data.message);
          setIsLoading(false);
          break;
        default:
          // console.log('未知消息类型:', data.type);
      }
    } catch (error) {
      // console.error('解析WebSocket消息失败:', error);
    }
  }, []);
  
  // 初始化音频上下文
  const initAudioContext = useCallback(async () => {
    try {
      audioContextRef.current = new window.AudioContext();
    } catch (error) {
      // console.error('初始化音频上下文失败:', error);
    }
  }, []);
  
  // 开始录音
  const startRecording = useCallback(async () => {
    try {
      if (!audioContextRef.current) {
        await initAudioContext();
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }});
      
      // 重置
      audioChunksRef.current = [];
      
      // 创建MediaRecorder实例
      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorderRef.current.onstop = () => {
        // 录音停止时的处理
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm;codecs=opus' });
        sendAudioToServer(audioBlob);
        
        // 停止所有轨道
        stream.getTracks().forEach(track => track.stop());
      };
      
      // 开始录音
      mediaRecorderRef.current.start(1000); // 每秒发送一次数据
      setIsRecording(true);
      setTranscript(prev => [...prev, '你: [正在录音...]']);
      
    } catch (error) {
      // console.error('开始录音失败:', error);
      alert('无法访问麦克风，请检查权限设置');
    }
  }, [initAudioContext]);
  
  // 停止录音
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsLoading(true);
    }
  }, []);
  
  // 发送音频到服务器
  const sendAudioToServer = useCallback((audioBlob: Blob) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      // console.error('WebSocket未连接');
      setIsLoading(false);
      return;
    }
    
    const reader = new FileReader();
    reader.onload = () => {
      const audioData = reader.result as ArrayBuffer;
      wsRef.current?.send(JSON.stringify({
        type: 'audio',
        data: Array.from(new Uint8Array(audioData))
      }));
    };
    reader.readAsArrayBuffer(audioBlob);
  }, []);
  
  // 播放音频
  const playAudioFromData = useCallback(async (audioData: number[]) => {
    if (!audioContextRef.current) return;
    
    try {
      setIsPlaying(true);
      
      const audioBuffer = await audioContextRef.current.decodeAudioData(
        new ArrayBuffer(audioData.length)
      );
      
      const channelData = audioBuffer.getChannelData(0);
      audioData.forEach((value, index) => {
        channelData[index] = value / 128 - 1; // 转换为-1到1的范围
      });
      
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => setIsPlaying(false);
      source.start(0);
      
    } catch (error) {
      // console.error('播放音频失败:', error);
      setIsPlaying(false);
    }
  }, []);
  
  // 切换录音状态
  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);
  
  // 组件挂载时初始化
  useEffect(() => {
    // 初始化WebSocket连接
    connectWebSocket();
    
    // 清理函数
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, [connectWebSocket]);
  
  return (
    <div className="w-full max-w-3xl mx-auto p-6 bg-black/50 backdrop-blur-lg rounded-2xl border border-white/10">
      <h2 className="text-2xl font-bold mb-6 text-center text-white">
        实时语音交互
      </h2>
      
      {/* 连接状态指示器 */}
      <div className="flex items-center justify-center mb-4 gap-2">
        <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
        <span className="text-sm text-gray-400">
          {isConnected ? '已连接到语音服务' : '正在连接...'}
        </span>
      </div>
      
      {/* 对话记录 */}
      <div className="mb-6 h-64 overflow-y-auto p-4 bg-black/30 rounded-lg">
        {transcript.length === 0 ? (
          <div className="text-center text-gray-500">开始对话，点击麦克风图标</div>
        ) : (
          transcript.map((message, index) => (
            <div key={index} className={`mb-3 ${message.startsWith('你:') ? 'text-blue-400' : 'text-green-400'}`}>
              {message}
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex items-center text-gray-400">
            <Loader2 className="w-4 h-4 mr-2 animate-spin" /> AI正在回复...
          </div>
        )}
      </div>
      
      {/* 控制按钮 */}
      <div className="flex items-center justify-center gap-6">
        <button
          onClick={toggleRecording}
          disabled={!isConnected || isLoading}
          className={`w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg ${isRecording
            ? 'bg-red-500 hover:bg-red-600 scale-110'
            : 'bg-purple-600 hover:bg-purple-700'}
            ${!isConnected || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          aria-label={isRecording ? "停止录音" : "开始录音"}
        >
          {isRecording ? <MicOff size={24} color="white" /> : <Mic size={24} color="white" />}
        </button>
        
        <button
          className="p-3 rounded-full bg-gray-800 hover:bg-gray-700 transition-colors"
          aria-label="发送文本消息"
        >
          <MessageSquare size={20} color="white" />
        </button>
        
        <button
          className="p-3 rounded-full bg-gray-800 hover:bg-gray-700 transition-colors"
          aria-label="调整音量"
        >
          {isPlaying ? <Volume2 size={20} color="white" /> : <VolumeX size={20} color="white" />}
        </button>
      </div>
    </div>
  );
}
