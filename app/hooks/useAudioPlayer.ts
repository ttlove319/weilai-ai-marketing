"use client";

import { useState, useRef, useCallback, useEffect } from 'react';
import { initAudioContext, base64ToArrayBuffer, pcmToFloat32 } from '../utils/audioUtils';

export interface AudioPlayerOptions {
  sampleRate?: number;
  channels?: number;
}

export interface AudioPlayerReturn {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playAudio: (audioData: ArrayBuffer | number[] | string) => Promise<void>;
  playPCM: (pcmData: Int16Array | number[], sampleRate?: number) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  setVolume: (volume: number) => void;
  audioContext: AudioContext | null;
}

export default function useAudioPlayer({
  sampleRate = 16000,
  channels = 1
}: AudioPlayerOptions = {}): AudioPlayerReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1.0);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const bufferSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef(0);
  const pauseTimeRef = useRef(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  
  // 初始化音频上下文
  const initContext = useCallback(() => {
    if (!audioContextRef.current) {
      const context = initAudioContext();
      if (!context) {
        console.error('无法创建音频上下文');
        return false;
      }
      
      audioContextRef.current = context;
      
      // 创建增益节点
      gainNodeRef.current = audioContextRef.current.createGain();
      gainNodeRef.current.gain.value = volume;
      
      // 连接到目标
      gainNodeRef.current.connect(audioContextRef.current.destination);
    }
    
    // 如果上下文被暂停，则恢复
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    
    return true;
  }, [volume]);
  
  // 更新定时器
  const updateTimer = useCallback(() => {
    if (!audioContextRef.current || !isPlaying) return;
    
    const elapsed = audioContextRef.current.currentTime - startTimeRef.current + pauseTimeRef.current;
    setCurrentTime(elapsed);
    
    // 检查是否播放完毕
    if (elapsed >= duration) {
      setIsPlaying(false);
      setCurrentTime(0);
      pauseTimeRef.current = 0;
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [isPlaying, duration]);
  
  // 开始定时器
  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = setInterval(updateTimer, 100); // 每100ms更新一次
  }, [updateTimer]);
  
  // 停止定时器
  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);
  
  // 清理当前的音频源
  const cleanupSource = useCallback(() => {
    if (bufferSourceRef.current) {
      try {
        bufferSourceRef.current.stop(0);
      } catch (e) {
        // 忽略已停止的错误
      }
      bufferSourceRef.current.disconnect();
      bufferSourceRef.current = null;
    }
  }, []);
  
  // 播放音频数据
  const playAudio = useCallback(async (audioData: ArrayBuffer | number[] | string) => {
    try {
      // 确保音频上下文已初始化
      if (!initContext()) {
        throw new Error('无法初始化音频上下文');
      }
      
      // 清理之前的播放
      cleanupSource();
      stopTimer();
      
      // 准备音频数据
      let arrayBuffer: ArrayBuffer;
      if (typeof audioData === 'string') {
        // Base64编码
        arrayBuffer = base64ToArrayBuffer(audioData);
      } else if (Array.isArray(audioData)) {
        // 数字数组
        arrayBuffer = new ArrayBuffer(audioData.length * 2);
        const view = new DataView(arrayBuffer);
        audioData.forEach((value, index) => {
          view.setInt16(index * 2, value, true);
        });
      } else {
        // 已经是ArrayBuffer
        arrayBuffer = audioData;
      }
      
      // 解码音频数据
      const decodedBuffer = await audioContextRef.current!.decodeAudioData(arrayBuffer);
      
      // 创建音频源
      bufferSourceRef.current = audioContextRef.current!.createBufferSource();
      bufferSourceRef.current.buffer = decodedBuffer;
      bufferSourceRef.current.connect(gainNodeRef.current!);
      
      // 设置事件处理
      bufferSourceRef.current.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
        pauseTimeRef.current = 0;
        stopTimer();
      };
      
      // 开始播放
      bufferSourceRef.current.start(0);
      
      // 更新状态
      setIsPlaying(true);
      setDuration(decodedBuffer.duration);
      startTimeRef.current = audioContextRef.current!.currentTime;
      pauseTimeRef.current = 0;
      setCurrentTime(0);
      
      // 开始定时器
      startTimer();
      
    } catch (error) {
      console.error('播放音频失败:', error);
      setIsPlaying(false);
      throw error;
    }
  }, [initContext, cleanupSource, stopTimer, startTimer]);
  
  // 播放PCM数据
  const playPCM = useCallback(async (pcmData: Int16Array | number[], customSampleRate?: number) => {
    try {
      // 确保音频上下文已初始化
      if (!initContext()) {
        throw new Error('无法初始化音频上下文');
      }
      
      // 清理之前的播放
      cleanupSource();
      stopTimer();
      
      const targetSampleRate = customSampleRate || sampleRate;
      
      // 转换为Int16Array
      const pcmArray = Array.isArray(pcmData) 
        ? new Int16Array(pcmData) 
        : pcmData;
      
      // 转换PCM到Float32
      const floatData = pcmToFloat32(pcmArray);
      
      // 创建AudioBuffer
      const audioBuffer = audioContextRef.current!.createBuffer(
        channels,
        floatData.length,
        targetSampleRate
      );
      
      // 填充数据到通道
      const channelData = audioBuffer.getChannelData(0);
      channelData.set(floatData);
      
      // 创建音频源
      bufferSourceRef.current = audioContextRef.current!.createBufferSource();
      bufferSourceRef.current.buffer = audioBuffer;
      bufferSourceRef.current.connect(gainNodeRef.current!);
      
      // 设置事件处理
      bufferSourceRef.current.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
        pauseTimeRef.current = 0;
        stopTimer();
      };
      
      // 开始播放
      bufferSourceRef.current.start(0);
      
      // 更新状态
      setIsPlaying(true);
      setDuration(audioBuffer.duration);
      startTimeRef.current = audioContextRef.current!.currentTime;
      pauseTimeRef.current = 0;
      setCurrentTime(0);
      
      // 开始定时器
      startTimer();
      
    } catch (error) {
      console.error('播放PCM数据失败:', error);
      setIsPlaying(false);
      throw error;
    }
  }, [initContext, cleanupSource, stopTimer, startTimer, sampleRate, channels]);
  
  // 暂停播放
  const pause = useCallback(() => {
    if (!isPlaying || !audioContextRef.current || !bufferSourceRef.current) return;
    
    try {
      // 计算已经播放的时间
      pauseTimeRef.current = audioContextRef.current.currentTime - startTimeRef.current + pauseTimeRef.current;
      
      // 停止当前播放
      cleanupSource();
      
      // 更新状态
      setIsPlaying(false);
      stopTimer();
      
    } catch (error) {
      console.error('暂停播放失败:', error);
    }
  }, [isPlaying, cleanupSource, stopTimer]);
  
  // 恢复播放
  const resume = useCallback(async () => {
    if (isPlaying || !audioContextRef.current || pauseTimeRef.current === 0) return;
    
    try {
      // 这里需要重新加载音频数据才能恢复播放
      // 实际应用中可能需要缓存原始音频数据
      console.warn('恢复播放需要原始音频数据，请重新调用playAudio');
      
    } catch (error) {
      console.error('恢复播放失败:', error);
    }
  }, [isPlaying]);
  
  // 停止播放
  const stop = useCallback(() => {
    cleanupSource();
    stopTimer();
    
    // 更新状态
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    pauseTimeRef.current = 0;
  }, [cleanupSource, stopTimer]);
  
  // 设置音量
  const setVolumeLevel = useCallback((newVolume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, newVolume));
    setVolume(clampedVolume);
    
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = clampedVolume;
    }
  }, []);
  
  // 组件卸载时清理
  useEffect(() => {
    return () => {
      stopTimer();
      cleanupSource();
      
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [stopTimer, cleanupSource]);
  
  return {
    isPlaying,
    currentTime,
    duration,
    volume,
    playAudio,
    playPCM,
    pause,
    resume,
    stop,
    setVolume: setVolumeLevel,
    audioContext: audioContextRef.current
  };
}
