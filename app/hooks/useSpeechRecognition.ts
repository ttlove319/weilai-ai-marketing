'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

// Browser Speech Recognition Type Definition
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
  onend: ((this: SpeechRecognition, ev: Event) => any) | null;
  onerror: ((this: SpeechRecognition, ev: Event) => any) | null;
}

export default function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false; // Stop after one sentence for turn-taking
        recognition.interimResults = true;
        recognition.lang = 'zh-CN';

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          setError(null);
          let final = '';
          let interim = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              final += event.results[i][0].transcript;
            } else {
              interim += event.results[i][0].transcript;
            }
          }

          if (final) {
            setTranscript(final);
          }
          setInterimTranscript(interim);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognition.onerror = (event: any) => {
          const errorType = String(event.error);
          
          // Ignore 'no-speech' error as it just means silence
          if (errorType === 'no-speech') {
            return;
          }
          
          // Ignore aborted error
          if (errorType === 'aborted') {
            return;
          }
          
          let errorMessage = errorType;
          if (errorType === 'network') {
             errorMessage = '网络连接错误';
          } else if (errorType === 'not-allowed') {
             errorMessage = '麦克风权限被拒绝';
          } else {
             // Only log unknown errors to avoid console noise for handled cases
             console.error('Speech recognition error:', errorType, event);
          }

          setError(errorMessage);
          setIsListening(false);
        };

        recognitionRef.current = recognition;
      }
    }
  }, []);

  const startListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        // Prevent starting if already active (though isListening should catch this)
        // Note: Some browsers throw if start() is called while already running
        
        // Stop any previous instance just in case
        try {
            recognitionRef.current.abort();
        } catch (ignore) { /* empty */ }

        setError(null);
        setTranscript('');
        setInterimTranscript('');
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        // Handle "already started" error gracefully
        if (e instanceof DOMException && e.name === 'InvalidStateError') {
             setIsListening(true); // Sync state
             return;
        }
        console.error('Start listening failed:', e);
        setError('启动失败');
      }
    } else {
      console.warn('Speech Recognition not supported in this browser');
      setError('浏览器不支持');
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    isSupported: typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
  };
}
