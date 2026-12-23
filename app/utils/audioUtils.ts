// 音频处理工具类

/**
 * 将Float32Array音频数据转换为Int16Array (PCM格式)
 */
export function floatTo16BitPCM(input: Float32Array): Int16Array {
  const output = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const sample = Math.max(-1, Math.min(1, input[i]));
    output[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
  }
  return output;
}

/**
 * 将Int16Array (PCM格式)转换为Float32Array
 */
export function pcmToFloat32(input: Int16Array): Float32Array {
  const output = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    output[i] = input[i] / 0x8000; // 归一化到 -1 到 1 范围
  }
  return output;
}

/**
 * 将ArrayBuffer转换为Base64编码字符串
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  
  return window.btoa(binary);
}

/**
 * 将Base64编码字符串转换为ArrayBuffer
 */
export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  return bytes.buffer;
}

/**
 * 将AudioBuffer转换为WAV格式的Blob
 */
export function audioBufferToWav(audioBuffer: AudioBuffer): Blob {
  const numberOfChannels = audioBuffer.numberOfChannels;
  const format = 1; // PCM格式
  const sampleRate = audioBuffer.sampleRate;
  const bitDepth = 16;
  const byteRate = (sampleRate * numberOfChannels * bitDepth) / 8;
  const blockAlign = (numberOfChannels * bitDepth) / 8;
  
  // 创建WAV头部
  const arrayBuffer = new ArrayBuffer(44 + audioBuffer.length * 2);
  const view = new DataView(arrayBuffer);
  
  // RIFF标识符
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + audioBuffer.length * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  
  view.setUint32(16, 16, true); // 子块1大小
  view.setUint16(20, format, true); // 音频格式
  view.setUint16(22, numberOfChannels, true); // 通道数
  view.setUint32(24, sampleRate, true); // 采样率
  view.setUint32(28, byteRate, true); // 字节率
  view.setUint16(32, blockAlign, true); // 块对齐
  view.setUint16(34, bitDepth, true); // 采样位数
  
  writeString(view, 36, 'data');
  view.setUint32(40, audioBuffer.length * 2, true);
  
  // 写入PCM数据
  let offset = 44;
  const volume = 1;
  
  for (let i = 0; i < audioBuffer.length; i++) {
    for (let channel = 0; channel < numberOfChannels; channel++) {
      const sample = audioBuffer.getChannelData(channel)[i] * volume;
      const intSample = Math.max(-1, Math.min(1, sample)) < 0 ? 
        sample * 0x8000 : sample * 0x7FFF;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }
  
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string): void {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

/**
 * 初始化音频上下文，处理浏览器兼容性
 */
export function initAudioContext(): AudioContext | null {
  try {
    const AudioContext = window.AudioContext;
    return new AudioContext();
  } catch (e) {
    console.error('Web Audio API不受支持', e);
    return null;
  }
}

/**
 * 检查麦克风权限
 */
export async function checkMicPermission(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(track => track.stop());
    return true;
  } catch (err) {
    console.error('麦克风权限被拒绝', err);
    return false;
  }
}
