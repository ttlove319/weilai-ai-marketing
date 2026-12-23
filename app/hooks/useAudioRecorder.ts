"use client";

import { useState, useRef, useCallback, useImperativeHandle, useEffect } from 'react';
import { initAudioContext, checkMicPermission } from '../utils/audioUtils';

export interface AudioRecorderProps {
  onAudioData?: (data: ArrayBuffer) => void;
  sampleRate?: number;
  bufferSize?: number;
}

export interface AudioRecorderReturn {
  isRecording: boolean;
  startRecording: () => Promise<boolean>;
  stopRecording: () => void;
  requestPermission: () => Promise<boolean>;
}

export default function useAudioRecorder({
  onAudioData,
  sampleRate = 16000,
  bufferSize = 4096
}: AudioRecorderProps = {}): AudioRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const microphoneRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const dataArrayRef = useRef<Float32Array | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // 初始化音频处理节点
  const setupAudioNodes = useCallback(() => {
    if (!audioContextRef.current || !mediaStreamRef.current) return false;

    try {
      // 创建分析器节点
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 2048;
      
      // 获取数据数组
      const bufferLength = analyserRef.current.frequencyBinCount;
      dataArrayRef.current = new Float32Array(bufferLength) as Float32Array<ArrayBuffer>;
      
      // 创建麦克风源节点
      microphoneRef.current = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
      
      // 创建脚本处理器节点
      scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(bufferSize, 1, 1);
      
      // 连接节点
      microphoneRef.current.connect(analyserRef.current);
      analyserRef.current.connect(scriptProcessorRef.current);
      scriptProcessorRef.current.connect(audioContextRef.current.destination);
      
      // 处理音频数据
      scriptProcessorRef.current.onaudioprocess = () => {
        if (!analyserRef.current || !dataArrayRef.current || !isRecording) return;
        
        analyserRef.current.getFloatTimeDomainData(dataArrayRef.current as unknown as Float32Array<ArrayBuffer>);
        
        // 创建PCM数据的副本并转换为ArrayBuffer
        const audioBuffer = new ArrayBuffer(dataArrayRef.current.length * 2);
        const audioDataView = new DataView(audioBuffer);
        
        // 将Float32转换为Int16 (PCM 16位)
        for (let i = 0; i < dataArrayRef.current.length; i++) {
          const sample = Math.max(-1, Math.min(1, dataArrayRef.current[i]));
          const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
          audioDataView.setInt16(i * 2, intSample, true);
        }
        
        // 回调音频数据
        if (onAudioData) {
          onAudioData(audioBuffer);
        }
      };
      
      return true;
    } catch (error) {
      console.error('设置音频节点失败:', error);
      return false;
    }
  }, [isRecording, onAudioData, bufferSize]);

  // 清理音频节点
  const cleanupAudioNodes = useCallback(() => {
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    
    if (microphoneRef.current) {
      microphoneRef.current.disconnect();
      microphoneRef.current = null;
    }
    
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // 请求麦克风权限
  const requestPermission = useCallback(async () => {
    return await checkMicPermission();
  }, []);

  // 停止录音 (Moved before startRecording to avoid hoisting issues)
  const stopRecording = useCallback(() => {
    // Note: We don't check isRecording here to ensure cleanup happens even if state is out of sync
    // if (!isRecording) return;
    
    setIsRecording(false);
    cleanupAudioNodes();
    
    // 停止媒体流
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => {
        track.stop();
      });
      mediaStreamRef.current = null;
    }
  }, [cleanupAudioNodes]);

  // 开始录音
  const startRecording = useCallback(async () => {
    try {
      // 检查权限
      const hasPermission = await requestPermission();
      if (!hasPermission) {
        console.error('没有麦克风权限');
        return false;
      }
      
      // 初始化音频上下文
      if (!audioContextRef.current) {
        const context = initAudioContext();
        if (!context) {
          console.error('无法创建音频上下文');
          return false;
        }
        audioContextRef.current = context;
      }
      
      // 如果上下文被暂停，则恢复
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }
      
      // 获取麦克风输入
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: sampleRate
        }
      });
      
      mediaStreamRef.current = stream;
      
      // 设置音频节点
      if (!setupAudioNodes()) {
        console.error('设置音频节点失败');
        stopRecording();
        return false;
      }
      
      setIsRecording(true);
      
      return true;
    } catch (error) {
      console.error('开始录音失败:', error);
      return false;
    }
  }, [requestPermission, setupAudioNodes, sampleRate, stopRecording]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupAudioNodes();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [cleanupAudioNodes]);

  return {
    isRecording,
    startRecording,
    stopRecording,
    requestPermission
  };
}
