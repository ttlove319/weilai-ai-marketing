
import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../services/api';
import { User } from '../types';
import CreatePostModal from '../components/CreatePostModal';

interface AIChatProps {
  initialMessage?: string | null;
  onMessageConsumed?: () => void;
  onViewArticle?: (articleId: string) => void;
}

const AIChat: React.FC<AIChatProps> = ({ initialMessage, onMessageConsumed, onViewArticle }) => {
  const DEFAULT_MESSAGES = [
    { role: 'assistant', text: '你好！我是你的 AI 助手。你可以打字或者点击下方的麦克风跟我说话。' },
    { role: 'user', text: '你能帮我总结一下今天的科技新闻吗？' },
    { role: 'assistant', text: '当然可以！今天最受关注的是通用人工智能的最新进展，以及智能机器人在医疗领域的应用。你想深入了解哪一个？' },
  ];
  const STORAGE_KEY = 'app_chat_history';

  const [messages, setMessages] = useState<any[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error('Failed to parse chat history', e);
        }
      }
    }
    return DEFAULT_MESSAGES;
  });

  // Save messages to local storage whenever they change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);

  const [inputText, setInputText] = useState("");
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [transcription, setTranscription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [generatedArticle, setGeneratedArticle] = useState<{title: string, content: string} | null>(null);

  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    api.getMe().then(data => {
      if (data && data.user) {
        setUser(data.user);
      }
    });
  }, []);


  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (initialMessage && initialMessage.trim()) {
      handleSendMessage(initialMessage, { resumeAi: true });
      if (onMessageConsumed) onMessageConsumed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage]);

  const playTTS = async (text: string) => {
    try {
      const res = await fetch('/api/doubao/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      if (!res.ok) throw new Error(`TTS ${res.status}`);
      const blob = await res.blob();
      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.muted = false;
      audioRef.current.volume = 1.0;
      audioRef.current.preload = 'auto';
      const url = URL.createObjectURL(blob);
      audioRef.current.src = url;
      audioRef.current.onended = () => URL.revokeObjectURL(url);
      await audioRef.current.play();
    } catch (e) {
      console.error('Mobile TTS error', e);
    }
  };

  const handleSendMessage = async (text?: string, opts?: { resumeAi?: boolean }) => {
    const content = typeof text === 'string' ? text : inputText;
    if (!content.trim()) return;
    
    const userText = content;
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    if (typeof text !== 'string') setInputText("");
    setIsLoading(true);

    // Detect intent
    const isCreationIntent = /写|创作|生成|文章|报告|总结|summary|write|create|article|post/i.test(userText);
    const timeoutDuration = isCreationIntent ? 60000 : 45000; // 60s for creation, 45s for chat

    // Set timeout
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
        setIsLoading(false);
        const timeoutMsg = isCreationIntent ? '⚠️ 创作超时，请重试' : '⚠️ 请求超时，请检查网络';
        setMessages(prev => [...prev, { role: 'assistant', text: timeoutMsg }]);
    }, timeoutDuration);

    try {
      const data = await api.sendMessage(userText, conversationId || undefined, { resumeAi: opts?.resumeAi });

      // Clear timeout on success
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      setMessages(prev => [...prev, { role: 'assistant', text: data.text, action: data.action }]); 
      
      if (data.action === 'SHOW_PUBLISH_BUTTON') {
         // Extract title logic
         let title = 'AI 生成文章';
         const responseText = data.text; // Renamed to avoid shadowing 'text' arg
         
         // 1. Try Markdown H1
         const h1Match = responseText.match(/^#\s+(.+)$/m);
         if (h1Match) {
            title = h1Match[1];
         } else {
            // 2. Try **Title: ...** pattern
            const boldTitleMatch = responseText.match(/\*\*(?:标题|Title)：\s*(.+?)\*\*/i);
            if (boldTitleMatch) {
               title = boldTitleMatch[1];
            } else {
               // 3. Fallback to first non-empty line (max 20 chars)
               const firstLine = responseText.split('\n').find((l: string) => l.trim().length > 0);
               if (firstLine) {
                  title = firstLine.replace(/^[#*>\s]+/, '').substring(0, 30);
                  if (firstLine.length > 30) title += '...';
               }
            }
         }
         
         setGeneratedArticle({ title, content: data.text });
         setTimeout(() => setShowPublishModal(true), 1000); // Small delay for UX
      }

      setIsLoading(false);
    } catch (error: any) {
      console.error("Chat error", error);
      const msg = error.message && error.message.includes('API Error') ? 
         `连接遇到问题: ${error.message.replace('API Error: ', '')}` : 
         '抱歉，我现在无法连接到大脑。请检查网络设置或稍后重试。';
      
      setMessages(prev => [...prev, { role: 'assistant', text: msg }]);
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    if (window.confirm('确定要清空历史聊天记录吗？')) {
      setMessages(DEFAULT_MESSAGES);
    }
  };

  const toggleVoice = () => {
    setIsVoiceMode(!isVoiceMode);
    if (!isVoiceMode) {
      setTranscription("正在倾听您的声音...");
      // In a real implementation, start navigation.mediaDevices.getUserMedia and setup Gemini Live API
    }
  };

  return (
    <div className="h-full bg-[#02040a] flex flex-col pt-6 relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 blur-[100px] rounded-full"></div>
        <div className="absolute bottom-[10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 blur-[100px] rounded-full"></div>
      </div>

      <header className="px-8 mb-6 relative z-10 flex justify-between items-center">
        <div>
          <div className="flex items-center space-x-3">
            <div className={`w-2 h-2 rounded-full ${isVoiceMode ? 'bg-red-500 animate-ping shadow-[0_0_10px_#ef4444]' : 'bg-green-500 animate-pulse shadow-[0_0_10px_#22c55e]'}`}></div>
            <h2 className="text-xl font-black text-white uppercase tracking-[0.2em]">AI Intelligence</h2>
          </div>
          <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1 ml-5">
            {isVoiceMode ? 'Voice Stream Active' : 'Neural Network Ready'}
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          {isVoiceMode && (
            <button 
              onClick={() => setIsVoiceMode(false)}
              className="text-[10px] font-black text-white/40 uppercase tracking-widest border border-white/10 px-3 py-1 rounded-full hover:bg-white/5 transition-colors"
            >
              切换文本
            </button>
          )}

          <button 
              onClick={handleClearHistory}
              className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors"
              title="清空历史记录"
          >
              <i className="fas fa-trash-alt text-xs"></i>
          </button>
        </div>
      </header>

      {/* Voice Mode Visualizer Overlay */}
      {isVoiceMode && (
        <div className="absolute inset-0 z-40 bg-[#02040a]/80 backdrop-blur-2xl flex flex-col items-center justify-center pt-24 pb-48">
          <div className="relative flex items-center justify-center mb-12">
            <div className="absolute w-48 h-48 bg-blue-600/20 rounded-full blur-3xl animate-pulse"></div>
            <div className="relative w-32 h-32 rounded-full border border-blue-500/30 flex items-center justify-center">
              <div className="flex space-x-2 items-end h-12">
                {[1, 2, 3, 4, 5, 4, 3, 2, 1].map((h, i) => (
                  <div 
                    key={i} 
                    className="w-1.5 bg-blue-500 rounded-full animate-voice-bar" 
                    style={{ 
                      height: `${h * 15}%`, 
                      animationDelay: `${i * 0.1}s`,
                      boxShadow: '0 0 10px rgba(59, 130, 246, 0.5)'
                    }}
                  ></div>
                ))}
              </div>
            </div>
          </div>
          <p className="text-white text-xl font-medium px-12 text-center leading-relaxed">
            {transcription}
          </p>
          <div className="mt-auto">
            <button 
              onClick={toggleVoice}
              className="w-20 h-20 rounded-full bg-red-500 flex items-center justify-center shadow-[0_0_30px_rgba(239,68,68,0.4)] active:scale-90 transition-transform"
            >
              <i className="fas fa-stop text-white text-2xl"></i>
            </button>
            <p className="text-center mt-4 text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">点击停止对话</p>
          </div>
        </div>
      )}

      <style>{`
        @keyframes voice-bar {
          0%, 100% { transform: scaleY(1); }
          50% { transform: scaleY(2.5); }
        }
        .animate-voice-bar {
          animation: voice-bar 1s ease-in-out infinite;
        }
      `}</style>

      {/* Message History */}
      <div className="flex-1 overflow-y-auto px-6 space-y-6 hide-scrollbar pb-48 relative z-10 w-full">
        {messages.map((msg, i) => (
          <div key={i} className={`flex relative group mb-8 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div 
              className={`max-w-[80%] p-4 rounded-3xl text-sm font-medium leading-relaxed ${
                msg.role === 'user' 
                ? 'bg-blue-600 text-white rounded-tr-none shadow-lg' 
                : 'bg-white/5 backdrop-blur-xl text-gray-200 border border-white/10 rounded-tl-none'
              }`}
            >
              <div className={`prose prose-sm max-w-none ${msg.role === 'user' ? 'prose-invert text-white' : 'prose-invert text-gray-200'}`}>
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({node, ...props}) => {
                        if (props.href && props.href.startsWith('app://article/')) {
                            const articleId = props.href.replace('app://article/', '');
                            return (
                                <button 
                                    onClick={() => onViewArticle && onViewArticle(articleId)}
                                    className="text-blue-400 hover:text-blue-300 font-bold underline cursor-pointer inline-flex items-center gap-1"
                                >
                                    {props.children} <i className="fas fa-arrow-right text-xs"></i>
                                </button>
                            );
                        }
                        return <a {...props} className="text-blue-300 hover:text-blue-200 underline" target="_blank" rel="noopener noreferrer" />;
                    },
                    code: ({node, inline, className, children, ...props}: any) => {
                       return inline ? (
                          <code className="bg-white/20 px-1 py-0.5 rounded text-xs font-mono" {...props}>{children}</code>
                       ) : (
                          <code className="block bg-black/30 p-2 rounded-lg text-xs font-mono overflow-x-auto my-2" {...props}>{children}</code>
                       )
                    },
                    p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />
                  }}
                >
                  {msg.text}
                </ReactMarkdown>
              </div>
              {msg.role === 'assistant' && (
                <div className="mt-3 flex items-center gap-3">
                  <button
                    onClick={() => playTTS(msg.text)}
                    className="text-xs px-3 py-1 rounded-full bg-blue-600/80 text-white border border-blue-400/40 hover:bg-blue-500"
                  >
                    🔊 播放
                  </button>
                </div>
              )}
            </div>
            
            {/* Publish Button for Assistant Messages (Only if action is present or specific condition met) */}
            {msg.role === 'assistant' && (msg.action === 'SHOW_PUBLISH_BUTTON' || (user?.role === 'admin' && msg.text.length > 200)) && (
               <div className="absolute -bottom-8 left-0 flex gap-2 opacity-100 transition-opacity z-20">
                  <button 
                    onClick={() => {
                        let title = 'AI 生成文章 ' + new Date().toLocaleTimeString();
                        const text = msg.text;
                        
                        const h1Match = text.match(/^#\s+(.+)$/m);
                        if (h1Match) {
                           title = h1Match[1];
                        } else {
                           const boldTitleMatch = text.match(/\*\*(?:标题|Title)：\s*(.+?)\*\*/i);
                           if (boldTitleMatch) {
                              title = boldTitleMatch[1];
                           } else {
                              const firstLine = text.split('\n').find((l: string) => l.trim().length > 0);
                              if (firstLine) {
                                 title = firstLine.replace(/^[#*>\s]+/, '').substring(0, 30);
                                 if (firstLine.length > 30) title += '...';
                              }
                           }
                        }

                        setGeneratedArticle({ title, content: msg.text });
                        setShowPublishModal(true);
                    }}
                    className="bg-blue-600/90 text-white text-xs px-4 py-1.5 rounded-full border border-blue-400/30 flex items-center gap-2 hover:bg-blue-500 shadow-lg backdrop-blur-sm"
                  >
                     <i className="fas fa-edit"></i> 发布文章
                  </button>
               </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl rounded-tl-none p-4 flex items-center space-x-3">
                <div className="relative flex items-center justify-center w-6 h-6">
                    <div className="absolute w-full h-full border-2 border-blue-500/30 rounded-full"></div>
                    <div className="absolute w-full h-full border-2 border-t-blue-500 rounded-full animate-spin"></div>
                </div>
                <span className="text-gray-300 text-sm font-medium">
                  {/写|创作|生成|文章|报告|总结|summary|write|create|article|post/i.test(messages[messages.length - 1]?.text || '') 
                    ? "启动创作中，请稍后..." 
                    : "思考中..."}
                </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Integrated Input Area */}
      <div className="absolute bottom-24 left-0 right-0 px-6 z-20 pointer-events-auto">
        {/* ... existing input code ... */}
        <div className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-full p-2 flex items-center space-x-2 shadow-2xl">
          <button  
            onClick={toggleVoice}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isVoiceMode ? 'bg-red-500 text-white' : 'bg-white/5 text-blue-400 hover:text-blue-300'}`}
          >
            <i className={`fas ${isVoiceMode ? 'fa-stop' : 'fa-microphone'}`}></i>
          </button>
          
          <input 
            type="text" 
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="问我任何问题..." 
            className="flex-1 bg-transparent border-none outline-none text-white text-sm font-medium placeholder:text-white/20 px-2"
          />
          
          <button 
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim() || isLoading}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
              inputText.trim() && !isLoading
                ? 'bg-blue-600 text-white shadow-lg active:scale-90' 
                : 'bg-white/5 text-white/20 cursor-not-allowed'
            }`}
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <i className="fas fa-paper-plane text-xs"></i>
            )}
          </button>
        </div>
      </div>

      {showPublishModal && generatedArticle && (
        <CreatePostModal 
          onClose={() => setShowPublishModal(false)}
          onSuccess={(post: any) => {
             setShowPublishModal(false);
             const viewLink = post && post.id ? ` [浏览此文章](app://article/${post.id})` : '';
             setMessages(prev => [...prev, { role: 'system', text: `✅ 文章已成功发布！您可以在“探索”中查看。${viewLink}` }]);
          }}
          initialData={generatedArticle}
        />
      )}
    </div>
  );
};

export default AIChat;
