'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageSquare, User, Settings, Search, Trash2, RefreshCw } from 'lucide-react';
import ChatWindow from './components/ChatWindow';
import { useRouter } from 'next/navigation';

interface Conversation {
  id: string;
  status: string;
  summary: string | null;
  updatedAt: string;
  _count: {
    messages: number;
  };
  visitor: {
    ip: string;
    location: string | null;
  } | null;
}

export default function CustomerServicePage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [clearing, setClearing] = useState(false);
  const [unread, setUnread] = useState(0);
  const router = useRouter();

  const fetchConversations = useCallback(async () => {
    try {
      const [listResponse, unreadResponse] = await Promise.all([
        fetch('/api/admin/conversations', { cache: 'no-store' }),
        fetch('/api/admin/messages/unread', { cache: 'no-store' }),
      ]);
      if (listResponse.ok) setConversations(await listResponse.json());
      if (unreadResponse.ok) {
        const data = await unreadResponse.json();
        setUnread(Number(data.count ?? data.unreadCount ?? 0));
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchConversations();
    // Refresh list periodically
    const interval = setInterval(fetchConversations, 10000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  const filteredConversations = conversations.filter(conv => 
    conv.visitor?.ip.includes(searchTerm) || 
    conv.summary?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    conv.visitor?.location?.includes(searchTerm)
  );

  const handleClearAll = async () => {
    if (!confirm('确定要清空所有聊天记录吗？此操作不可恢复！')) return;
    setClearing(true);
    try {
      const res = await fetch('/api/admin/conversations/clear', { method: 'DELETE' });
      if (res.ok) {
        setConversations([]);
        setSelectedId(null);
        alert('已清空所有记录');
      } else {
        const data = await res.json();
        alert('清空失败: ' + (data.error || res.statusText));
      }
    } catch (e) {
      console.error(e);
      alert('操作出错');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="h-[calc(100dvh-8rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col overflow-hidden md:h-full md:min-h-0">
      {/* Page Header Actions */}
      <div className="hidden md:flex justify-between items-center mb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-bold text-white">客服对话系统</h1>
          <p className="text-gray-400 mt-2">管理所有访客的智能语音对话记录</p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/admin/customer-service/prompts"
            className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <MessageSquare size={16} />
            <span className="text-sm font-medium">Prompt 模板</span>
          </Link>
          <Link
            href="/admin/customer-service/settings"
            className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-cyan-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Settings size={16} />
            <span className="text-sm font-medium">系统设置</span>
          </Link>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden bg-gray-950 md:rounded-2xl md:border md:border-gray-800 md:shadow-2xl">
        {/* Left Sidebar - List */}
      <div className="w-full md:w-80 flex flex-col md:border-r border-gray-800 bg-gray-900/90">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-gray-200">消息列表 {unread > 0 && <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">{unread}</span>}</h1>
            <button type="button" onClick={() => { setLoading(true); void fetchConversations(); }} className="p-2 text-gray-400 hover:text-white" aria-label="刷新消息"><RefreshCw size={18} /></button>
          </div>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
            <input 
              type="text" 
              placeholder="搜索访客或消息..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-gray-800/90 text-gray-200 text-sm border border-gray-700 rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-purple-500/50"
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-purple-500"></div>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="text-center py-10 text-gray-500 text-sm">
              暂无对话记录
            </div>
          ) : (
            <div className="divide-y divide-gray-800/50">
              {filteredConversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => window.matchMedia('(max-width: 767px)').matches ? router.push(`/admin/customer-service/${conv.id}`) : setSelectedId(conv.id)}
                  className={`w-full text-left p-4 hover:bg-gray-800/90 transition-colors flex gap-3 ${
                    selectedId === conv.id ? 'bg-gray-800/90 border-l-2 border-purple-500' : 'border-l-2 border-transparent'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-400 shrink-0">
                    <User size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="text-sm font-medium text-gray-200 truncate">
                        {conv.visitor?.ip || 'Unknown'}
                      </h3>
                      <span className="text-xs text-gray-500">
                        {new Date(conv.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 truncate mb-1">
                      {conv.summary || conv.visitor?.location || '新对话'}
                    </p>
                    <div className="flex items-center gap-2">
                      {conv.status === 'active' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 border border-green-500/10">
                          进行中
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        
        {/* Sidebar Footer */}
        <div className="p-3 border-t border-gray-800 text-xs text-center text-gray-600 bg-gray-900/90 flex justify-between items-center px-4">
          <span>共 {conversations.length} 个对话</span>
          {conversations.length > 0 && (
            <button 
              onClick={handleClearAll}
              disabled={clearing}
              className="flex items-center gap-1 text-red-500/70 hover:text-red-400 transition-colors disabled:opacity-50"
              title="清空所有记录"
            >
              <Trash2 size={12} />
              <span>{clearing ? '清空中...' : '清空'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Right Content - Chat Window */}
      <div className="hidden md:flex flex-1 flex-col h-full bg-gray-950/90">
        <ChatWindow conversationId={selectedId} />
      </div>
      </div>
    </div>
  );
}
