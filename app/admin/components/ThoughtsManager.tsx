"use client";

import { useState, useEffect } from 'react';
import { Plus, Trash2, Edit, Check, X, Sparkles, Loader2, Pin, PinOff, FileText, Calendar, Search as SearchIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import ArticleEditor, { ArticleData } from './ArticleEditor';
import ChangeCategoryButton from './ChangeCategoryButton';

interface Thought {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  coverImage: string | null;
  date: string;
  isSticky?: boolean;
  tags: string | null;
}

export default function ThoughtsManager() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  
  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  // State for the item being edited
  const [currentItem, setCurrentItem] = useState<Partial<Thought>>({
    date: new Date().toISOString().split('T')[0],
    title: '',
    slug: '',
    summary: '',
    content: '',
    coverImage: ''
  });

  const [showAiModal, setShowAiModal] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);

  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('search') || '';

  useEffect(() => {
    fetchThoughts(1);
  }, [searchQuery]); // Reset to page 1 when search changes

  useEffect(() => {
    if (page > 1) fetchThoughts(page);
  }, [page]);

  const fetchThoughts = async (p: number = page) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: p.toString(),
        limit: '20',
        meta: '1'
      });
      if (searchQuery) params.set('search', searchQuery);

      const res = await fetch(`/api/thoughts?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setThoughts(data);
          setTotal(data.length);
        } else {
          setThoughts(data.items || []);
          setTotal(data.total || 0);
        }
        setPage(p);
      }
    } catch (error) {
      console.error('Failed to fetch thoughts', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAiGenerate = async () => {
    if (!aiInput.trim()) return;
    setIsAiLoading(true);
    setAiProgress(0);

    // Simulate progress
    const progressInterval = setInterval(() => {
      setAiProgress(prev => {
        if (prev >= 90) return 90;
        return prev + Math.random() * 10;
      });
    }, 800);

    try {
      const res = await fetch('/api/ai/rewrite', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ input: aiInput })
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error || 'Request failed');
      
      clearInterval(progressInterval);
      setAiProgress(100);

      // Populate the new item form
      setCurrentItem({
          ...currentItem,
          title: data.title || '',
          summary: data.summary || '',
          content: data.body || '',
          slug: data.slug || '' 
      });
      
      // Small delay
      setTimeout(() => {
        setIsEditing(true);
        setShowAiModal(false);
        setAiInput('');
        setAiProgress(0);
      }, 500);

    } catch (e: any) {
      clearInterval(progressInterval);
      setAiProgress(0);
      alert('AI生成失败: ' + e.message);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleEditorSave = async (editorData: ArticleData) => {
    if (!editorData.title || !editorData.content) {
      alert('标题和内容不能为空');
      return;
    }
    
    // Auto-generate slug if empty
    let slug = editorData.slug;
    if (!slug) {
        // Simple slugify
        slug = editorData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
        // Append random string to ensure uniqueness if needed, or handle backend error
        if (!slug) slug = `thought-${Date.now()}`;
    }

    setSaving(true);
    try {
      const tagsArray = (editorData.tags || '').split(/[,，]/).map(t => t.trim()).filter(Boolean);
      const method = currentItem.id ? 'PUT' : 'POST';
      const url = currentItem.id ? `/api/thoughts/${currentItem.id}` : '/api/thoughts';
      
      const payload = {
        ...currentItem,
        title: editorData.title,
        content: editorData.content,
        summary: editorData.summary,
        date: editorData.date,
        slug,
        tags: JSON.stringify(tagsArray),
        coverImage: editorData.coverImage
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      
      if (res.ok) {
        await fetchThoughts(page);
        setIsEditing(false);
        router.refresh();
      } else {
        const error = await res.json();
        alert('保存失败: ' + (error.error || 'Unknown error'));
      }
    } catch (error) {
      alert('保存内容时出错');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (thought: Thought) => {
    setCurrentItem(thought);
    setIsEditing(true);
  };

  const startNew = () => {
    setCurrentItem({
      date: new Date().toISOString().split('T')[0],
      title: '',
      slug: '',
      summary: '',
      content: '',
      coverImage: ''
    });
    setIsEditing(true);
  };

  const deleteItem = async (id: number) => {
    if (!confirm('确定要删除这篇文章吗？')) return;
    try {
        const res = await fetch(`/api/thoughts/${id}`, { method: 'DELETE' });
        if (res.ok) {
            await fetchThoughts(page);
        } else {
            alert('删除失败');
        }
    } catch (e) {
        alert('删除出错');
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
    if (selectedIds.size === thoughts.length) {
      setSelectedIds(new Set());
    } else {
      const allIds = new Set(thoughts.map(t => t.id));
      setSelectedIds(allIds);
    }
  };

  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedIds(new Set());
  };

  const deleteSelected = async () => {
    if (!confirm(`确定要删除选中的 ${selectedIds.size} 篇文章吗？`)) return;
    
    // Process deletes in parallel
    const promises = Array.from(selectedIds).map(id => 
        fetch(`/api/thoughts/${id}`, { method: 'DELETE' })
    );

    await Promise.all(promises);
    
    // Refresh list
    await fetchThoughts(page);
    setSelectedIds(new Set());
    setIsSelectionMode(false);
  };

  const toggleSticky = async (id: number, e: React.MouseEvent, currentSticky: boolean) => {
    e.stopPropagation();
    // Optimistic update
    const newThoughts = thoughts.map(t => 
        t.id === id ? { ...t, isSticky: !currentSticky } : t
    );
    // Sort: latest first
    newThoughts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    setThoughts(newThoughts);

    try {
        // Actual update (assuming API supports sticky update via PUT or PATCH)
        // Here reusing the PUT endpoint with existing data + new sticky status
        const thought = thoughts.find(t => t.id === id);
        if (!thought) return;

        const res = await fetch(`/api/thoughts/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...thought, isSticky: !currentSticky })
        });
        
        if (!res.ok) {
            // Revert on failure
            fetchThoughts(page);
            alert('操作失败');
        }
    } catch (e) {
        fetchThoughts(page);
        alert('操作失败');
    }
  };

  if (loading) {
      return <div className="text-white">加载中...</div>;
  }

  if (isEditing) {
    let tagsStr = '';
    if (currentItem.tags) {
        try {
            const parsed = JSON.parse(currentItem.tags);
            if (Array.isArray(parsed)) tagsStr = parsed.join(', ');
            else tagsStr = String(currentItem.tags);
        } catch (e) {
            tagsStr = String(currentItem.tags);
        }
    }

    const articleData: ArticleData = {
        id: currentItem.id,
        title: currentItem.title || '',
        content: currentItem.content || '',
        summary: currentItem.summary || '',
        date: currentItem.date,
        slug: currentItem.slug,
        tags: tagsStr,
        coverImage: currentItem.coverImage || '',
        isSticky: currentItem.isSticky
    };

    return (
      <ArticleEditor
        initialData={articleData}
        onSave={handleEditorSave}
        onCancel={() => setIsEditing(false)}
        showSlug={true}
        showCoverImage={true}
      />
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-col gap-4 px-4 md:flex-row md:items-center md:justify-between md:px-0 mb-5 md:mb-8 shrink-0">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
          <div>
            <h1 className="hidden text-3xl font-bold text-white md:block">畅想管理 (Thoughts)</h1>
            <p className="text-sm text-gray-400 md:mt-2">管理发布的畅想文章</p>
          </div>
          {searchQuery && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-purple-500/10 border border-purple-500/20 rounded-lg text-sm text-purple-300 animate-in fade-in zoom-in-95 mt-2">
                <SearchIcon size={14} />
                <span>"{searchQuery}" 的搜索结果</span>
                <button 
                    onClick={() => router.push('/admin/thoughts')}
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
                  <button
                    onClick={deleteSelected}
                    className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2 bg-red-500/10 text-red-400 border border-red-500/50 rounded-lg hover:bg-red-500/20 transition-all"
                  >
                    <Trash2 size={20} />
                    删除选中 ({selectedIds.size})
                  </button>
                )}
                <button
                  onClick={toggleSelectionMode}
                  className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all"
                >
                  <X size={20} />
                  取消批量
                </button>
              </>
            ) : (
              <button
                onClick={toggleSelectionMode}
                className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all"
              >
                <Check size={20} />
                批量管理
              </button>
            )}
            <button
              onClick={() => setShowAiModal(true)}
              className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Sparkles size={20} />
              AI一键采集
            </button>
            <button
              onClick={startNew}
              className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-cyan-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Plus size={20} />
              发布新文章
            </button>
        </div>
      </div>

      {showAiModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[110] flex items-start justify-center p-0 md:items-center md:p-4 animate-fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-none md:rounded-xl w-full max-w-lg min-h-dvh md:min-h-0 shadow-2xl overflow-hidden pt-[env(safe-area-inset-top)] md:pt-0">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Sparkles className="text-purple-500" />
                  AI 智能采集与改写
                </h3>
                <button 
                  onClick={() => !isAiLoading && setShowAiModal(false)}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              
              <p className="text-gray-400 text-sm">
                输入文章链接或标题，AI 将自动采集并为您改写成一篇完整的文章。
              </p>

              <div className="space-y-2">
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="https://... 或 输入标题"
                  className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                  onKeyDown={(e) => e.key === 'Enter' && handleAiGenerate()}
                  disabled={isAiLoading}
                />
                {isAiLoading && (
                  <div className="w-full bg-gray-800 rounded-full h-1.5 mt-2 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-purple-500 to-pink-500 h-full rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${aiProgress}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => handleAiGenerate()}
                  disabled={isAiLoading || !aiInput.trim()}
                  className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-95"
                >
                  {isAiLoading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      生成中...
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} />
                      开始生成
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto custom-scrollbar md:pr-1">
        <div className="grid gap-0 pb-8 md:gap-4">
          {thoughts.length > 0 && isSelectionMode && (
            <div className="flex items-center gap-3 px-5 py-2 text-sm text-gray-400 animate-fade-in">
              <input
                type="checkbox"
                checked={selectedIds.size === thoughts.length && thoughts.length > 0}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900"
              />
              <span>全选</span>
            </div>
          )}

          {thoughts.map((thought) => (
            <div key={thought.id} className={`admin-mobile-list-row bg-gray-900/90 backdrop-blur-sm p-4 md:p-5 rounded-none md:rounded-xl border-x-0 border-t md:border transition-all flex flex-col md:flex-row md:items-center justify-between group shadow-sm hover:shadow-md ${selectedIds.has(thought.id) ? 'border-purple-500/50 bg-purple-500/5' : 'border-gray-800 hover:border-gray-600 hover:bg-gray-800/90'}`}>
            <div className="flex items-center gap-5 overflow-hidden flex-1">
               {isSelectionMode && (
                 <div className="flex items-center h-full pl-1 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                   <input
                     type="checkbox"
                     checked={selectedIds.has(thought.id)}
                     onChange={() => toggleSelect(thought.id)}
                     className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900 cursor-pointer"
                   />
                 </div>
               )}
               <div className={`w-1.5 h-16 rounded-full self-stretch bg-gradient-to-b from-purple-400 to-purple-600`} />
               <div className="flex-1 min-w-0 py-1 cursor-pointer" onClick={() => { if (!window.matchMedia('(max-width: 767px)').matches) return; if (isSelectionMode) toggleSelect(thought.id); else startEdit(thought); }} onDoubleClick={() => startEdit(thought)}>
                 <div className="flex items-center gap-3 mb-2">
                   <h3 className="text-lg font-bold text-white truncate">{thought.title || '(无标题)'}</h3>
                   <span className="text-xs text-gray-400 font-mono px-2 py-0.5 bg-gray-950/90 rounded-md border border-gray-800 flex items-center">
                      <Calendar size={12} className="mr-1.5 text-gray-500"/>
                      {thought.date}
                   </span>
                 </div>
                 <p className="text-gray-400 text-sm line-clamp-2 pr-8">{thought.summary}</p>
               </div>
            </div>

            <div className="admin-mobile-list-actions mt-3 flex w-full items-center justify-end gap-2 opacity-100 translate-x-0 transition-all md:mt-0 md:w-auto md:opacity-0 md:translate-x-4 md:group-hover:opacity-100 md:group-hover:translate-x-0">
              <ChangeCategoryButton category="thoughts" id={thought.id} title={thought.title} onMoved={() => fetchThoughts(page)} />
              <button
                onClick={(e) => toggleSticky(thought.id, e, thought.isSticky || false)}
                className={`p-2.5 border border-transparent rounded-lg transition-all ${thought.isSticky ? 'text-purple-400 bg-purple-500/10 border-purple-500/50' : 'text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 hover:border-purple-500/50'}`}
                title={thought.isSticky ? "取消置顶" : "置顶"}
              >
                {thought.isSticky ? <PinOff size={18} /> : <Pin size={18} />}
              </button>
              <button
                onClick={() => startEdit(thought)}
                className="p-2.5 text-gray-400 hover:text-white hover:bg-purple-600/20 hover:border-purple-500/50 border border-transparent rounded-lg transition-all"
                title="编辑"
              >
                <Edit size={18} />
              </button>
              <button
                onClick={() => deleteItem(thought.id)}
                className="p-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/50 border border-transparent rounded-lg transition-all"
                title="删除"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}

        {thoughts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-gray-500 bg-gray-900/90 rounded-2xl border border-gray-800 border-dashed">
                <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mb-4">
                    <FileText size={32} className="text-gray-600" />
                </div>
                <p className="text-lg font-medium text-gray-400">
                    {searchQuery ? `未找到与 "${searchQuery}" 相关的畅想` : '暂无文章'}
                </p>
                {!searchQuery && <p className="text-sm mt-1">点击右上角发布您的第一篇畅想</p>}
            </div>
        )}
          
          <div className="flex items-center justify-between mt-4">
            <div className="text-sm text-gray-400">共 {total} 条，每页 20 条</div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => page > 1 && fetchThoughts(page - 1)}
                disabled={page <= 1}
                className={`px-3 py-1.5 rounded-lg border text-sm ${page <= 1 ? 'bg-gray-800 text-gray-600 border-gray-800 cursor-not-allowed' : 'bg-gray-900 text-gray-300 border-gray-700 hover:bg-gray-800'}`}
              >
                上一页
              </button>
              <span className="text-sm text-gray-400">第 {page} / {Math.max(1, Math.ceil(total / 20))} 页</span>
              <button
                onClick={() => page < Math.ceil(total / 20) && fetchThoughts(page + 1)}
                disabled={page >= Math.ceil(total / 20)}
                className={`px-3 py-1.5 rounded-lg border text-sm ${page >= Math.ceil(total / 20) ? 'bg-gray-800 text-gray-600 border-gray-800 cursor-not-allowed' : 'bg-gray-900 text-gray-300 border-gray-700 hover:bg-gray-800'}`}
              >
                下一页
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
