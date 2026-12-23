
'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import useAudioRecorder from './useAudioRecorder';

export default function useDoubaoSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const audioChunksRef = useRef<ArrayBuffer[]>([]);
  const { startRecording, stopRecording: stopAudioRecording, isRecording } = useAudioRecorder({
    onAudioData: (data) => {
      audioChunksRef.current.push(data);
    }
  });

  const startListening = useCallback(async () => {
    setError(null);
    setTranscript('');
    setInterimTranscript('');
    audioChunksRef.current = [];
    
    try {
      const started = await startRecording();
      if (started) {
        setIsListening(true);
        setInterimTranscript('正在聆听...');
      } else {
        setError('无法启动麦克风');
      }
    } catch (e) {
      console.error('Start listening failed:', e);
      setError('启动失败');
    }
  }, [startRecording]);

  const stopListening = useCallback(async () => {
    if (!isListening) return;

    stopAudioRecording();
    setIsListening(false);
    setInterimTranscript('正在处理...');

    // Process audio
    try {
      const blob = new Blob(audioChunksRef.current, { type: 'audio/pcm' }); // Note: Backend expects raw or wav, simplistic here
      
      // Since our backend mock/implementation might expect a File or specific format
      // Let's create a WAV file from the chunks if possible, or just send the blob
      // For simplicity, we send the blob and let the backend handle (or mock) it.
      
      const formData = new FormData();
      formData.append('audio', blob, 'recording.pcm');
      formData.append('format', 'pcm');
      formData.append('sampleRate', '16000');

      const response = await fetch('/api/doubao/voice/asr', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        let errorMsg = response.statusText;
        try {
            const errData = await response.json();
            errorMsg = errData.error || errData.message || response.statusText;
        } catch (e) {
            // Ignore json parse error
        }
        throw new Error(`ASR API Error: ${errorMsg}`);
      }

      const data = await response.json();
      if (data.text) {
        setTranscript(data.text);
      } else {
        setError('未识别到语音');
      }
    } catch (e) {
      console.error('Speech recognition failed:', e);
      setError('识别失败');
    } finally {
      setInterimTranscript('');
    }
  }, [isListening, stopAudioRecording]);

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    isSupported: true // Backend ASR is always supported if internet exists
  };
}
