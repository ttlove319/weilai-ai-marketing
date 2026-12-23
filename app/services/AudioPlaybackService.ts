"use client";

import { pcmToFloat32 } from '../utils/audioUtils';

export interface PlaybackConfig {
  sampleRate: number;
  channels: number;
  bufferSize?: number;
}

export class AudioPlaybackService {
  private audioContext: AudioContext | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private isInitialized: boolean = false;
  private isPlaying: boolean = false;
  private audioQueue: Float32Array[] = [];
  private config: PlaybackConfig;
  private bufferIndex: number = 0;
  private onEndedCallback: (() => void) | null = null;

  constructor(config: PlaybackConfig) {
    this.config = {
      sampleRate: config.sampleRate,
      channels: config.channels,
      bufferSize: config.bufferSize || 1024,
    };
  }

  async initialize(): Promise<boolean> {
    try {
      // 创建音频上下文
      this.audioContext = new window.AudioContext({
        sampleRate: this.config.sampleRate,
      });

      // 创建增益节点
      this.gainNode = this.audioContext.createGain();
      this.gainNode.gain.value = 1.0;

      // 创建脚本处理器
      this.scriptProcessor = this.audioContext.createScriptProcessor(
        this.config.bufferSize,
        0, // 输入通道数（0表示不需要输入）
        this.config.channels // 输出通道数
      );

      // 设置音频处理回调
      this.scriptProcessor.onaudioprocess = (event) => {
        this.processAudio(event);
      };

      // 连接音频节点
      this.scriptProcessor.connect(this.gainNode);
      this.gainNode.connect(this.audioContext.destination);

      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('初始化音频播放服务失败:', error);
      return false;
    }
  }

  // 处理音频数据
  private processAudio(event: AudioProcessingEvent): void {
    // 如果没有音频队列或未播放，则填充静默
    if (this.audioQueue.length === 0 || !this.isPlaying) {
      for (let channel = 0; channel < this.config.channels; channel++) {
        const outputBuffer = event.outputBuffer.getChannelData(channel);
        outputBuffer.fill(0);
      }
      return;
    }

    // 从队列中获取音频数据
    const outputBuffer = event.outputBuffer.getChannelData(0);
    let bufferFilled = 0;

    while (bufferFilled < outputBuffer.length && this.audioQueue.length > 0) {
      const currentBuffer = this.audioQueue[0];
      const remainingInCurrentBuffer = currentBuffer.length - this.bufferIndex;
      const remainingInOutputBuffer = outputBuffer.length - bufferFilled;
      const copyLength = Math.min(remainingInCurrentBuffer, remainingInOutputBuffer);

      // 复制音频数据到输出缓冲区
      for (let i = 0; i < copyLength; i++) {
        outputBuffer[bufferFilled + i] = currentBuffer[this.bufferIndex + i];
        
        // 为多通道设置相同的数据
        for (let channel = 1; channel < this.config.channels; channel++) {
          const channelData = event.outputBuffer.getChannelData(channel);
          channelData[bufferFilled + i] = currentBuffer[this.bufferIndex + i];
        }
      }

      bufferFilled += copyLength;
      this.bufferIndex += copyLength;

      // 如果当前缓冲区已处理完，从队列中移除
      if (this.bufferIndex >= currentBuffer.length) {
        this.audioQueue.shift();
        this.bufferIndex = 0;
      }
    }

    // 如果缓冲区还有剩余空间，填充静默
    if (bufferFilled < outputBuffer.length) {
      for (let i = bufferFilled; i < outputBuffer.length; i++) {
        outputBuffer[i] = 0;
        
        // 为多通道设置相同的数据
        for (let channel = 1; channel < this.config.channels; channel++) {
          const channelData = event.outputBuffer.getChannelData(channel);
          channelData[i] = 0;
        }
      }
    }

    // 如果队列已空且不在播放状态，触发结束回调
    if (this.audioQueue.length === 0 && !this.isPlaying && this.onEndedCallback) {
      this.onEndedCallback();
    }
  }

  // 开始播放
  async start(): Promise<boolean> {
    try {
      if (!this.isInitialized) {
        const success = await this.initialize();
        if (!success) return false;
      }

      if (this.audioContext && this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      this.isPlaying = true;
      return true;
    } catch (error) {
      console.error('开始播放失败:', error);
      return false;
    }
  }

  // 暂停播放
  pause(): void {
    this.isPlaying = false;
  }

  // 停止播放
  stop(): void {
    this.isPlaying = false;
    this.clearQueue();
    
    if (this.onEndedCallback) {
      this.onEndedCallback();
    }
  }

  // 设置音量
  setVolume(volume: number): void {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    if (this.gainNode) {
      this.gainNode.gain.value = clampedVolume;
    }
  }

  // 播放完整的PCM数据
  async playPCM(pcmData: Int16Array | number[]): Promise<boolean> {
    try {
      if (!this.isInitialized) {
        const success = await this.initialize();
        if (!success) return false;
      }

      // 转换为Int16Array（如果需要）
      const pcmArray = Array.isArray(pcmData) ? new Int16Array(pcmData) : pcmData;
      
      // 转换PCM到Float32
      const floatData = pcmToFloat32(pcmArray);
      
      // 创建AudioBuffer
      const audioBuffer = this.audioContext!.createBuffer(
        this.config.channels,
        floatData.length,
        this.config.sampleRate
      );
      
      // 填充数据
      for (let channel = 0; channel < this.config.channels; channel++) {
        const channelData = audioBuffer.getChannelData(channel);
        channelData.set(floatData);
      }
      
      // 停止当前播放
      this.stop();
      
      // 创建并配置音频源
      this.source = this.audioContext!.createBufferSource();
      this.source.buffer = audioBuffer;
      this.source.connect(this.gainNode!);
      
      // 设置结束事件
      this.source.onended = () => {
        this.isPlaying = false;
        if (this.onEndedCallback) {
          this.onEndedCallback();
        }
      };
      
      // 开始播放
      this.source.start();
      this.isPlaying = true;
      
      return true;
    } catch (error) {
      console.error('播放PCM数据失败:', error);
      return false;
    }
  }

  // 添加音频数据到队列（用于流式播放）
  async queueAudioData(pcmData: Int16Array | number[] | Float32Array): Promise<void> {
    try {
      if (!this.isInitialized) {
        const success = await this.initialize();
        if (!success) throw new Error('无法初始化音频播放服务');
      }

      // 确保音频上下文正在运行
      if (this.audioContext && this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // 转换数据到Float32Array
      let floatData: Float32Array;
      
      if (pcmData instanceof Float32Array) {
        // 已经是Float32Array
        floatData = pcmData;
      } else {
        // 转换为Int16Array（如果需要）
        const pcmArray = Array.isArray(pcmData) ? new Int16Array(pcmData) : pcmData;
        // 转换PCM到Float32
        floatData = pcmToFloat32(pcmArray);
      }

      // 添加到队列
      this.audioQueue.push(floatData);

      // 自动开始播放
      if (!this.isPlaying) {
        this.start();
      }
    } catch (error) {
      console.error('添加音频数据到队列失败:', error);
      throw error;
    }
  }

  // 清空音频队列
  clearQueue(): void {
    this.audioQueue = [];
    this.bufferIndex = 0;
  }

  // 获取队列中的样本数
  getQueueLength(): number {
    let totalSamples = 0;
    for (const buffer of this.audioQueue) {
      totalSamples += buffer.length;
    }
    // 减去已经处理的样本数
    if (this.audioQueue.length > 0) {
      totalSamples -= this.bufferIndex;
    }
    return totalSamples;
  }

  // 设置播放结束回调
  onEnded(callback: () => void): void {
    this.onEndedCallback = callback;
  }

  // 获取播放状态
  getState(): {
    isPlaying: boolean;
    isInitialized: boolean;
    queueLength: number;
    audioContextState: string;
  } {
    return {
      isPlaying: this.isPlaying,
      isInitialized: this.isInitialized,
      queueLength: this.getQueueLength(),
      audioContextState: this.audioContext ? this.audioContext.state : 'none'
    };
  }

  // 清理资源
  async destroy(): Promise<void> {
    this.stop();
    
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
      this.scriptProcessor.onaudioprocess = null;
      this.scriptProcessor = null;
    }
    
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
    
    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }
    
    this.isInitialized = false;
  }
}

// 创建单例实例
let playbackServiceInstance: AudioPlaybackService | null = null;

export function getPlaybackService(config: PlaybackConfig): AudioPlaybackService {
  if (!playbackServiceInstance) {
    playbackServiceInstance = new AudioPlaybackService(config);
  }
  return playbackServiceInstance;
}

// 清理单例实例
export function destroyPlaybackService(): void {
  if (playbackServiceInstance) {
    playbackServiceInstance.destroy();
    playbackServiceInstance = null;
  }
}
