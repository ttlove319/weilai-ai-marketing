'use client';



import React, { useState, useRef, useEffect } from 'react';

import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

import { Send, X, Minus, Mic, MicOff, AudioLines, Volume2, VolumeX, FileText, Layers3, CircleDollarSign, Headphones, ChevronRight, Monitor, Clock3, RefreshCw, LayoutGrid, Crown, Smile, SkipForward } from 'lucide-react';

import ReactMarkdown from 'react-markdown';

import { usePathname } from 'next/navigation';

import { useAudioPlayer } from '../../context/AudioPlayerContext';



// --- Types & Config ---

export type Emotion = 'neutral' | 'happy' | 'sad' | 'angry' | 'surprised' | 'thinking' | 'listening' | 'speaking';

let proactiveWelcomeAttempted = false;
type ProactivePayload = { enabled: boolean; autoPlay: boolean; cooldownHours: number; scope: 'all' | 'home'; musicUrl: string; musicFallbackUrls?: string[]; musicVolume: number; voiceVolume: number; ipCooldown: boolean; ready: boolean; quoteId: string | null; segments: Array<{ text: string; url: string }> };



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

  },

  speaking: {

    color: '#8b5cf6',

    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #d946ef 50%, #06b6d4 100%)',

    glow: 'rgba(139, 92, 246, 0.6)',

    eyeScale: 1.1,

    mouthType: 'smile'

  }

};



interface Message {

  id?: string;

  serverId?: string;

  role: 'user' | 'assistant';

  content: string;

  emotion?: Emotion;

  createdAt?: string;

}



const emotionTag = /\[\s*EMOTION\s*[:：]\s*([a-z]+)\s*\]/i;

const stripEmotionTag = (text: string) => {

  const cleaned = text.replace(/\[\s*EMOTION\s*[:：]\s*[a-z]*\s*\]/gi, '');

  // Hide an unfinished leading tag while the streamed reply is arriving.

  return cleaned.replace(/^\s*\[\s*(?:E|EM|EMO|EMOT|EMOTI|EMOTIO|EMOTION)(?:\s*[:\uFF1A][^\]]*)?$/i, '').trim();

};

const cleanForSpeech = (text: string) => stripEmotionTag(text)

  .replace(/```[\s\S]*?```/g, '代码示例。')

  .replace(/<[^>]*>/g, ' ')

  .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')

  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')

  .replace(/https?:\/\/\S+/g, '')

  .replace(/&nbsp;|&#160;/gi, ' ')

  .replace(/&amp;/gi, '和')

  .replace(/&lt;|&gt;|&quot;/gi, ' ')

  .replace(/^\s{0,3}(?:#{1,6}\s*|>\s*|[-*+]\s+|\d+[.)]\s+)/gm, '')

  .replace(/[*_`~|{}]/g, '')

  .replace(/\s+/g, ' ')

  .trim();

type SpeechProvider = 'unselected' | 'doubao' | 'browser';

interface SpeechRunState {
  provider: SpeechProvider;
  warnedAboutSkippedChunk: boolean;
}

const SPEECH_CHUNK_TARGET = 140;
const SPEECH_CHUNK_MAX = 160;
const SPEECH_CHUNK_MIN = 70;

const isSafeSpeechBoundary = (text: string, cut: number) => {
  const before = text.slice(0, cut);
  const fenceCount = before.match(/```/g)?.length ?? 0;
  if (fenceCount % 2 === 1) return false;

  const withoutClosedFences = before.replace(/```[\s\S]*?```/g, '');
  const inlineTickCount = withoutClosedFences.match(/(?<!`)`(?!`)/g)?.length ?? 0;
  if (inlineTickCount % 2 === 1) return false;

  if (before.lastIndexOf('<') > before.lastIndexOf('>')) return false;
  if (before.lastIndexOf('[') > before.lastIndexOf(']')) return false;
  if (before.lastIndexOf('](') > before.lastIndexOf(')')) return false;

  const tokenStart = Math.max(
    before.lastIndexOf(' '),
    before.lastIndexOf('\n'),
    before.lastIndexOf('\t'),
  ) + 1;
  const currentToken = before.slice(tokenStart);
  return !/^https?:\/\//i.test(currentToken);
};

const findSpeechBoundary = (text: string, minimum: number, maximum: number) => {
  const upper = Math.min(maximum, text.length);
  const findLast = (pattern: RegExp) => {
    for (let index = upper - 1; index >= minimum - 1; index -= 1) {
      if (pattern.test(text[index]) && isSafeSpeechBoundary(text, index + 1)) return index + 1;
    }
    return 0;
  };

  return findLast(/[。！？；;!?\n]/) || findLast(/[，、：:,\s]/);
};

const takeSpeechChunk = (buffer: string, flush = false) => {
  if (!buffer) return null;

  if (!flush && buffer.length < SPEECH_CHUNK_TARGET) return null;
  if (flush && buffer.length <= SPEECH_CHUNK_MAX) return { chunk: buffer, rest: '' };

  const preferredCut = findSpeechBoundary(buffer, SPEECH_CHUNK_MIN, SPEECH_CHUNK_MAX);
  if (preferredCut) {
    return { chunk: buffer.slice(0, preferredCut), rest: buffer.slice(preferredCut) };
  }

  if (!flush && buffer.length <= SPEECH_CHUNK_MAX) return null;

  for (let cut = Math.min(SPEECH_CHUNK_MAX, buffer.length); cut >= SPEECH_CHUNK_MIN; cut -= 1) {
    if (isSafeSpeechBoundary(buffer, cut)) {
      return { chunk: buffer.slice(0, cut), rest: buffer.slice(cut) };
    }
  }

  // A long protected Markdown construct is safer as one chunk. cleanForSpeech
  // removes code/link markup before it is sent to the TTS endpoint.
  return flush ? { chunk: buffer, rest: '' } : null;
};

const waitForRetry = (delayMs: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal.aborted) {
    reject(new DOMException('TTS request aborted', 'AbortError'));
    return;
  }

  const timer = window.setTimeout(finish, delayMs);
  function finish() {
    signal.removeEventListener('abort', abort);
    resolve();
  }
  function abort() {
    window.clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    reject(new DOMException('TTS request aborted', 'AbortError'));
  }
  signal.addEventListener('abort', abort, { once: true });
});

const retryAfterMilliseconds = (response: Response) => {
  const value = response.headers.get('Retry-After');
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : Math.max(0, timestamp - Date.now());
};



// --- Sub-Components ---



const OrbAvatar: React.FC<{

  emotion?: Emotion;

  isThinking?: boolean;

  isListening?: boolean;

  isSpeaking?: boolean;

  size?: number;

  onClick?: () => void;

  isFloating?: boolean;

}> = ({ isThinking = false, isListening = false, isSpeaking = false, size = 80, onClick, isFloating = false }) => {

  const active = isThinking || isListening || isSpeaking;

  return (

    <motion.button type="button" onClick={onClick} disabled={!onClick}

      whileHover={onClick ? { scale: 1.07 } : undefined} whileTap={onClick ? { scale: 0.95 } : undefined}

      aria-label="AI 客服" className={`relative shrink-0 rounded-full p-[3px] bg-gradient-to-br from-cyan-300 via-blue-600 to-violet-500 shadow-[0_0_22px_rgba(30,118,255,0.55)] ${isFloating ? 'cursor-pointer' : 'cursor-default'}`}

      style={{ width: size, height: size }}>

      <span className="absolute inset-0 rounded-full border border-cyan-200/70" />

      {active && <span className="absolute -inset-1 rounded-full border border-cyan-300/60 animate-pulse" />}

      <img src="/images/ai-customer-robot.png" alt="" className="relative h-full w-full rounded-full object-cover" />      {isFloating && <span className="absolute -right-0.5 bottom-1 h-4 w-4 rounded-full border-2 border-[#071738] bg-emerald-400" />}

    </motion.button>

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

  initialMessage = "你好！我是你的 AI 助手。有什么我可以帮你的吗？",

  systemInstruction = `你是「未来已来」网站(www.weilai.wang)的官方智能客服，性格开朗、温和、靠谱。

  访客提出问题时请正面回答，不要只回欢迎语。

  回复会被转成语音播报：请用口语短句，不要输出 Markdown 符号（星号、井号、反引号、列表符号）和 Emoji。

  你必须在回复的最开始包含一个针对你头像的建议情绪，格式为 [EMOTION:type]，其中 type 是以下之一：neutral, happy, sad, angry, surprised。

  例如：[EMOTION:happy] 很高兴见到你！`,

  onClose,

  isStandalone = true

}) => {

  const { isPlaying: isAudioPlaying } = useAudioPlayer();

  const [messages, setMessages] = useState<Message[]>([

    { role: 'assistant', content: initialMessage, emotion: 'happy' }

  ]);

  const [input, setInput] = useState('');

  const [isThinking, setIsThinking] = useState(false);

  const [currentEmotion, setCurrentEmotion] = useState<Emotion>('neutral');

  const [isChatVisible, setIsChatVisible] = useState(isStandalone);

  const [isGreetingVisible, setIsGreetingVisible] = useState(false);

  const [isListening, setIsListening] = useState(false);

  const [interimTranscript, setInterimTranscript] = useState('');

  const [voiceMode, setVoiceMode] = useState(false);

  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);

  const [suggestionPage, setSuggestionPage] = useState(0);

  const [isVoicePlaying, setIsVoicePlaying] = useState(false);

  const [voiceError, setVoiceError] = useState('');
  const [proactiveState, setProactiveState] = useState<'idle' | 'invite' | 'playing' | 'done'>('idle');
  const [proactiveCaption, setProactiveCaption] = useState('');
  const [proactiveMuted, setProactiveMuted] = useState(false);
  const proactivePayloadRef = useRef<ProactivePayload | null>(null);
  const proactiveAudiosRef = useRef<HTMLAudioElement[]>([]);
  const proactiveMusicRef = useRef<HTMLAudioElement | null>(null);
  const proactiveRunRef = useRef(0);
  const proactiveCooldownMarkedRef = useRef(false);

  const reduceMotion = useReducedMotion();

  const recognitionRef = useRef<any>(null);

  const recognitionFinalRef = useRef('');

  const recognitionBaseRef = useRef('');

  const voiceModeRef = useRef(false);

  const isThinkingRef = useRef(false);

  const recognitionErroredRef = useRef(false);

  const sendVoiceRef = useRef<(text: string) => void>(() => {});

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const audioUrlRef = useRef<string | null>(null);

  const ttsAbortRef = useRef<AbortController | null>(null);

  const speechRunRef = useRef(0);

  const asrUnavailableRef = useRef(false);

  const asrRef = useRef<{ id: string; source: MediaStream; context: AudioContext; processor: ScriptProcessorNode; events: EventSource; queue: Promise<unknown>; ending: boolean; sent: boolean; lastSpeech: number; heard: boolean } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [conversationId, setConversationId] = useState<string | null>(null);

  const pathname = usePathname();

  const lastMessageTimeRef = useRef<string>(new Date().toISOString());



  useEffect(() => {

    if (isStandalone || !isGreetingVisible || proactiveState === 'playing' || proactiveState === 'invite') return;

    const timer = window.setTimeout(() => setIsGreetingVisible(false), 4000);

    return () => window.clearTimeout(timer);

  }, [isStandalone, isGreetingVisible, proactiveState]);

  const markProactiveWelcomeCooldown = (event: 'completed' | 'skipped') => {
    if (proactiveCooldownMarkedRef.current) return;
    proactiveCooldownMarkedRef.current = true;
    localStorage.setItem('weilai-proactive-welcome-played-at', String(Date.now()));
    const quoteId = proactivePayloadRef.current?.quoteId;
    void fetch('/api/proactive-welcome', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, ...(quoteId ? { quoteId } : {}) }),
      keepalive: true,
    });
  };

  const stopProactiveWelcome = (markDone = true) => {
    proactiveRunRef.current += 1;
    proactiveAudiosRef.current.forEach(audio => { audio.pause(); audio.currentTime = 0; });
    proactiveAudiosRef.current = [];
    proactiveMusicRef.current = null;
    setIsVoicePlaying(false);
    setCurrentEmotion('neutral');
    setProactiveCaption('');
    if (markDone) {
      setProactiveState('done');
      setIsGreetingVisible(false);
    }
  };

  const skipProactiveWelcome = () => {
    markProactiveWelcomeCooldown('skipped');
    stopProactiveWelcome(true);
  };

  const handleProactiveWidgetClick = () => {
    if (proactiveState === 'invite') {
      void playProactiveWelcome();
      return;
    }
    if (proactiveState === 'playing') {
      skipProactiveWelcome();
      return;
    }
    setIsChatVisible(true);
  };

  const playProactiveWelcome = async () => {
    const payload = proactivePayloadRef.current;
    if (!payload?.ready || !payload.segments.length || isAudioPlaying || isChatVisible || input.trim()) return;
    const run = ++proactiveRunRef.current;
    // Do not show the bubble just because playback was requested.
    // Pad music has no caption; an empty bubble must not flash.
    // Show it only for the invite, or once a spoken caption exists.
    setIsGreetingVisible(false);
    setProactiveCaption('');
    setProactiveState('playing');
    setIsVoicePlaying(true);
    setCurrentEmotion('speaking');
    try {
      let music: HTMLAudioElement | null = null;
      // Try the randomly chosen pad first; if it fails to load/play, try the
      // other enabled tracks; if all fail, continue straight to the welcome voice.
      const musicCandidates = [payload.musicUrl, ...(payload.musicFallbackUrls || [])].filter((url, index, all) => Boolean(url) && all.indexOf(url) === index);
      for (const candidate of musicCandidates) {
        const attempt = new Audio(candidate);
        attempt.loop = true;
        attempt.volume = proactiveMuted ? 0 : payload.musicVolume;
        try {
          await attempt.play();
          music = attempt;
          proactiveMusicRef.current = music;
          proactiveAudiosRef.current.push(music);
          break;
        } catch {
          attempt.pause();
        }
      }
      if (music) {
        await new Promise(resolve => window.setTimeout(resolve, 2400));
        if (run !== proactiveRunRef.current) return;
        music.volume = proactiveMuted ? 0 : Math.min(payload.musicVolume, 0.07);
      }
      for (const segment of payload.segments) {
        if (run !== proactiveRunRef.current) return;
        setProactiveCaption(segment.text);
        if (segment.text.trim()) setIsGreetingVisible(true);
        const voice = new Audio(segment.url);
        voice.volume = proactiveMuted ? 0 : payload.voiceVolume;
        proactiveAudiosRef.current.push(voice);
        await voice.play();
        await new Promise<void>((resolve, reject) => { voice.onended = () => resolve(); voice.onerror = () => reject(new Error('audio_failed')); });
      }
      if (music) music.pause();
      if (run === proactiveRunRef.current) {
        markProactiveWelcomeCooldown('completed');
        stopProactiveWelcome(true);
      }
    } catch {
      if (run === proactiveRunRef.current) {
        proactiveAudiosRef.current.forEach(audio => audio.pause());
        proactiveAudiosRef.current = [];
        setIsVoicePlaying(false);
        setProactiveCaption('点一下，听我介绍');
        setProactiveState('invite');
        setIsGreetingVisible(true);
      }
    }
  };

  useEffect(() => {
    if (isStandalone || pathname?.startsWith('/admin') || proactiveWelcomeAttempted) return;
    proactiveWelcomeAttempted = true;
    void fetch('/api/proactive-welcome', { cache: 'no-store' }).then(r => r.json()).then((payload: ProactivePayload) => {
      proactivePayloadRef.current = payload;
      const localPlayed = Number(localStorage.getItem('weilai-proactive-welcome-played-at') || 0);
      const localCooldown = localPlayed > Date.now() - payload.cooldownHours * 3_600_000;
      const inScope = payload.scope === 'all' || pathname === '/';
      if (!payload.enabled || !payload.ready || payload.ipCooldown || localCooldown || !inScope) {
        setProactiveState('done');
        setIsGreetingVisible(false);
        return;
      }
      if (payload.autoPlay) void playProactiveWelcome();
      else { setProactiveCaption('点一下，听我介绍'); setProactiveState('invite'); setIsGreetingVisible(true); }
    }).catch(() => { setProactiveState('done'); setIsGreetingVisible(false); });
    return () => { proactiveRunRef.current += 1; proactiveAudiosRef.current.forEach(audio => audio.pause()); };
  // One scripted attempt per full page load; SPA route changes never replay it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStandalone]);

  useEffect(() => {
    proactiveAudiosRef.current.forEach((audio, index) => {
      const payload = proactivePayloadRef.current;
      audio.volume = proactiveMuted ? 0 : (audio === proactiveMusicRef.current ? Math.min(payload?.musicVolume ?? 0.12, 0.07) : payload?.voiceVolume || 1);
    });
  }, [proactiveMuted]);

  useEffect(() => {
    if (proactiveState === 'playing' && (isAudioPlaying || isChatVisible || Boolean(input.trim()))) skipProactiveWelcome();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAudioPlaying, isChatVisible, input, proactiveState]);



  useEffect(() => {

    try {

      const savedConversationId = window.sessionStorage.getItem('weilai-customer-conversation-id');

      if (savedConversationId) setConversationId(savedConversationId);

    } catch {}

  }, []);



  const rememberConversationId = (id: string) => {

    setConversationId(id);

    try { window.sessionStorage.setItem('weilai-customer-conversation-id', id); } catch {}

  };



  const suggestionSets = [

    [

      { icon: Monitor, text: '你们可以做哪些软件开发服务？', color: 'from-cyan-400 to-blue-700' },

      { icon: CircleDollarSign, text: '项目开发一般需要多少钱？', color: 'from-violet-400 to-indigo-700' },

      { icon: Clock3, text: '项目周期一般是多久？', color: 'from-cyan-400 to-blue-700' },

      { icon: FileText, text: '可以提供案例参考吗？', color: 'from-violet-400 to-indigo-700' },

    ],

    [

      { icon: LayoutGrid, text: '你们有哪些产品与服务？', color: 'from-cyan-400 to-blue-700' },

      { icon: Layers3, text: '可以为我的项目定制方案吗？', color: 'from-violet-400 to-indigo-700' },

      { icon: Crown, text: '有哪些成功案例？', color: 'from-cyan-400 to-blue-700' },

      { icon: Headphones, text: '如何联系人工客服？', color: 'from-violet-400 to-indigo-700' },

    ],

  ];





  const scrollToBottom = () => {

    messagesEndRef.current?.scrollIntoView({ behavior: isThinkingRef.current ? 'auto' : 'smooth' });

  };



  // Poll for new messages (e.g. from human admin)

  useEffect(() => {

    if (!conversationId) return;



    const pollMessages = async () => {

      try {

        const res = await fetch(`/api/chat?conversationId=${conversationId}&after=${lastMessageTimeRef.current}`);

        if (!res.ok) return;

        

        const data = await res.json();

        if (data.messages && data.messages.length > 0) {

          const newMessages = data.messages.map((msg: any) => {

             const fullText = msg.content;

             const emotionMatch = fullText.match(emotionTag);

             const emotion = (emotionMatch ? emotionMatch[1] : 'neutral') as Emotion;

             const cleanText = stripEmotionTag(fullText);

             

             return {

               id: msg.id,

               role: msg.role,

               content: cleanText,

               emotion: emotion,

               createdAt: msg.createdAt

             };

          });



          // Filter out duplicates and user messages (to avoid echoing own messages)

          // We need to use functional update to get latest messages state if we don't depend on it

          setMessages(prev => {

              const existingIds = new Set(prev.flatMap(m => [m.id, m.serverId]).filter(Boolean));

              const uniqueNew = newMessages.filter((msg: any) => !existingIds.has(msg.id) && msg.role !== 'user');

              

              if (uniqueNew.length > 0) {

                  // Side effect: update time ref. 

                  // Note: This is slightly impure but refs are mutable. 

                  // Ideally we do this outside, but we need the filtered list.

                  // We'll update it to the latest from the API regardless of whether we added it?

                  // No, only if we added it.

                  // Actually, we should update ref to the latest timestamp from API 

                  // so we don't fetch it again, even if we filtered it out!

                  // Correct.

                  const lastMsg = newMessages[newMessages.length - 1];

                  lastMessageTimeRef.current = lastMsg.createdAt;

                  

                  return [...prev, ...uniqueNew];

              }

              // Even if we filtered all out (e.g. they were user messages), we should update ref

              if (newMessages.length > 0) {

                  const lastMsg = newMessages[newMessages.length - 1];

                  lastMessageTimeRef.current = lastMsg.createdAt;

              }

              return prev;

          });

          

          // Update emotion if needed (outside render cycle is better but we don't have access to uniqueNew easily)

          // We can check the raw newMessages

          const lastMsg = newMessages[newMessages.length - 1];

          if (lastMsg.role === 'assistant' && lastMsg.emotion) {

              setCurrentEmotion(lastMsg.emotion);

          }

        }

      } catch (e) {

        console.error('Polling error:', e);

      }

    };



    const interval = setInterval(pollMessages, 5000);

    return () => clearInterval(interval);

  }, [conversationId]); // We don't depend on messages to avoid constant resetting, handling dedup in setState



  useEffect(() => {

    scrollToBottom();

  }, [messages, isThinking]);



  // Dispatch status updates for Navbar

  useEffect(() => {

    let status = 'idle';

    if (isListening) status = 'listening';

    else if (isThinking) status = 'thinking';

    else if (isVoicePlaying || isAudioPlaying || currentEmotion === 'happy' || currentEmotion === 'surprised') status = 'speaking';



    if (typeof window !== 'undefined') {

      window.dispatchEvent(new CustomEvent('ai-interaction-status', { detail: status }));

    }

  }, [isListening, isThinking, currentEmotion, isAudioPlaying, isVoicePlaying]);



  const stopAsr = (finish = false) => {

    const active = asrRef.current;

    if (!active) return;

    asrRef.current = null;

    active.processor.disconnect();

    active.source.getTracks().forEach(track => track.stop());

    void active.context.close();

    if (finish) {

      active.ending = true;

      active.queue = active.queue.then(() => fetch(`/api/voice/stream?action=finish&id=${encodeURIComponent(active.id)}`, { method: 'POST', body: new Uint8Array() }));

      window.setTimeout(() => {

        active.events.close();

        if (voiceModeRef.current && !active.sent && recognitionFinalRef.current) {

          active.sent = true;

          const transcript = recognitionFinalRef.current;

          setInput('');

          setInterimTranscript('');

          sendVoiceRef.current(transcript);

        }

      }, 4000);

    } else {

      active.events.close();

      void fetch(`/api/voice/stream?action=close&id=${encodeURIComponent(active.id)}`, { method: 'POST' });

    }

    setIsListening(false);

  };



  const startRecognition = async () => {

    if (isThinkingRef.current || asrRef.current) return;

    recognitionFinalRef.current = '';

    recognitionBaseRef.current = voiceModeRef.current ? '' : input.trim();

    recognitionErroredRef.current = false;

    setInterimTranscript('');

    setVoiceError('');

    if (asrUnavailableRef.current && recognitionRef.current) {

      try { recognitionRef.current.start(); setIsListening(true); setVoiceError('当前使用浏览器语音识别'); }

      catch { setVoiceError('麦克风暂时无法启动'); }

      return;

    }

    try {

      const source = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });

      const response = await fetch('/api/voice/stream?action=start', { method: 'POST' });

      if (!response.ok) {

        source.getTracks().forEach(track => track.stop());

        if (response.status === 503 && recognitionRef.current) { asrUnavailableRef.current = true; recognitionRef.current.start(); setIsListening(true); setVoiceError('当前使用浏览器语音识别'); return; }

        throw new Error('流式识别服务连接失败，请检查后台语音配置');

      }

      const { id } = await response.json();

      const context = new AudioContext();

      const media = context.createMediaStreamSource(source);

      const processor = context.createScriptProcessor(4096, 1, 1);

      const events = new EventSource(`/api/voice/stream?id=${encodeURIComponent(id)}`);

      const active = { id, source, context, processor, events, queue: Promise.resolve() as Promise<unknown>, ending: false, sent: false, lastSpeech: Date.now(), heard: false };

      asrRef.current = active;

      events.onmessage = message => {

        let event: { type: string; text?: string; message?: string };

        try { event = JSON.parse(message.data); } catch { return; }

        if (event.type === 'partial' || event.type === 'final') {

          const transcript = event.text?.trim() || '';

          if (transcript) {

            recognitionFinalRef.current = transcript;

            setInput([recognitionBaseRef.current, transcript].filter(Boolean).join(' '));

            setInterimTranscript(transcript);

          }

          if (event.type === 'final' && !active.sent && (active.ending || voiceModeRef.current)) {

            active.sent = true;

            if (!active.ending) stopAsr(false);

            events.close();

            setInterimTranscript('');

            if (voiceModeRef.current && transcript) { setInput(''); sendVoiceRef.current(transcript); }

          }

        }

        if (event.type === 'error') {

          stopAsr(false);

          if (recognitionRef.current) {

            asrUnavailableRef.current = true;

            setVoiceError('豆包语音服务尚未授权，已切换浏览器识别');

            try { recognitionRef.current.start(); setIsListening(true); }

            catch { setVoiceError('语音识别暂时不可用'); }

          } else setVoiceError(event.message || '语音识别失败');

        }

      };

      events.onerror = () => { if (!active.ending && asrRef.current === active) { setVoiceError('语音识别连接中断'); stopAsr(false); } };

      processor.onaudioprocess = event => {

        if (active.ending || asrRef.current !== active) return;

        const samples = event.inputBuffer.getChannelData(0);

        let energy = 0;

        for (let i = 0; i < samples.length; i++) energy += samples[i] * samples[i];

        if (Math.sqrt(energy / samples.length) > 0.015) { active.lastSpeech = Date.now(); active.heard = true; }

        const ratio = context.sampleRate / 16000;

        const count = Math.floor(samples.length / ratio);

        const pcm = new Int16Array(count);

        for (let i = 0; i < count; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(samples[Math.floor(i * ratio)] * 32767)));

        const bytes = pcm.buffer;

        active.queue = active.queue.then(() => fetch(`/api/voice/stream?action=audio&id=${encodeURIComponent(id)}`, { method: 'POST', body: bytes as ArrayBuffer })).catch(() => { setVoiceError('语音传输中断'); stopAsr(false); });

        if (voiceModeRef.current && active.heard && Date.now() - active.lastSpeech > 1400) stopAsr(true);

      };

      media.connect(processor);

      processor.connect(context.destination);

      setIsListening(true);

      setCurrentEmotion('listening');

    } catch (error) {

      setVoiceError(error instanceof Error ? error.message : '请允许使用麦克风');

      setIsListening(false);

    }

  };



  useEffect(() => {

    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      recognitionRef.current = new SpeechRecognition();

      recognitionRef.current.continuous = false;

      recognitionRef.current.interimResults = true;

      recognitionRef.current.lang = 'zh-CN';



      recognitionRef.current.onresult = (event: any) => {

        let finalText = '';

        let interimText = '';

        for (let i = 0; i < event.results.length; i++) {

          const result = event.results[i];

          if (result.isFinal) finalText += result[0].transcript;

          else interimText += result[0].transcript;

        }

        recognitionFinalRef.current = finalText.trim();

        setInterimTranscript(interimText);

        setInput([recognitionBaseRef.current, finalText, interimText].filter(Boolean).join(' ').trim());

      };



      recognitionRef.current.onerror = (event: any) => {

        recognitionErroredRef.current = event.error !== 'no-speech';

        setIsListening(false);

        if (event.error !== 'no-speech' && event.error !== 'aborted') {

          setVoiceError(event.error === 'not-allowed' ? '请允许浏览器使用麦克风' : '语音识别暂时不可用');

          voiceModeRef.current = false;

          setVoiceMode(false);

        }

      };

      recognitionRef.current.onend = () => {

        setIsListening(false);

        setInterimTranscript('');

        const finalText = recognitionFinalRef.current;

        if (voiceModeRef.current && finalText) {

          recognitionFinalRef.current = '';

          setInput('');

          sendVoiceRef.current(finalText);

        } else if (voiceModeRef.current && !isThinkingRef.current && !recognitionErroredRef.current) {

          window.setTimeout(() => { if (voiceModeRef.current) void startRecognition(); }, 400);

        }

      };

    }

    return () => {

      voiceModeRef.current = false;

      speechRunRef.current += 1;

      ttsAbortRef.current?.abort();

      ttsAbortRef.current = null;

      audioRef.current?.pause();

      audioRef.current = null;

      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);

      audioUrlRef.current = null;

      window.speechSynthesis?.cancel();

      recognitionRef.current?.abort();

      const active = asrRef.current;

      asrRef.current = null;

      active?.processor.disconnect();

      active?.source.getTracks().forEach(track => track.stop());

      if (active) void active.context.close();

      active?.events.close();

    };

  }, []);



  const toggleListening = () => {

    if (!navigator.mediaDevices?.getUserMedia) {

      setVoiceError('当前浏览器无法使用麦克风');

      return;

    }

    if (isListening) {

      if (asrRef.current) stopAsr(true);

      else recognitionRef.current?.stop();

    } else {

      void startRecognition();

    }

  };



  const stopPlayback = () => {

    speechRunRef.current += 1;

    ttsAbortRef.current?.abort();

    ttsAbortRef.current = null;

    audioRef.current?.pause();

    audioRef.current = null;

    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);

    audioUrlRef.current = null;

    window.speechSynthesis?.cancel();

    setIsVoicePlaying(false);

  };



  const resumeVoiceMode = () => {

    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);

    audioUrlRef.current = null;

    audioRef.current = null;

    ttsAbortRef.current = null;

    setIsVoicePlaying(false);

    if (voiceModeRef.current) window.setTimeout(() => { if (voiceModeRef.current) void startRecognition(); }, 300);

  };



  const speakWithBrowser = async (text: string, signal: AbortSignal) => {

    if (!('speechSynthesis' in window) || signal.aborted) {

      setVoiceError('语音播放暂时不可用');

      return;

    }

    await new Promise<void>(resolve => {

      const utterance = new SpeechSynthesisUtterance(text);

      let settled = false;

      const finish = () => {

        if (settled) return;

        settled = true;

        signal.removeEventListener('abort', abort);

        utterance.onend = null;

        utterance.onerror = null;

        resolve();

      };

      const abort = () => {

        window.speechSynthesis.cancel();

        finish();

      };

      utterance.lang = 'zh-CN';

      utterance.onend = finish;

      utterance.onerror = finish;

      signal.addEventListener('abort', abort, { once: true });

      window.speechSynthesis.speak(utterance);

    });

  };



  const speakChunk = async (text: string, run: number, signal: AbortSignal, preparedAudio: Promise<Blob | null>, state: SpeechRunState) => {

    if (!text || signal.aborted || run !== speechRunRef.current) return;

    setIsVoicePlaying(true);

    setCurrentEmotion('speaking');

    const fallbackToBrowser = async () => {

      if (state.provider === 'unselected') state.provider = 'browser';

      if (state.provider === 'browser') await speakWithBrowser(text, signal);

    };

    try {

      const blob = await preparedAudio;

      if (!blob) {

        if (state.provider === 'doubao') {

          if (!state.warnedAboutSkippedChunk) {

            state.warnedAboutSkippedChunk = true;

            setVoiceError('部分语音生成失败，已继续播放后续内容');

          }

          return;

        }

        await fallbackToBrowser();

        return;

      }

      if (signal.aborted || run !== speechRunRef.current) return;

      if (state.provider === 'browser') {

        await speakWithBrowser(text, signal);

        return;

      }

      const url = URL.createObjectURL(blob);

      audioUrlRef.current = url;

      const player = new Audio(url);

      audioRef.current = player;

      await new Promise<void>((resolve, reject) => {

        let settled = false;

        const cleanup = () => {

          signal.removeEventListener('abort', abort);

          player.onended = null;

          player.onerror = null;

          URL.revokeObjectURL(url);

          if (audioUrlRef.current === url) audioUrlRef.current = null;

          if (audioRef.current === player) audioRef.current = null;

        };

        const finish = () => {

          if (settled) return;

          settled = true;

          cleanup();

          resolve();

        };

        const fail = (error: Error) => {

          if (settled) return;

          settled = true;

          cleanup();

          reject(error);

        };

        const abort = () => {

          player.pause();

          finish();

        };

        player.onended = finish;

        player.onerror = () => fail(new Error(`audio_playback_failed_${player.error?.code ?? 'unknown'}`));

        signal.addEventListener('abort', abort, { once: true });

        player.play().catch(error => fail(error instanceof Error ? error : new Error('audio_playback_failed')));

      });

      if (!signal.aborted && run === speechRunRef.current) state.provider = 'doubao';

    } catch (error) {

      if (signal.aborted || run !== speechRunRef.current) return;

      console.warn('[OrbAIChat] TTS playback failed:', error);

      if (state.provider === 'unselected') await fallbackToBrowser();

      else if (!state.warnedAboutSkippedChunk) {

        state.warnedAboutSkippedChunk = true;

        setVoiceError('部分语音播放失败，已继续播放后续内容');

      }

    }

  };



  const toggleVoiceMode = () => {

    if (voiceModeRef.current) {

      voiceModeRef.current = false;

      setVoiceMode(false);

      recognitionRef.current?.abort();

      stopAsr(false);

      stopPlayback();

      setInterimTranscript('');

      return;

    }

    if (!navigator.mediaDevices?.getUserMedia) {

      setVoiceError('当前浏览器无法使用麦克风');

      return;

    }

    voiceModeRef.current = true;

    setVoiceMode(true);

    stopPlayback();

    void startRecognition();

  };



  const handleSend = async (spokenInput?: string, opts?: { resumeAi?: boolean }) => {

    const currentInput = (spokenInput ?? input).trim();

    if (!currentInput || isThinkingRef.current) return;

    const resumeAi = Boolean(opts?.resumeAi);

    stopPlayback();

    window.dispatchEvent(new CustomEvent('ai-user-input', { detail: currentInput }));

    const pendingAssistantId = `stream-${Date.now()}`;

    setMessages(prev => [

      ...prev,

      { role: 'user', content: currentInput },

      { id: pendingAssistantId, role: 'assistant', content: '' },

    ]);

    setInput('');

    setInterimTranscript('');

    setIsThinking(true);

    isThinkingRef.current = true;

    setCurrentEmotion('thinking');

    const pendingStreamId = pendingAssistantId;

    let visibleTimer: ReturnType<typeof setTimeout> | null = null;

    let pendingVisible = '';

    let firstVisibleFlushed = false;

    const speechRun = speechRunRef.current;

    const shouldSpeak = voiceModeRef.current || voiceReplyEnabled;

    let speechBuffer = '';

    let speechRawCount = 0;

    const speechController = new AbortController();

    if (shouldSpeak) ttsAbortRef.current = speechController;

    const speechState: SpeechRunState = { provider: 'unselected', warnedAboutSkippedChunk: false };

    const preparing = new Set<Promise<Blob | null>>();

    const prepareSpeech = async (spoken: string): Promise<Blob | null> => {

      while (preparing.size >= 2) await Promise.race(preparing);

      if (speechController.signal.aborted || speechRun !== speechRunRef.current) return null;

      const task: Promise<Blob | null> = (async () => {

        const maximumAttempts = 3;

        for (let attempt = 0; attempt < maximumAttempts; attempt += 1) {

          if (speechController.signal.aborted || speechRun !== speechRunRef.current) return null;

          try {

            const response = await fetch('/api/doubao-tts', {

              method: 'POST',

              headers: { 'Content-Type': 'application/json' },

              body: JSON.stringify({ text: spoken, voice: 'zh_female_wanwanxiaohe_moon_bigtts' }),

              signal: speechController.signal,

            });

            if (response.ok) {

              const blob = await response.blob();

              if (blob.size > 0 && (blob.type.startsWith('audio/') || !blob.type)) return blob;

              return null;

            }

            const retryable = response.status === 429 || response.status >= 500;

            if (!retryable || attempt === maximumAttempts - 1) return null;

            const serverDelay = retryAfterMilliseconds(response);

            // A long Retry-After means this reply cannot finish in a useful time.
            // Do not hammer the endpoint while the server-side window is closed.
            if (serverDelay !== null && serverDelay > 5_000) return null;

            await waitForRetry(serverDelay ?? 800 * (2 ** attempt), speechController.signal);

          } catch (error) {

            if (speechController.signal.aborted || speechRun !== speechRunRef.current) return null;

            if (attempt === maximumAttempts - 1) return null;

            console.warn('[OrbAIChat] TTS request failed, retrying:', error);

            await waitForRetry(800 * (2 ** attempt), speechController.signal);

          }

        }

        return null;

      })().catch(() => null);

      preparing.add(task);

      try { return await task; } finally { preparing.delete(task); }

    };

    let speechTail = Promise.resolve();

    const queueSpeech = (chunk: string) => {

      if (!shouldSpeak || !chunk.trim()) return;

      const spoken = cleanForSpeech(chunk);

      if (!spoken) return;

      // Prepare upcoming audio while the previous sentence is playing.

      const preparedAudio = prepareSpeech(spoken);

      speechTail = speechTail.then(() => speakChunk(spoken, speechRun, speechController.signal, preparedAudio, speechState));

    };

    const feedSpeech = (complete: string) => {

      if (!shouldSpeak) return;

      speechBuffer += complete.slice(speechRawCount);

      speechRawCount = complete.length;

      let next = takeSpeechChunk(speechBuffer);

      while (next) {

        queueSpeech(next.chunk);

        speechBuffer = next.rest;

        next = takeSpeechChunk(speechBuffer);

      }

    };

    const flushSpeech = () => {

      let next = takeSpeechChunk(speechBuffer, true);

      while (next) {

        queueSpeech(next.chunk);

        speechBuffer = next.rest;

        next = takeSpeechChunk(speechBuffer, true);

      }

    };



    try {

      const apiText = conversationId ? currentInput : `[System Instruction: ${systemInstruction}]\n\n${currentInput}`;

      const res = await fetch('/api/chat', {

        method: 'POST',

        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },

        body: JSON.stringify({

          text: apiText,

          conversationId,

          context: {
            page: pathname,
            pageTitle: document.title,
            pageSummary: (() => {
              try {
                const el = document.querySelector('article') || document.querySelector('main') || document.body;
                const text = (el?.innerText || '').replace(/\s+/g, ' ').trim();
                return text.slice(0, 1800);
              } catch {
                return '';
              }
            })(),
            resumeAi: resumeAi || undefined,
          },

        }),

      });

      if (!res.ok) throw new Error(`chat_http_${res.status}`);



      let fullText = '';

      let messageId: string | undefined;

      if (res.headers.get('content-type')?.includes('text/event-stream') && res.body) {

        const localId = pendingAssistantId;

        const flushVisible = () => {

          visibleTimer = null;

          const content = pendingVisible;

          setMessages(prev => prev.map(msg => msg.id === localId ? { ...msg, content } : msg));

        };

        const reader = res.body.getReader();

        const decoder = new TextDecoder();

        let buffer = '';

        let finished = false;

        while (!finished) {

          const { value, done } = await reader.read();

          buffer += decoder.decode(value || new Uint8Array(), { stream: !done }).replace(/\r\n/g, '\n');

          const blocks = buffer.split('\n\n');

          buffer = blocks.pop() || '';

          for (const block of blocks) {

            for (const line of block.split('\n')) {

              if (!line.startsWith('data:')) continue;

              let event: any;

              try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }

              if (event.type === 'meta' && event.conversationId) rememberConversationId(event.conversationId);

              if (event.type === 'delta' && typeof event.text === 'string') {

                fullText += event.text;

                feedSpeech(fullText);

                const visible = stripEmotionTag(fullText);

                pendingVisible = visible;

                if (!firstVisibleFlushed && visible.trim()) {

                  firstVisibleFlushed = true;

                  if (visibleTimer) { clearTimeout(visibleTimer); visibleTimer = null; }

                  flushVisible();

                } else if (firstVisibleFlushed && !visibleTimer) {

                  visibleTimer = setTimeout(flushVisible, 32);

                }

              }

              if (event.type === 'done') { messageId = event.messageId; finished = true; }

              if (event.type === 'error') throw new Error('chat_stream_error');

            }

          }

          if (done) finished = true;

        }

        if (visibleTimer) { clearTimeout(visibleTimer); visibleTimer = null; }

        if (!fullText.trim()) throw new Error('empty_chat_stream');

        const emotionMatch = fullText.match(emotionTag);

        const emotion = (emotionMatch ? emotionMatch[1] : 'neutral') as Emotion;

        const cleanText = stripEmotionTag(fullText);

        setCurrentEmotion(emotion);

        setMessages(prev => prev.map(msg => msg.id === localId ? { ...msg, serverId: messageId, content: cleanText, emotion } : msg));

        fullText = cleanText;

      } else {

        const data = await res.json();

        if (data.conversationId) rememberConversationId(data.conversationId);

        fullText = String(data.text || '');

        messageId = data.messageId;

        if (!fullText && data.status === 'human_mode') {

          fullText = '当前为人工客服接待中，已收到您的消息，请稍候。如需重新咨询 AI，可回复「转回AI」或再次点击快捷问答。';

        }

        if (!fullText) throw new Error('empty_chat_response');

        setMessages(prev => prev.map(msg => msg.id === pendingAssistantId ? { ...msg, serverId: messageId, content: stripEmotionTag(fullText) } : msg));

        feedSpeech(fullText);

      }

      lastMessageTimeRef.current = new Date().toISOString();

      setIsThinking(false);

      isThinkingRef.current = false;

      flushSpeech();

      if (shouldSpeak && fullText) { await speechTail; if (speechRun === speechRunRef.current) resumeVoiceMode(); }

    } catch (error) {

      if (visibleTimer) clearTimeout(visibleTimer);

      if (shouldSpeak) stopPlayback();

      console.error('Chat failed:', error);

      setMessages(prev => prev.map(msg => msg.id === pendingStreamId

        ? { ...msg, content: '连接暂时中断，请稍后重试。', emotion: 'sad' }

        : msg));

      setCurrentEmotion('sad');

      if (voiceModeRef.current) window.setTimeout(() => { if (voiceModeRef.current) void startRecognition(); }, 500);

    } finally {

      setIsThinking(false);

      isThinkingRef.current = false;

      if (ttsAbortRef.current === speechController) ttsAbortRef.current = null;

    }

  };

  useEffect(() => {

    sendVoiceRef.current = (text: string) => { void handleSend(text); };

  });



  const handleMinimize = () => {

    voiceModeRef.current = false;

    setVoiceMode(false);

    recognitionRef.current?.abort();

    stopAsr(false);

    stopPlayback();

    setIsChatVisible(false);

    if (onClose) onClose();

  };



  const isWelcome = messages.length === 1 && !isThinking;

  const chatWindow = (

    <div className={isStandalone ? "relative w-full h-[600px] max-w-md" : "fixed bottom-3 right-3 left-3 md:left-auto md:bottom-5 md:right-[18px] z-[100] flex flex-col items-end"}>

      {/* Backdrop removed */}

      

      <motion.div 

        key="chat"

        initial={isStandalone ? { opacity: 0, y: 20 } : { opacity: 0, scale: 0.9, y: 20, transformOrigin: "bottom right" }}

        animate={{ opacity: 1, scale: 1, y: 0 }}

        exit={isStandalone ? { opacity: 0, y: 20 } : { opacity: 0, scale: 0.9, y: 20 }}

        className={`w-full md:w-[390px] ${isStandalone ? 'h-[600px]' : 'h-[min(92vh,700px)]'} flex flex-col bg-[radial-gradient(circle_at_90%_95%,#3420aa_0%,#0b2266_35%,#081942_75%)] backdrop-blur-3xl border border-blue-400/80 rounded-[26px] overflow-hidden shadow-[0_25px_80px_rgba(0,0,0,0.65),0_0_35px_rgba(31,91,240,0.55),inset_0_0_40px_rgba(31,91,240,0.1)] relative ${

          !isStandalone ? 'z-50' : ''

        }`}

      >

      <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-blue-500/40 rounded-tl-lg pointer-events-none" />

      <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-blue-500/40 rounded-tr-lg pointer-events-none" />

      <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-blue-500/40 rounded-bl-lg pointer-events-none" />

      <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-blue-500/40 rounded-br-lg pointer-events-none" />

      <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />



      <div className={`px-5 ${isWelcome ? 'pt-4 pb-1' : 'py-4 border-b border-cyan-400/20 bg-gradient-to-r from-[#082b72] via-[#102774] to-[#3520a7]'} flex items-center justify-between`}>

        <div className="flex items-center gap-3">

          {!isWelcome && <OrbAvatar size={48} emotion={currentEmotion} isThinking={isThinking} isListening={isListening} isSpeaking={isAudioPlaying || isVoicePlaying} />}

          <div>

            <h2 className={`${isWelcome ? 'text-2xl' : 'text-lg'} font-bold text-white tracking-wide`}><span className="bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">AI</span> 智能客服</h2>

            {isWelcome ? <p className="mt-1 text-sm tracking-widest text-blue-200/75">随时为您解答问题</p> : <div className="flex items-center gap-2">

              <span className={`w-2 h-2 rounded-full ${isThinking ? 'bg-green-400 animate-pulse' : isListening ? 'bg-red-400 animate-pulse' : (isAudioPlaying ? 'bg-purple-400 animate-pulse' : 'bg-emerald-400')}`} />

              <p className="text-xs text-slate-400">

                {isThinking ? '正在生成回复...' : isListening ? '正在实时识别...' : (isVoicePlaying || isAudioPlaying ? '正在朗读...' : voiceMode ? '语音对话已开启' : '在线 · 随时为您服务')}

              </p>

            </div>}

          </div>

        </div>

        <div className="flex items-center gap-1">

          {isWelcome && <button onClick={handleMinimize} aria-label="最小化聊天窗口" className="p-2 hover:bg-white/10 rounded-full text-blue-100/80"><Minus size={21} /></button>}

          <button onClick={handleMinimize} aria-label="关闭聊天窗口" className="p-2 hover:bg-white/10 rounded-full transition-colors text-blue-100/80 group"><X size={22} className="group-hover:text-white" /></button>

        </div>

      </div>



      <div className={`flex-1 overflow-y-auto scrollbar-hide ${isWelcome ? 'px-5 pt-8 pb-2' : 'px-4 py-5 space-y-4 bg-[radial-gradient(circle_at_top,rgba(42,93,220,0.2)_0%,transparent_60%)]'}`} aria-live="polite">

        {isWelcome && (

          <div className="relative flex flex-col items-center gap-2">

            <div className="pointer-events-none absolute left-1/2 top-28 h-36 w-[140%] -translate-x-1/2 rounded-[50%] border-t border-blue-400/40 bg-gradient-to-b from-blue-600/10 to-transparent" />

            <div className="relative mt-1 flex justify-center">

              <span className="absolute -inset-3 rounded-full border border-blue-400/35" />

              <span className="absolute -inset-6 rounded-full border border-blue-400/20" />

              <img src="/images/ai-customer-portrait.png" alt="AI 客服助手" className="relative h-[116px] w-[116px] rounded-full object-cover shadow-[0_0_28px_rgba(31,172,255,0.7)]" />

              <span className="absolute -right-8 top-1 rounded-2xl rounded-bl-sm border border-violet-300/70 bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1 text-lg font-bold text-white shadow-[0_6px_18px_rgba(105,55,255,0.5)]">HI</span>

            </div>

            <div className="relative text-center"><h3 className="text-[22px] font-bold tracking-wide text-white">我是您的 <span className="bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">AI 客服助手</span></h3><p className="text-xs tracking-widest text-blue-200/75">专业 · 高效 · 7×24小时在线</p></div>

            <div className="relative w-full rounded-2xl border border-blue-400/40 bg-[#0a2a6b]/45 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">

              <div className="mb-1.5 flex items-center justify-between"><div><h4 className="text-sm font-semibold text-white">您可能想问</h4><p className="text-[9px] tracking-widest text-blue-200/60">SUGGESTIONS</p></div><button type="button" onClick={() => setSuggestionPage(page => (page + 1) % suggestionSets.length)} className="inline-flex items-center gap-1 text-xs text-blue-200/75 hover:text-white"><RefreshCw size={14} />换一批</button></div>

              <div className="grid gap-1.5">

                {suggestionSets[suggestionPage].map(({ icon: Icon, text, color }) => (

                  <button key={text} type="button" onClick={() => void handleSend(text, { resumeAi: true })} className="flex min-h-11 items-center gap-2.5 rounded-full border border-blue-400/35 bg-gradient-to-r from-[#12377b] to-[#182e70] px-2 text-left text-[14px] text-blue-50 transition hover:border-cyan-300/80 hover:from-[#1b51aa]">

                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${color}`}><Icon size={17} /></span><span className="flex-1">{text}</span><ChevronRight size={16} className="text-blue-200/70" />

                  </button>

                ))}

              </div>

            </div>

            <div className="relative grid w-full grid-cols-4 gap-1.5 text-center text-[11px] text-blue-50">

              {[{ icon: LayoutGrid, label: '产品与服务' }, { icon: FileText, label: '解决方案' }, { icon: Crown, label: '成功案例' }, { icon: Headphones, label: '人工客服' }].map(({ icon: Icon, label }) => <button key={label} type="button" onClick={() => setInput(label === '人工客服' ? '如何联系人工客服？' : `请介绍${label}`)} className="flex items-center justify-center gap-1 rounded-full border border-blue-400/50 bg-blue-500/10 px-1 py-1.5 hover:bg-blue-500/25"><Icon size={15} className="hidden shrink-0 text-cyan-300 sm:block" /><span className="whitespace-nowrap">{label}</span></button>)}

            </div>

          </div>

        )}

        {(messages.length > 1 || isThinking) && <>

        <AnimatePresence initial={false}>

          {messages.map((msg, idx) => (

            <motion.div key={msg.id || idx} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>

              {msg.role === 'assistant' && <div className="flex items-center gap-2">

                <OrbAvatar size={34} emotion={msg.emotion || 'neutral'} isThinking={isThinking && idx === messages.length - 1} />

                <span className="text-[14px] font-medium text-blue-200/75">AI 助手</span>

              </div>}

              <div className={`flex min-w-0 max-w-[85%] flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>

                {msg.role === 'user' && <span className="px-1 text-[14px] font-medium text-blue-200/75">你</span>}

                <div className={`max-w-full break-words rounded-2xl px-4 py-3 text-[14px] leading-6 shadow-[0_5px_18px_rgba(0,0,0,0.12)] ${msg.role === 'user' ? 'rounded-br-md border border-blue-300/50 bg-gradient-to-br from-[#275ac5] to-[#5035b6] text-white' : 'rounded-bl-md border border-blue-200/80 bg-[#e2edff] text-[#1b2e4c]'}`}>

                  {msg.content ? (

                    msg.role === 'user' ? <div className="whitespace-pre-wrap text-white">{msg.content}</div> :

                    <div className="prose prose-sm max-w-none !text-[14px] !leading-6 [&_*]:!text-[14px] [&_*]:!leading-6 prose-p:my-0 prose-ul:my-2 prose-ol:my-2 prose-a:text-blue-700"><ReactMarkdown>{msg.content}</ReactMarkdown></div>

                  ) : (

                    <div className="flex items-center gap-2 text-slate-500" role="status">

                      <span className="flex gap-1" aria-hidden="true"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse [animation-delay:150ms]" /><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse [animation-delay:300ms]" /></span>

                      正在整理回复…

                    </div>

                  )}

                </div>

              </div>

            </motion.div>

          ))}

        </AnimatePresence>

        </>}

        <div ref={messagesEndRef} />

      </div>



      <div className={`relative px-5 pb-4 pt-3 ${isWelcome ? 'bg-transparent' : 'bg-[#081a45]/95 border-t border-blue-400/20'}`}>

        {isListening && (

          <div className="absolute -top-8 left-0 right-0 flex justify-center items-center gap-1 pointer-events-none h-8 bg-gradient-to-t from-red-500/10 to-transparent">

            {[...Array(12)].map((_, i) => (

              <motion.div key={i} animate={{ height: [4, 16, 4] }} transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.05, ease: "easeInOut" }} className="w-1 bg-red-400/60 rounded-full" />

            ))}

          </div>

        )}

        <div className="relative flex items-center gap-2">

          <button type="button" onClick={isWelcome ? toggleVoiceMode : toggleListening} aria-label={isWelcome ? (voiceMode ? '结束语音对话' : '开启语音对话') : (isListening ? '停止语音输入' : '开始语音输入')} title={isWelcome ? '语音对话' : '语音输入'}

            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-all shadow-[0_0_14px_rgba(47,115,255,0.5)] ${isListening || voiceMode ? 'border-cyan-300 bg-blue-500/35 text-white animate-pulse' : 'border-blue-400/75 bg-gradient-to-br from-[#1261c9] to-[#17246b] text-white hover:border-cyan-300'}`}>

            {isWelcome ? <AudioLines size={22} /> : isListening ? <MicOff size={20} /> : <Mic size={20} />}

          </button>

          <input

            type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void handleSend(); }}

            placeholder={isListening ? '正在实时识别...' : '请输入您的问题...'}

            className={`min-w-0 w-full bg-[#10285d]/90 border ${isListening ? 'border-cyan-300 shadow-[0_0_16px_rgba(96,165,250,0.3)]' : 'border-blue-400/45'} rounded-full py-3 pl-5 pr-20 text-sm text-white placeholder:text-blue-200/60 focus:outline-none focus:border-cyan-300 transition-all`}

          />

          <div className="absolute right-1.5 flex items-center gap-1">

            <button type="button" onClick={() => setInput(value => `${value}😊`)} aria-label="插入表情" className="rounded-full p-1.5 text-blue-200/75 hover:text-white"><Smile size={18} /></button>

            <button type="button" onClick={() => void handleSend()} disabled={!input.trim() || isThinking} aria-label="发送消息"

              className="p-2 bg-gradient-to-br from-blue-500 to-violet-600 hover:from-cyan-500 disabled:opacity-70 text-white rounded-full transition-all shadow-[0_0_15px_rgba(76,102,255,0.6)]">

              <Send size={16} />

            </button>

          </div>

        </div>

        {isWelcome ? <div className="mt-3 flex items-center justify-center gap-2 text-xs tracking-[0.2em] text-blue-200/65"><span className="h-px w-9 bg-blue-400/50" />用技术解决真实世界的问题<span className="h-px w-9 bg-blue-400/50" /></div> : <div className="mt-2 flex items-center justify-between gap-2">

          <div className="flex items-center gap-2">

          <button type="button" onClick={toggleVoiceMode} aria-pressed={voiceMode}

            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] transition-colors ${voiceMode ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200' : 'border-blue-500/20 bg-blue-500/5 text-blue-300 hover:bg-blue-500/15'}`}>

            <AudioLines size={14} />{voiceMode ? '结束语音对话' : '开启语音对话'}

          </button>

          <button type="button" onClick={() => { setVoiceReplyEnabled(enabled => !enabled); stopPlayback(); }} aria-pressed={voiceReplyEnabled} title={voiceReplyEnabled ? '关闭语音回复' : '开启语音回复'}

            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] transition-colors ${voiceReplyEnabled ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200' : 'border-slate-500/30 bg-slate-500/10 text-slate-400'}`}>

            {voiceReplyEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}{voiceReplyEnabled ? '语音回复已开' : '语音回复已关'}

          </button>

          </div>

          <span className="truncate text-[10px] text-blue-300/70" aria-live="polite">

            {voiceError || (interimTranscript ? `识别中：${interimTranscript}` : voiceMode ? '说完后自动发送，回复将语音播报' : '')}

          </span>

        </div>}

      </div>

    </motion.div>

    </div>

  );



  const avatarWidget = (

    <motion.div 

      key="avatar" initial={{ opacity: 0, scale: 0.5, y: 100 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.5, y: 100 }}

      className={isStandalone ? 'relative' : 'fixed z-50 flex flex-col items-center justify-center bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 md:bottom-7 md:right-7'}

    >

      <div className="relative group flex flex-col items-center gap-2">

        {!isStandalone && (

          <AnimatePresence mode="wait">

            {isGreetingVisible && <motion.button

              key="welcome-tip"

              type="button"

              onClick={handleProactiveWidgetClick}

              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 14, y: 4 }}

              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0, y: 0 }}

              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 12, y: 4 }}

              transition={reduceMotion ? { duration: 0.12 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }}

              whileHover={reduceMotion ? undefined : { scale: 1.04, x: -3 }}

              whileTap={{ scale: 0.96 }}

              className="absolute right-[44px] bottom-[88px] w-max max-w-[calc(100vw-76px)] rounded-[21px] border border-[#e5edff] bg-gradient-to-b from-white to-[#f8fbff] px-[18px] py-[9px] text-sm font-semibold text-[#18346b] shadow-[0_5px_18px_rgba(56,125,255,0.2),0_1px_4px_rgba(17,45,105,0.1)] cursor-pointer"

              aria-label={proactiveState === 'invite' ? '播放网站介绍' : proactiveState === 'playing' ? '跳过网站介绍' : '有问题找我，打开聊天'}

            >

              <span className={proactiveState === 'playing' ? 'line-clamp-2 block max-w-[62vw] whitespace-normal text-left leading-5 md:max-w-[360px]' : 'block whitespace-nowrap'}>{proactiveCaption}</span>

              <span className="absolute -bottom-[5px] right-[17px] h-2.5 w-2.5 rotate-45 border-b border-r border-[#e5edff] bg-[#f8fbff]" />

            </motion.button>}

          </AnimatePresence>

        )}

        {!isStandalone && proactiveState === 'playing' && (
          <div className="absolute right-[45px] bottom-[52px] flex gap-1.5">
            <button type="button" onClick={() => setProactiveMuted(value => !value)} className="rounded-full border border-blue-100 bg-white p-2 text-[#18346b] shadow" aria-label={proactiveMuted ? '恢复声音' : '静音'}>{proactiveMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
            <button type="button" onClick={skipProactiveWelcome} className="rounded-full border border-blue-100 bg-white p-2 text-[#18346b] shadow" aria-label="跳过介绍"><SkipForward size={15} /></button>
          </div>
        )}

        <OrbAvatar size={80} emotion={currentEmotion} isThinking={isThinking} isListening={isListening} isSpeaking={isAudioPlaying || isVoicePlaying} onClick={handleProactiveWidgetClick} isFloating={true} />

      </div>

    </motion.div>

  );



  return (

    <AnimatePresence mode="wait">

      {isChatVisible ? chatWindow : avatarWidget}

    </AnimatePresence>

  );

};



export default OrbAIChat;





