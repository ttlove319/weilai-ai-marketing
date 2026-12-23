"use client";

import { floatTo16BitPCM, arrayBufferToBase64 } from '../utils/audioUtils';

export interface AudioFrame {
  data: ArrayBuffer;
  timestamp: number;
  sequenceId: number;
}

export interface AudioEncodeOptions {
  sampleRate: number;
  channels: number;
  bitDepth: number;
}

export class AudioService {
  private sequenceId = 0;
  private frameQueue: AudioFrame[] = [];
  private isProcessing = false;
  private readonly maxQueueSize = 100;

  constructor() {
    // 初始化音频服务
  }

  /**
   * 处理音频帧
   */
  processAudioFrame(data: ArrayBuffer): AudioFrame {
    const frame: AudioFrame = {
      data,
      timestamp: Date.now(),
      sequenceId: this.sequenceId++
    };

    // 添加到队列
    if (this.frameQueue.length < this.maxQueueSize) {
      this.frameQueue.push(frame);
    } else {
      console.warn('音频帧队列已满，丢弃最旧的帧');
      this.frameQueue.shift();
      this.frameQueue.push(frame);
    }

    return frame;
  }

  /**
   * 将音频数据转换为发送格式
   */
  prepareAudioDataForTransmission(data: ArrayBuffer): string {
    try {
      // 将ArrayBuffer转换为Base64以便在JSON中传输
      return arrayBufferToBase64(data);
    } catch (error) {
      console.error('准备音频数据失败:', error);
      throw error;
    }
  }

  /**
   * 从队列中获取最新的音频帧
   */
  getLatestFrame(): AudioFrame | null {
    return this.frameQueue.length > 0 
      ? this.frameQueue[this.frameQueue.length - 1] 
      : null;
  }

  /**
   * 清空音频帧队列
   */
  clearQueue(): void {
    this.frameQueue = [];
  }

  /**
   * 开始处理队列中的音频帧
   */
  startProcessing(callback: (frame: AudioFrame) => void): void {
    if (this.isProcessing) return;

    this.isProcessing = true;
    
    const processNext = () => {
      if (!this.isProcessing) return;

      if (this.frameQueue.length > 0) {
        const frame = this.frameQueue.shift()!;
        callback(frame);
      }

      // 使用setTimeout避免阻塞主线程
      setTimeout(processNext, 50);
    };

    processNext();
  }

  /**
   * 停止处理音频帧
   */
  stopProcessing(): void {
    this.isProcessing = false;
  }

  /**
   * 获取队列状态
   */
  getQueueStatus(): { size: number; maxSize: number } {
    return {
      size: this.frameQueue.length,
      maxSize: this.maxQueueSize
    };
  }
}

// 导出单例实例
export const audioService = new AudioService();
