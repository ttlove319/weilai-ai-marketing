"use client";

import { useEffect, useState } from 'react';
import { Trash2, RefreshCw, Check, X, Pin, PinOff, Eye, CheckCircle, XCircle, Edit2, Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CATEGORIES } from '../../../mobile-client/constants';

type UserPost = {
  id: number;
  title: string;
  content: string;
  status: string;
  isTop: boolean;
  categoryId: string | null;
  createdAt: string;
  user: {
    nickname: string | null;
    username: string;
    avatar: string | null;
  };
};

export default function PostsManager() {
  const [items, setItems] = useState<UserPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [editingPost, setEditingPost] = useState<UserPost | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('search') || '';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;

    try {
        const res = await fetch(`/api/admin/posts/${editingPost.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: editingPost.title,
                content: editingPost.content,
                categoryId: editingPost.categoryId,
                status: editingPost.status,
                isTop: editingPost.isTop
            })
        });

        if (res.ok) {
            setItems(prev => prev.map(item => 
                item.id === editingPost.id ? { ...item, ...editingPost } : item
            ));
            setEditingPost(null);
            router.refresh();
        } else {
            alert('保存失败');
        }
    } catch (error) {
        console.error(error);
        alert('保存出错');
    }
  };

  const load = async () => {
    setLoading(true);
    const q = searchParams.get('search') || '';
    const f = filterStatus;
    
    console.log('Loading posts with:', { f, q });
    try {
      const params = new URLSearchParams();
      if (f !== 'all') params.set('status', f);
      if (q) params.set('search', q);
      
      const url = `/api/admin/posts?${params.toString()}`;
      console.log('Fetching posts from:', url);
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        console.log('Posts fetched:', data.posts.length);
        setItems(data.posts || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filterStatus, searchParams]);

  const updateStatus = async (id: number, status: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const res = await fetch(`/api/admin/posts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    
    if (res.ok) {
      setItems(prev => prev.map(item => 
        item.id === id ? { ...item, status } : item
      ));
      router.refresh();
    } else {
      alert('操作失败');
    }
  };

  const remove = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确定删除该文章？')) return;
    const res = await fetch(`/api/admin/posts/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setItems(prev => prev.filter(p => p.id !== id));
      router.refresh();
    } else {
      alert('删除失败');
    }
  };

  const toggleTop = async (id: number, e: React.MouseEvent, currentTop: boolean) => {
    e.stopPropagation();
    const res = await fetch(`/api/admin/posts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isTop: !currentTop })
    });
    
    if (res.ok) {
      setItems(prev => prev.map(item => 
        item.id === id ? { ...item, isTop: !currentTop } : item
      ));
    } else {
      alert('操作失败');
    }
  };

  const toggleSelect = (id: number) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      const allIds = new Set(items.map(i => i.id));
      setSelectedIds(allIds);
    }
  };

  const deleteSelected = async () => {
    if (!confirm(`确定要删除选中的 ${selectedIds.size} 篇文章吗？`)) return;
    const promises = Array.from(selectedIds).map(id => 
        fetch(`/api/admin/posts/${id}`, { method: 'DELETE' })
    );
    await Promise.all(promises);
    setItems(prev => prev.filter(p => !selectedIds.has(p.id)));
    setSelectedIds(new Set());
    setIsSelectionMode(false);
    router.refresh();
  };

  const approveSelected = async () => {
    if (!confirm(`确定要通过选中的 ${selectedIds.size} 篇文章吗？`)) return;
    const promises = Array.from(selectedIds).map(id => 
        fetch(`/api/admin/posts/${id}`, { 
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'published' })
        })
    );
    await Promise.all(promises);
    load(); // Reload to refresh status
    setSelectedIds(new Set());
    setIsSelectionMode(false);
  };

  return (
    <div className="space-y-5 pb-20 md:space-y-6">
      <div className="flex flex-col gap-4 px-4 md:flex-row md:items-center md:justify-between md:px-0">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
          <div>
            <h1 className="hidden text-2xl font-bold text-white md:block">用户文章管理</h1>
            <p className="text-sm text-gray-400 mt-1">审核与管理用户发布的文章</p>
          </div>
          {searchQuery && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-purple-500/10 border border-purple-500/20 rounded-lg text-sm text-purple-300 animate-in fade-in zoom-in-95">
                <Search size={14} />
                <span>"{searchQuery}" 的搜索结果</span>
                <button 
                    onClick={() => router.push('/admin/posts')}
                    className="p-0.5 hover:bg-purple-500/20 rounded-full transition-colors ml-1"
                >
                    <X size={14} />
                </button>
            </div>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 md:gap-3">
            {isSelectionMode ? (
              <>
                {selectedIds.size > 0 && (
                  <>
                  <button
                    onClick={approveSelected}
                    className="flex items-center gap-2 px-4 py-1.5 bg-green-500/10 text-green-400 border border-green-500/50 rounded-lg hover:bg-green-500/20 transition-all text-sm"
                  >
                    <CheckCircle size={16} />
                    通过选中
                  </button>
                  <button
                    onClick={deleteSelected}
                    className="flex items-center gap-2 px-4 py-1.5 bg-red-500/10 text-red-400 border border-red-500/50 rounded-lg hover:bg-red-500/20 transition-all text-sm"
                  >
                    <Trash2 size={16} />
                    删除选中
                  </button>
                  </>
                )}
                <button
                  onClick={() => setIsSelectionMode(false)}
                  className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all text-sm"
                >
                  <X size={16} />
                  取消
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsSelectionMode(true)}
                className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all text-sm"
              >
                <Check size={16} />
                批量管理
              </button>
            )}
            <button onClick={load} className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 text-white text-sm rounded-lg">
              <RefreshCw size={16} />
              刷新
            </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 overflow-x-auto border-b border-gray-800 px-4 pb-1 md:px-0">
        {[
            { id: 'all', label: '全部' },
            { id: 'pending', label: '待审核' },
            { id: 'published', label: '已发布' },
            { id: 'rejected', label: '已拒绝' }
        ].map(tab => (
            <button
                key={tab.id}
                onClick={() => setFilterStatus(tab.id)}
                className={`pb-3 px-2 text-sm font-medium transition-colors relative ${
                    filterStatus === tab.id 
                    ? 'text-purple-400' 
                    : 'text-gray-400 hover:text-gray-300'
                }`}
            >
                {tab.label}
                {filterStatus === tab.id && (
                    <div className="absolute bottom-0 left-0 w-full h-0.5 bg-purple-500 rounded-full" />
                )}
            </button>
        ))}
      </div>

      <div className="grid gap-0 md:gap-4">
        {items.length > 0 && isSelectionMode && (
          <div className="flex items-center gap-3 px-5 py-2 text-sm text-gray-400 animate-fade-in">
            <input
              type="checkbox"
              checked={selectedIds.size === items.length && items.length > 0}
              onChange={toggleSelectAll}
              className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900"
            />
            <span>全选</span>
          </div>
        )}

        {items.map(item => (
          <div 
            key={item.id} 
            className={`admin-mobile-list-row bg-gray-900/90 backdrop-blur-sm p-4 md:p-5 rounded-none md:rounded-xl border-x-0 border-t md:border transition-all flex flex-col md:flex-row md:items-center justify-between group shadow-sm hover:shadow-md ${selectedIds.has(item.id) ? 'border-purple-500/50 bg-purple-500/5' : 'border-gray-800 hover:border-gray-600 hover:bg-gray-800/90'}`}
          >
            <div className="flex items-center gap-5 overflow-hidden flex-1">
               {isSelectionMode && (
                 <div className="flex items-center h-full pl-1 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                   <input
                     type="checkbox"
                     checked={selectedIds.has(item.id)}
                     onChange={() => toggleSelect(item.id)}
                     className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900 cursor-pointer"
                   />
                 </div>
               )}
               
               {/* Avatar */}
               <div className="shrink-0">
                    <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center overflow-hidden border border-gray-700">
                        {item.user.avatar ? (
                            <img src={item.user.avatar} alt={item.user.nickname || ''} className="w-full h-full object-cover" />
                        ) : (
                            <span className="text-gray-400 text-xs">{item.user.nickname?.[0] || 'U'}</span>
                        )}
                    </div>
               </div>

               <div className="flex-1 min-w-0 py-1 cursor-pointer" onClick={() => { if (!window.matchMedia('(max-width: 767px)').matches) return; if (isSelectionMode) toggleSelect(item.id); else setEditingPost(item); }}>
                 <div className="flex items-center gap-3 mb-1">
                   <h3 className="text-lg font-bold text-white truncate" title={item.title}>
                    {item.title}
                  </h3>
                   {item.status === 'pending' && (
                       <span className="text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/30 px-2 py-0.5 rounded">待审核</span>
                   )}
                   {item.status === 'published' && (
                       <span className="text-xs text-green-400 bg-green-500/10 border border-green-500/30 px-2 py-0.5 rounded">已发布</span>
                   )}
                   {item.status === 'rejected' && (
                       <span className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-2 py-0.5 rounded">已拒绝</span>
                   )}
                 </div>
                 <div className="flex flex-wrap items-center gap-2 md:gap-4 text-xs text-gray-500">
                    <span className="px-2 py-0.5 rounded bg-gray-800 border border-gray-700 text-gray-300">
                        {CATEGORIES.find(c => c.id === item.categoryId)?.name || '未分类'}
                    </span>
                    <span>作者: {item.user.nickname || item.user.username}</span>
                    <span>发布于: {new Date(item.createdAt).toLocaleString()}</span>
                 </div>
                 <p className="text-gray-400 text-sm line-clamp-2 mt-2 pr-8">
                  {item.content.replace(/<[^>]+>/g, '')}
                </p>
               </div>
            </div>

            <div className="admin-mobile-list-actions mt-3 flex w-full items-center justify-end gap-2 opacity-100 translate-x-0 transition-all md:mt-0 md:w-auto md:opacity-0 md:translate-x-4 md:group-hover:opacity-100 md:group-hover:translate-x-0">
              {item.status === 'pending' && (
                  <>
                  <button
                    onClick={(e) => updateStatus(item.id, 'published', e)}
                    className="p-2.5 text-green-400 hover:bg-green-500/10 hover:border-green-500/50 border border-transparent rounded-lg transition-all"
                    title="通过"
                  >
                    <CheckCircle size={18} />
                  </button>
                  <button
                    onClick={(e) => updateStatus(item.id, 'rejected', e)}
                    className="p-2.5 text-red-400 hover:bg-red-500/10 hover:border-red-500/50 border border-transparent rounded-lg transition-all"
                    title="拒绝"
                  >
                    <XCircle size={18} />
                  </button>
                  </>
              )}
              
              <button
                onClick={(e) => {
                    e.stopPropagation();
                    setEditingPost(item);
                }}
                className="p-2.5 text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/50 border border-transparent rounded-lg transition-all"
                title="编辑"
              >
                <Edit2 size={18} />
              </button>
              
              <button
                onClick={(e) => toggleTop(item.id, e, item.isTop)}
                className={`p-2.5 border border-transparent rounded-lg transition-all ${item.isTop ? 'text-purple-400 bg-purple-500/10 border-purple-500/50' : 'text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 hover:border-purple-500/50'}`}
                title={item.isTop ? "取消置顶" : "置顶"}
              >
                {item.isTop ? <PinOff size={18} /> : <Pin size={18} />}
              </button>
              
              <button
                onClick={(e) => remove(item.id, e)}
                className="p-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/50 border border-transparent rounded-lg transition-all"
                title="删除"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500 bg-gray-900/90 rounded-xl border border-gray-800 border-dashed">
            {filterStatus === 'pending' ? '没有待审核的文章' : '暂无数据'}
          </div>
        )}
      </div>

      {editingPost && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
            <div className="flex h-dvh w-full max-w-2xl flex-col overflow-hidden bg-gray-900 pt-[env(safe-area-inset-top)] shadow-2xl md:h-auto md:max-h-[90vh] md:rounded-xl md:border md:border-gray-800 md:pt-0">
                <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-800">
                    <h2 className="text-xl font-bold text-white">编辑文章</h2>
                    <button onClick={() => setEditingPost(null)} className="text-gray-400 hover:text-white">
                        <X size={24} />
                    </button>
                </div>
                
                <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 md:p-6 space-y-5 md:space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">标题</label>
                        <input
                            type="text"
                            value={editingPost.title}
                            onChange={e => setEditingPost({...editingPost, title: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">分类</label>
                            <select
                                value={editingPost.categoryId || ''}
                                onChange={e => setEditingPost({...editingPost, categoryId: e.target.value || null})}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            >
                                <option value="">无分类</option>
                                {CATEGORIES.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">状态</label>
                            <select
                                value={editingPost.status}
                                onChange={e => setEditingPost({...editingPost, status: e.target.value})}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            >
                                <option value="pending">待审核</option>
                                <option value="published">已发布</option>
                                <option value="rejected">已拒绝</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">内容</label>
                        <textarea
                            value={editingPost.content}
                            onChange={e => setEditingPost({...editingPost, content: e.target.value})}
                            className="w-full h-64 bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none resize-none font-mono text-sm leading-relaxed"
                            required
                        />
                    </div>

                    <div className="flex items-center gap-3">
                        <input
                            type="checkbox"
                            id="isTop"
                            checked={editingPost.isTop}
                            onChange={e => setEditingPost({...editingPost, isTop: e.target.checked})}
                            className="w-5 h-5 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900"
                        />
                        <label htmlFor="isTop" className="text-gray-300 select-none">置顶文章</label>
                    </div>

                    <div className="sticky bottom-0 -mx-4 mt-auto flex justify-end gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
                        <button
                            type="button"
                            onClick={() => setEditingPost(null)}
                            className="px-6 py-2.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all font-medium"
                        >
                            取消
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 transition-all font-medium"
                        >
                            保存修改
                        </button>
                    </div>
                </form>
            </div>
        </div>
      )}
    </div>
  );
}
