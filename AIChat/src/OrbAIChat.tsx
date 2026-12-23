import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Minimize2, Mic, MicOff } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { GoogleGenAI } from "@google/genai";

// --- Types & Config ---
export type Emotion = 'neutral' | 'happy' | 'sad' | 'angry' | 'surprised' | 'thinking' | 'listening';

const emotionConfig: Record<Emotion, { color: string; gradient: string; glow: string; eyeScale?: number; mouthType?: 'smile' | 'flat' | 'sad' | 'surprised'; blush?: boolean }> = {
  neutral: { 
    color: '#0ea5e9', 
    gradient: 'linear-gradient(135deg, #0ea5e9 0%, #3b82f6 50%, #1d4ed8 100%)',
    glow: 'rgba(14, 165, 233, 0.4)', 
    eyeScale: 1.1, 
    mouthType: 'flat' 
  },
  happy: { 
    color: '#facc15', 
    gradient: 'linear-gradient(135deg, #facc15 0%, #fb923c 50%, #f43f5e 100%)',
    glow: 'rgba(250, 204, 21, 0.4)', 
    eyeScale: 1.3, 
    mouthType: 'smile', 
    blush: true 
  },
  sad: { 
    color: '#3b82f6', 
    gradient: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 50%, #4338ca 100%)',
    glow: 'rgba(59, 130, 246, 0.4)', 
    eyeScale: 1.0, 
    mouthType: 'sad' 
  },
  angry: { 
    color: '#ef4444', 
    gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 50%, #991b1b 100%)',
    glow: 'rgba(239, 68, 68, 0.4)', 
    eyeScale: 1.1, 
    mouthType: 'flat' 
  },
  surprised: { 
    color: '#a855f7', 
    gradient: 'linear-gradient(135deg, #a855f7 0%, #ec4899 50%, #06b6d4 100%)',
    glow: 'rgba(168, 85, 247, 0.4)', 
    eyeScale: 1.3, 
    mouthType: 'surprised' 
  },
  thinking: { 
    color: '#22c55e', 
    gradient: 'linear-gradient(135deg, #22c55e 0%, #10b981 50%, #0d9488 100%)',
    glow: 'rgba(34, 197, 94, 0.4)', 
    eyeScale: 1.1, 
    mouthType: 'flat' 
  },
  listening: {
    color: '#f43f5e',
    gradient: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 50%, #9f1239 100%)',
    glow: 'rgba(244, 63, 94, 0.6)',
    eyeScale: 1.2,
    mouthType: 'surprised'
  }
};

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface Message {
  role: 'user' | 'assistant';
  content: string;
  emotion?: Emotion;
}

// --- Sub-Components ---

const OrbAvatar: React.FC<{ 
  emotion?: Emotion; 
  isThinking?: boolean; 
  isListening?: boolean;
  size?: number;
  onClick?: () => void;
  isFloating?: boolean;
}> = ({ 
  emotion = 'neutral', 
  isThinking = false,
  isListening = false,
  size = 120,
  onClick,
  isFloating = false
}) => {
  const [eyePos, setEyePos] = useState({ x: 0, y: 0 });
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentEmotion = isThinking ? 'thinking' : (isListening ? 'listening' : emotion);
  const config = emotionConfig[currentEmotion];

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = e.clientX - centerX;
    const dy = e.clientY - centerY;
    const maxMove = 12;
    const angle = Math.atan2(dy, dx);
    const distance = Math.min(Math.sqrt(dx * dx + dy * dy) / 5, maxMove);
    setEyePos({ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance });
    setTilt({ x: (dy / rect.height) * 15, y: -(dx / rect.width) * 15 });
  };

  const handleMouseLeave = () => {
    setEyePos({ x: 0, y: 0 });
    setTilt({ x: 0, y: 0 });
  };

  useEffect(() => {
    if (isThinking) return;
    const moveInterval = setInterval(() => {
      if (Math.random() > 0.8) {
        setEyePos({ x: (Math.random() - 0.5) * 10, y: (Math.random() - 0.5) * 8 });
        setTimeout(() => setEyePos({ x: 0, y: 0 }), 500);
      }
    }, 4000);
    return () => clearInterval(moveInterval);
  }, [isThinking]);

  useEffect(() => {
    const blinkInterval = setInterval(() => {
      if (Math.random() > 0.6) {
        setIsBlinking(true);
        setTimeout(() => setIsBlinking(false), 150);
      }
    }, 2000);
    return () => clearInterval(blinkInterval);
  }, []);

  return (
    <motion.div 
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      drag={isFloating}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={0.1}
      className={`relative flex items-center justify-center cursor-pointer select-none ${isFloating ? 'drop-shadow-[0_0_30px_rgba(14,165,233,0.5)]' : ''}`}
      style={{ width: size, height: size }}
    >
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-0 rounded-full blur-2xl"
        style={{ backgroundColor: config.glow }}
      />
      
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            animate={{
              x: [Math.random() * size - size/2, Math.random() * size - size/2],
              y: [Math.random() * size - size/2, Math.random() * size - size/2],
              opacity: [0, 0.6, 0],
              scale: [0, 1, 0]
            }}
            transition={{ duration: 4 + Math.random() * 4, repeat: Infinity, delay: Math.random() * 5 }}
            className="absolute w-1 h-1 bg-white rounded-full blur-[1px]"
            style={{ left: '50%', top: '50%' }}
          />
        ))}
      </div>

      <motion.div
        animate={{ y: [0, -5, 0], scale: isThinking ? [1, 1.05, 1] : 1, rotateX: tilt.x, rotateY: tilt.y }}
        transition={{ duration: isThinking ? 1.5 : 4, repeat: Infinity, ease: "easeInOut" }}
        className="relative w-full h-full rounded-full overflow-hidden border border-white/30 shadow-[inset_0_0_20px_rgba(255,255,255,0.3),0_0_15px_rgba(255,255,255,0.1)]"
        style={{ background: config.gradient, backdropFilter: 'blur(8px)' }}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-black/20 pointer-events-none" />
        <div className="absolute top-2 inset-x-0 flex justify-between px-8 z-10">
          {[0, 1].map(i => (
            <motion.div
              key={i}
              animate={{ rotate: i === 0 ? [-15, -5, -15] : [15, 5, 15], y: [0, -3, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: i * 1.5 }}
              className="w-2 h-4 bg-white/20 rounded-t-full border-t border-white/30"
            />
          ))}
        </div>
        <motion.div
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 opacity-30"
          style={{ background: `conic-gradient(from 0deg, transparent, white, transparent)` }}
        />
        <motion.div
          animate={{ x: eyePos.x, y: eyePos.y }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          className="absolute inset-0 flex flex-col items-center justify-center gap-3"
        >
          <div className="relative flex gap-4">
            {config.blush && (
              <>
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} className="absolute -left-4 top-4 w-6 h-3 bg-pink-400 blur-md rounded-full" />
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} className="absolute -right-4 top-4 w-6 h-3 bg-pink-400 blur-md rounded-full" />
              </>
            )}
            {[0, 1].map((i) => (
              <motion.div
                key={i}
                animate={{
                  height: isBlinking ? 2 : (size * 0.22 * (config.eyeScale || 1)),
                  scaleX: currentEmotion === 'angry' ? 1.2 : 1,
                  rotate: currentEmotion === 'angry' ? (i === 0 ? 15 : -15) : 0,
                }}
                className="bg-white rounded-full shadow-[0_0_12px_rgba(255,255,255,0.9)] relative overflow-hidden"
                style={{ width: size * 0.14 }}
              >
                {!isBlinking && (
                  <motion.div 
                    animate={{ opacity: [0.4, 0.8, 0.4] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="absolute top-[15%] left-[15%] w-[30%] h-[30%] bg-white rounded-full blur-[0.5px]" 
                  />
                )}
              </motion.div>
            ))}
          </div>
          <div className="relative h-8 flex items-center justify-center">
            <svg width={size * 0.35} height={size * 0.15} viewBox="0 0 40 20" fill="none" className="drop-shadow-[0_0_6px_rgba(255,255,255,0.6)]">
              <motion.path
                animate={{
                  d: config.mouthType === 'smile' ? "M 6 8 Q 13 18 20 8 Q 27 18 34 8" : config.mouthType === 'sad' ? "M 10 16 Q 20 4 30 16" : config.mouthType === 'surprised' ? "M 14 10 A 6 6 0 1 0 26 10 A 6 6 0 1 0 14 10" : "M 10 12 Q 20 15 30 12",
                }}
                stroke="white" strokeWidth="3.5" strokeLinecap="round" transition={{ type: 'spring', stiffness: 200, damping: 20 }}
              />
            </svg>
          </div>
        </motion.div>
      </motion.div>
      <AnimatePresence>
        {isThinking && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1.2, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            className="absolute inset-0 rounded-full border-2 border-dashed border-green-400/50"
            style={{ animation: 'spin 3s linear infinite' }}
          />
        )}
      </AnimatePresence>
      <style dangerouslySetInnerHTML={{ __html: `@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }` }} />
    </motion.div>
  );
};

// --- Main Component ---

export interface OrbAIChatProps {
  initialMessage?: string;
  systemInstruction?: string;
  onClose?: () => void;
  isStandalone?: boolean;
}

export const OrbAIChat: React.FC<OrbAIChatProps> = ({ 
  initialMessage = "Hello! I'm your OrbAI companion. How can I help you today?",
  systemInstruction = `You are a friendly and helpful AI companion named OrbAI. 
  Your personality is cheerful, empathetic, and slightly robotic but in a cute way.
  In your response, you MUST include a suggested emotion for your avatar at the very beginning of your response in the format [EMOTION:type], where type is one of: neutral, happy, sad, angry, surprised.
  Example: [EMOTION:happy] I'm so glad to see you!`,
  onClose,
  isStandalone = true
}) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: initialMessage, emotion: 'happy' }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [currentEmotion, setCurrentEmotion] = useState<Emotion>('neutral');
  const [isChatVisible, setIsChatVisible] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);

  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'zh-CN';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(prev => prev + transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => setIsListening(false);
      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isThinking) return;
    const userMessage: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsThinking(true);
    setCurrentEmotion('thinking');

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash-exp",
        contents: [{ role: 'user', parts: [{ text: input }] }],
        config: { systemInstruction }
      });

      const fullText = response.text || "I'm sorry, I couldn't process that.";
      const emotionMatch = fullText.match(/\[EMOTION:(\w+)\]/);
      const emotion = (emotionMatch ? emotionMatch[1] : 'neutral') as Emotion;
      const cleanText = fullText.replace(/\[EMOTION:\w+\]/, '').trim();

      setCurrentEmotion(emotion);
      setMessages(prev => [...prev, { role: 'assistant', content: cleanText, emotion }]);
    } catch (error) {
      console.error("Gemini Error:", error);
      setMessages(prev => [...prev, { role: 'assistant', content: "Oops, something went wrong with my circuits.", emotion: 'sad' }]);
      setCurrentEmotion('sad');
    } finally {
      setIsThinking(false);
    }
  };

  const handleMinimize = () => {
    setIsChatVisible(false);
    if (onClose) onClose();
  };

  const chatWindow = (
    <div className={isStandalone ? "relative w-full max-w-md h-[600px]" : "fixed inset-0 z-[100] flex items-center justify-center p-4"}>
      {/* Backdrop - only in widget mode */}
      {!isStandalone && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleMinimize}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />
      )}
      
      <motion.div 
        key="chat"
        initial={isStandalone ? { opacity: 0, y: 20 } : { opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={isStandalone ? { opacity: 0, y: 20 } : { opacity: 0, scale: 0.9, y: 20 }}
        className={`w-full max-w-md h-[600px] flex flex-col bg-zinc-950/90 backdrop-blur-3xl border border-blue-500/30 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.8)] relative ${
          !isStandalone ? 'z-50' : ''
        }`}
      >
      <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-blue-500/40 rounded-tl-lg pointer-events-none" />
      <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-blue-500/40 rounded-tr-lg pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-blue-500/40 rounded-bl-lg pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-blue-500/40 rounded-br-lg pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />

      <div className="px-5 py-4 border-b border-blue-500/10 flex items-center justify-between bg-blue-500/5">
        <div className="flex items-center gap-3">
          <OrbAvatar size={36} emotion={currentEmotion} isThinking={isThinking} isListening={isListening} />
          <div>
            <h2 className="text-sm font-bold text-blue-100 tracking-wider uppercase font-mono">Orbital_Interface_v2</h2>
            <div className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${isThinking ? 'bg-green-400 animate-pulse' : isListening ? 'bg-red-400 animate-pulse' : 'bg-blue-400'}`} />
              <p className="text-[10px] text-blue-400/70 font-mono uppercase tracking-tighter">
                {isThinking ? 'Processing_Data...' : isListening ? 'Listening_Voice...' : 'System_Ready'}
              </p>
            </div>
          </div>
        </div>
        <button onClick={handleMinimize} className="p-2 hover:bg-white/10 rounded-full transition-colors text-zinc-400 group">
          <Minimize2 size={20} className="group-hover:text-blue-400" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-hide bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.03)_0%,transparent_100%)]">
        <AnimatePresence initial={false}>
          {messages.map((msg, idx) => (
            <motion.div key={idx} initial={{ opacity: 0, x: msg.role === 'user' ? 10 : -10 }} animate={{ opacity: 1, x: 0 }} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex flex-col max-w-[90%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className="flex items-center gap-2 mb-1 px-1">
                  <span className="text-[9px] font-mono text-blue-500/50 uppercase tracking-widest">{msg.role === 'user' ? 'User_Auth' : 'Orb_Core'}</span>
                  <div className={`w-1 h-1 rounded-full ${msg.role === 'user' ? 'bg-blue-500' : 'bg-green-500'}`} />
                </div>
                <div className={`p-3 rounded-lg text-xs leading-relaxed relative ${msg.role === 'user' ? 'bg-blue-600/20 text-blue-50 border border-blue-500/30' : 'bg-zinc-900/80 text-zinc-200 border border-white/10'}`}>
                  <div className={`absolute top-0 ${msg.role === 'user' ? 'right-0' : 'left-0'} w-2 h-2 border-t border-blue-400/30`} />
                  <div className="prose prose-invert prose-xs max-w-none">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
          {isThinking && <div className="flex justify-start text-zinc-500 text-xs italic ml-11">OrbAI is processing...</div>}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-blue-500/5 border-t border-blue-500/10 relative">
        {isListening && (
          <div className="absolute -top-8 left-0 right-0 flex justify-center items-center gap-1 pointer-events-none h-8 bg-gradient-to-t from-red-500/10 to-transparent">
            {[...Array(12)].map((_, i) => (
              <motion.div key={i} animate={{ height: [4, 16, 4] }} transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.05, ease: "easeInOut" }} className="w-1 bg-red-400/60 rounded-full" />
            ))}
          </div>
        )}
        <div className="relative flex items-center gap-2">
          <div className="absolute left-3 text-blue-500/50 font-mono text-[10px] pointer-events-none">&gt;_</div>
          <input
            type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={isListening ? "Listening..." : "Awaiting_Input..."}
            className={`w-full bg-zinc-900/50 border ${isListening ? 'border-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.2)]' : 'border-blue-500/20'} rounded-lg py-2.5 pl-8 pr-20 text-xs text-white placeholder-blue-500/30 focus:outline-none focus:border-blue-500/50 transition-all font-mono`}
          />
          <div className="absolute right-1.5 flex items-center gap-1">
            <button onClick={toggleListening} className={`p-1.5 rounded-md transition-all ${isListening ? 'bg-red-500/20 text-red-400 animate-pulse border border-red-500/30' : 'bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/10'}`}>
              {isListening ? <MicOff size={14} /> : <Mic size={14} />}
            </button>
            <button onClick={handleSend} disabled={!input.trim() || isThinking} className="p-1.5 bg-blue-600/80 hover:bg-blue-500 disabled:opacity-30 text-white rounded-md transition-all shadow-[0_0_10px_rgba(37,99,235,0.3)]">
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
    </div>
  );

  const avatarWidget = (
    <motion.div 
      key="avatar" initial={{ opacity: 0, scale: 0.5, y: 100 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.5, y: 100 }}
      className={isStandalone ? 'relative' : 'fixed bottom-8 right-8 z-50'}
    >
      <div className="relative group">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="absolute -top-12 left-1/2 -translate-x-1/2 bg-zinc-800 text-white text-[10px] py-1 px-3 rounded-full opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap border border-white/10 pointer-events-none">
          Click to Chat
        </motion.div>
        <OrbAvatar size={80} emotion={currentEmotion} isThinking={isThinking} isListening={isListening} onClick={() => setIsChatVisible(true)} isFloating={true} />
      </div>
    </motion.div>
  );

  return (
    <AnimatePresence mode="wait">
      {isChatVisible ? chatWindow : avatarWidget}
    </AnimatePresence>
  );
};
