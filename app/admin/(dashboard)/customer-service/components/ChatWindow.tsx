'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { User, Bot, MapPin, Calendar, MoreVertical, Send } from 'lucide-react';

interface Message {
  id: string;
  role: string;
  content: string;
  contentType: string;
  createdAt: string;
}

interface ConversationDetail {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  visitor: {
    ip: string;
    location: string | null;
    userAgent: string | null;
    visitTime: string;
  } | null;
  messages: Message[];
}

interface ChatWindowProps {
  conversationId: string | null;
  headerActions?: React.ReactNode;
}

export default function ChatWindow({ conversationId, headerActions }: ChatWindowProps) {
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await fetch(`/api/admin/conversations/${id}/read`, { method: 'POST' });
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  }, []);

  const fetchDetail = useCallback(async () => {
    if (!conversationId) return;
    try {
      const res = await fetch(`/api/admin/conversations/${conversationId}`);
      if (res.ok) {
        const data = await res.json();
        setConversation(data);
        void markAsRead(conversationId);
      }
    } catch (error) {
      console.error('Error loading detail:', error);
    } finally {
      setLoading(false);
    }
  }, [conversationId, markAsRead]);

  useEffect(() => {
    if (conversationId) {
      setLoading(true);
      fetchDetail();
    } else {
      setConversation(null);
    }
  }, [conversationId, fetchDetail]);

  useEffect(() => {
    if (!conversationId) return;
    
    // Poll every 5 seconds for new messages
    const interval = setInterval(fetchDetail, 5000);
    return () => clearInterval(interval);
  }, [conversationId, fetchDetail]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [conversation?.messages.length]);

  const handleSend = async () => {
    if (!replyText.trim() || !conversationId) return;
    setSending(true);
    try {
      const res = await fetch(`/api/admin/conversations/${conversationId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: replyText }),
      });
      if (res.ok) {
        setReplyText('');
        fetchDetail();
        
        // Broadcast to frontend for immediate local update
        const channel = new BroadcastChannel('ai-interaction-channel');
        channel.postMessage({ 
            type: 'admin-reply', 
            text: replyText,
            conversationId: conversationId
        });
        setTimeout(() => channel.close(), 100);
      }
    } catch (e) {
      console.error(e);
      alert('发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!conversationId) {
    return (
      <div className="h-full flex flex-col bg-gray-900/20 rounded-2xl border border-gray-800/50 relative">
        {headerActions && (
          <div className="absolute top-4 right-4 flex gap-2 z-10">
            {headerActions}
          </div>
        )}
        <div className="flex-1 flex items-center justify-center text-gray-500">
          <div className="text-center">
            <Bot size={48} className="mx-auto mb-4 opacity-50" />
            <p>请选择左侧对话开始聊天</p>
          </div>
        </div>
      </div>
    );
  }

  if (loading && !conversation) {
    return (
      <div className="h-full flex flex-col bg-gray-900/90 rounded-2xl border border-gray-800 overflow-hidden relative">
        {headerActions && (
          <div className="absolute top-4 right-4 flex gap-2 z-10">
            {headerActions}
          </div>
        )}
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500"></div>
        </div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="h-full flex flex-col bg-gray-900/90 rounded-2xl border border-gray-800 overflow-hidden relative">
         {headerActions && (
          <div className="absolute top-4 right-4 flex gap-2 z-10">
            {headerActions}
          </div>
        )}
        <div className="flex-1 flex items-center justify-center text-gray-400">
          Conversation not found
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-900/90 md:rounded-2xl md:border md:border-gray-800 overflow-hidden">
      {/* Header */}
      <div className="px-4 md:px-6 py-3 md:py-4 border-b border-gray-800 bg-gray-900/90 flex justify-between items-center gap-2">
        <div>
          <h2 className="text-sm md:text-lg font-bold text-gray-200 flex items-center gap-2 md:gap-3">
            访客 {conversation.visitor?.ip || 'Unknown'}
            <span className={`text-xs px-2 py-0.5 rounded-full border ${
              conversation.status === 'active' 
                ? 'bg-green-500/20 text-green-400 border-green-500/20' 
                : 'bg-gray-500/20 text-gray-400 border-gray-500/20'
            }`}>
              {conversation.status === 'active' ? '进行中' : '已结束'}
            </span>
          </h2>
          <div className="flex items-center gap-2 md:gap-4 mt-1 text-[10px] md:text-xs text-gray-500">
            <span className="flex items-center gap-1"><MapPin size={12} /> {conversation.visitor?.location || '未知位置'}</span>
            <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(conversation.createdAt).toLocaleString('zh-CN')}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {headerActions}
          <button className="hidden md:block p-2 hover:bg-gray-800 rounded-lg text-gray-400 transition-colors">
            <MoreVertical size={20} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 md:p-6 space-y-4 md:space-y-6 custom-scrollbar bg-gray-900/20" ref={scrollRef}>
        {conversation.messages.length === 0 ? (
          <div className="text-center text-gray-500 py-20">暂无消息记录</div>
        ) : (
          conversation.messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div className={`flex max-w-[92%] md:max-w-[85%] gap-2 md:gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isUser ? 'bg-indigo-500/20 text-indigo-400' : 'bg-purple-500/20 text-purple-400'
                  }`}>
                    {isUser ? <User size={16} /> : <Bot size={16} />}
                  </div>
                  <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                      isUser 
                        ? 'bg-indigo-600 text-white rounded-tr-none' 
                        : 'bg-gray-800 text-gray-200 rounded-tl-none'
                    }`}>
                      {msg.content}
                    </div>
                    <span className="text-[10px] text-gray-600 mt-1 px-1">
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Input Area */}
      <div className="p-3 md:p-4 bg-gray-900/90 border-t border-gray-800 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2">
          <textarea
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入回复内容..."
            className="flex-1 bg-gray-800/90 text-gray-200 placeholder-gray-500 border border-gray-700 rounded-xl px-4 py-3 focus:outline-none focus:border-purple-500/50 focus:bg-gray-800 transition-all resize-none h-[52px]"
          />
          <button
            onClick={handleSend}
            disabled={sending || !replyText.trim()}
            className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl px-4 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-all w-[52px]"
          >
            {sending ? (
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-white/30 border-t-white"></div>
            ) : (
              <Send size={20} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
