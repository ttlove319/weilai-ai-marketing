'use client';

import React, { useState, useEffect, useRef } from 'react';
// import useSpeechRecognition from '../hooks/useSpeechRecognition';
import useRealtimeDoubao from '../hooks/useRealtimeDoubao';
import { Mic, MicOff, Volume2, Loader2, MessageSquare, X } from 'lucide-react';
import styles from './VoiceInteraction.module.css';
import { useRouter } from 'next/navigation';

const VoiceInteraction: React.FC = () => {
  // State
  const [statusMessage, setStatusMessage] = useState('点击麦克风开始交谈');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<Array<{role: string, content: string}>>([]);
  const [showContactModal, setShowContactModal] = useState(false);
  
  const router = useRouter();

  // Hooks
  const { 
    isListening, 
    transcript, 
    interimTranscript, 
    startListening, 
    stopListening,
    isSupported 
  } = useRealtimeDoubao();
  // } = useSpeechRecognition();

  // Effects
  useEffect(() => {
    if (isListening) {
      setStatusMessage('正在聆听...');
    } else if (isProcessing) {
      setStatusMessage('正在思考...');
    } else {
      setStatusMessage('点击麦克风开始交谈');
    }
  }, [isListening, isProcessing]);

  // Handle Transcript Finalization
  useEffect(() => {
    if (transcript && !isListening && !isProcessing) {
      handleUserMessage(transcript);
    }
  }, [transcript, isListening]);

  // Logic to handle user message
  const handleUserMessage = async (text: string) => {
    if (!text.trim()) return;

    setIsProcessing(true);
    setMessages(prev => [...prev, { role: 'user', content: text }]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text, 
          conversationId 
        })
      });

      const data = await res.json();
      
      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      if (data.text) {
        setMessages(prev => [...prev, { role: 'assistant', content: data.text }]);
        speak(data.text);
      }

      // Handle Actions
      if (data.action) {
        handleAction(data.action);
      }

    } catch (error) {
      // console.error('Chat error:', error);
      setStatusMessage('发生错误，请重试');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAction = (action: string) => {
    // console.log('Executing Action:', action);
    switch (action) {
      case 'OPEN_CONTACT_MODAL':
        setShowContactModal(true);
        break;
      case 'NAVIGATE_HOME':
        router.push('/');
        break;
      case 'NAVIGATE_PROJECTS':
        router.push('/#projects'); // Assuming anchor
        break;
      default:
        break;
    }
  };

  // TTS (Browser Native)
  const speak = (text: string) => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const toggleRecording = () => {
    if (isListening) {
      stopListening();
    } else {
      // Stop TTS if playing
      if (typeof window !== 'undefined') window.speechSynthesis.cancel();
      startListening();
    }
  };

  if (!isSupported) {
    return <div className="text-red-500">您的浏览器不支持语音识别功能</div>;
  }

  return (
    <div className="flex flex-col items-center gap-6 p-6">
      {/* Visualizer / Orb */}
      <div className={`relative w-32 h-32 flex items-center justify-center transition-all duration-500 ${isListening ? 'scale-110' : 'scale-100'}`}>
        <div className={`absolute inset-0 rounded-full bg-gradient-to-br from-purple-500/30 to-blue-500/30 blur-xl transition-all duration-500 ${isListening ? 'opacity-100 animate-pulse' : 'opacity-50'}`}></div>
        <button 
          onClick={toggleRecording}
          disabled={isProcessing}
          className={`
            relative z-10 w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500
            bg-gradient-to-br from-purple-600 via-indigo-600 to-blue-600 
            shadow-[inset_-5px_-5px_15px_rgba(0,0,0,0.3),inset_5px_5px_15px_rgba(255,255,255,0.2),0_10px_25px_rgba(79,70,229,0.5)]
            hover:scale-105 active:scale-95
            ${isProcessing ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}
          `}
        >
          {isProcessing ? (
            <Loader2 className="w-10 h-10 text-white animate-spin" />
          ) : isListening ? (
            <div className="flex gap-1 h-8 items-center">
              {[1,2,3,4,5].map(i => (
                <div key={i} className="w-1 bg-white rounded-full animate-music-bar" style={{ animationDelay: `${i * 0.1}s`, height: '100%' }}></div>
              ))}
            </div>
          ) : (
            <Mic className="w-10 h-10 text-white drop-shadow-md" />
          )}
        </button>
      </div>

      {/* Status & Transcript */}
      <div className="text-center space-y-2 max-w-md w-full">
        <p className="text-purple-300 font-medium tracking-wide animate-pulse">
          {statusMessage}
        </p>
        
        {(interimTranscript || transcript) && (
          <div className="min-h-[60px] p-4 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 flex items-center justify-center">
            <p className="text-lg text-gray-200 font-light">
              "{interimTranscript || transcript}"
            </p>
          </div>
        )}
      </div>

      {/* Chat History Preview */}
      {messages.length > 0 && (
        <div className="w-full max-w-md max-h-48 overflow-y-auto space-y-3 p-4 bg-gray-900/50 rounded-xl border border-gray-800 custom-scrollbar">
          {messages.slice(-3).map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`px-3 py-2 rounded-lg text-sm max-w-[85%] ${
                msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-200'
              }`}>
                {msg.content}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Contact Modal (Triggered by Voice) */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-gray-900 border border-purple-500/30 p-8 rounded-2xl max-w-sm w-full relative shadow-2xl shadow-purple-900/20">
            <button 
              onClick={() => setShowContactModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X size={20} />
            </button>
            <h3 className="text-2xl font-bold text-white mb-4">联系方式</h3>
            <div className="space-y-4">
              <div className="p-4 bg-gray-800/50 rounded-xl">
                <p className="text-gray-400 text-sm">电话 / 微信</p>
                <p className="text-lg text-white font-mono mt-1">138-0000-0000</p>
              </div>
              <div className="p-4 bg-gray-800/50 rounded-xl">
                <p className="text-gray-400 text-sm">电子邮箱</p>
                <p className="text-lg text-white font-mono mt-1">hello@example.com</p>
              </div>
            </div>
            <button 
              onClick={() => setShowContactModal(false)}
              className="w-full mt-6 bg-purple-600 hover:bg-purple-500 text-white py-3 rounded-xl font-medium transition-colors"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VoiceInteraction;
