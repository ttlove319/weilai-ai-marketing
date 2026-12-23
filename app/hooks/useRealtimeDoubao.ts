'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { getDoubaoVoiceApiClient, RealtimeVoiceStatus } from '../services/doubaoVoiceApi';
import useAudioRecorder from './useAudioRecorder';

export default function useRealtimeDoubao() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [status, setStatus] = useState<RealtimeVoiceStatus>(RealtimeVoiceStatus.IDLE);
  const [error, setError] = useState<string | null>(null);

  const clientRef = useRef(getDoubaoVoiceApiClient({
    useMockConnection: false // Set to true if you want to force mock
  }));

  const { startRecording, stopRecording, isRecording } = useAudioRecorder({
    onAudioData: (data) => {
      // Send audio data to Doubao Client
      if (clientRef.current.getStatus() === RealtimeVoiceStatus.CONNECTED || 
          clientRef.current.getStatus() === RealtimeVoiceStatus.RECOGNIZING ||
          clientRef.current.getStatus() === RealtimeVoiceStatus.SPEAKING) {
        clientRef.current.sendAudioData(data);
      }
    }
  });

  useEffect(() => {
    const client = clientRef.current;

    const handleStatusChange = (newStatus: RealtimeVoiceStatus) => {
      setStatus(newStatus);
      if (newStatus === RealtimeVoiceStatus.CONNECTED) {
        setIsListening(true);
      } else if (newStatus === RealtimeVoiceStatus.CLOSED || newStatus === RealtimeVoiceStatus.IDLE) {
        setIsListening(false);
      }
    };

    const handleTextReceived = (text: string) => {
      // Doubao sends final text or incremental text?
      // Assuming it sends the current utterance text.
      // If it's a stream of partials, we might update interim.
      // If it's final, we update transcript.
      // Based on DoubaoVoiceApi.ts mock: it sends "randomText" which seems final.
      // In real scenario, we might need to distinguish.
      // For now, let's treat received text as final/accumulating if it's new.
      setTranscript(text);
      setInterimTranscript(''); // Clear interim
    };

    const handleError = (err: Error) => {
      setError(err.message);
      setIsListening(false);
    };

    client.on('statusChange', handleStatusChange);
    client.on('textReceived', handleTextReceived);
    client.on('error', handleError);

    return () => {
      client.removeListener('statusChange', handleStatusChange);
      client.removeListener('textReceived', handleTextReceived);
      client.removeListener('error', handleError);
      // Ensure we disconnect on unmount
      client.disconnect();
    };
  }, []);

  const startListening = useCallback(async () => {
    setError(null);
    setTranscript('');
    setInterimTranscript('正在连接...');
    
    try {
      // 1. Connect WS
      await clientRef.current.connect();
      
      // 2. Start Mic
      const micStarted = await startRecording();
      if (!micStarted) {
        setError('麦克风启动失败');
        clientRef.current.disconnect();
        return;
      }
      
      setInterimTranscript('正在聆听...');
    } catch (e: any) {
      console.error('Start listening failed:', e);
      setError(e.message || '启动失败');
      setInterimTranscript('');
    }
  }, [startRecording]);

  const stopListening = useCallback(() => {
    stopRecording();
    clientRef.current.stopRecognition();
    // We might keep the connection open or close it. 
    // To save resources/costs, maybe close it or just stop sending audio.
    // For now, let's disconnect to be safe and clean.
    clientRef.current.disconnect();
    setIsListening(false);
    setInterimTranscript('');
  }, [stopRecording]);

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    status,
    startListening,
    stopListening,
    isSupported: true
  };
}
