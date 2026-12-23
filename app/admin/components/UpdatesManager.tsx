"use client";

import { useState, useEffect } from 'react';
import { ContentData } from '../../types';
import { Plus, Trash2, Edit, Check, X, Sparkles, Loader2, Pin, PinOff, FileText, Calendar, RotateCw, Search as SearchIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import ArticleEditor, { ArticleData } from './ArticleEditor';
import ChangeCategoryButton from './ChangeCategoryButton';

export default function UpdatesManager({ initialData }: { initialData: ContentData }) {
  const [data, setData] = useState<ContentData>(initialData);
  const [saving, setSaving] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  
  // Bulk Selection State
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('search') || '';

  // Filter updates based on search query
  const filteredUpdates = data.updates.filter(item => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (item.title && item.title.toLowerCase().includes(q)) ||
      (item.content && item.content.toLowerCase().includes(q)) ||
      (item.body && item.body.toLowerCase().includes(q))
    );
  });

  // Reset page when search changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery]);
  const [currentItem, setCurrentItem] = useState({
    date: new Date().toISOString().split('T')[0],
    title: '',
    content: '',
    body: '',
    type: 'blue',
    isSticky: false,
    tags: '',
    videoUrl: ''
  });

  const [showAiModal, setShowAiModal] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);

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
          date: new Date().toISOString().split('T')[0],
          title: data.title || '',
          content: data.summary || '',
          body: data.body || '',
          type: 'blue',
          isSticky: false,
          tags: '',
          videoUrl: ''
      });
      
      // Small delay to show 100%
      setTimeout(() => {
        setEditingIndex(null);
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

  const handleSave = async (newData: ContentData) => {
    setSaving(true);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newData),
      });
      
      if (res.ok) {
        setData(newData);
        router.refresh();
      } else {
        alert('保存失败');
      }
    } catch (error) {
      alert('保存内容时出错');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (index: number) => {
    const item = data.updates[index];
    let tagsStr = '';
    if (item.tags) {
        try {
            const parsed = JSON.parse(item.tags);
            if (Array.isArray(parsed)) tagsStr = parsed.join(', ');
        } catch (e) {
            tagsStr = item.tags;
        }
    }

    setCurrentItem({
      date: item.date,
      title: item.title || '',
      content: item.content,
      body: item.body || '',
      type: item.type,
      isSticky: item.isSticky || false,
      tags: tagsStr,
      videoUrl: item.videoUrl || ''
    });
    setEditingIndex(index);
    setIsEditing(true);
  };

  const startNew = () => {
    setCurrentItem({
      date: new Date().toISOString().split('T')[0],
      title: '',
      content: '',
      body: '',
      type: 'blue',
      isSticky: false,
      tags: '',
      videoUrl: ''
    });
    setEditingIndex(null);
    setIsEditing(true);
  };

  const handleEditorSave = async (editorData: ArticleData) => {
    const newUpdates = [...data.updates];
    const tagsArray = (editorData.tags || '').split(/[,，]/).map(t => t.trim()).filter(Boolean);

    // Prepare body with optional cover image injected at top
    let finalBody = editorData.content || '';
    if (editorData.coverImage) {
      const isHtml = /<\/?[a-z][\s\S]*>/i.test(finalBody || '');
      const coverHtml = `<figure class="update-cover"><img src="${editorData.coverImage}" alt="cover" style="width:100%;border-radius:12px"/></figure>\n`;
      const coverMd = `![封面图](${editorData.coverImage})\n\n`;
      finalBody = (isHtml ? coverHtml : coverMd) + (finalBody || '');
    }

    const itemToSave = {
        date: editorData.date || new Date().toISOString().split('T')[0],
        title: editorData.title || undefined,
        content: editorData.summary || '', // Map summary back to content
        body: finalBody || undefined, // Map content back to body with cover image if provided
        type: (editorData.type as 'blue' | 'purple') || 'blue',
        isSticky: editorData.isSticky ?? currentItem.isSticky,
        tags: JSON.stringify(tagsArray),
        videoUrl: editorData.videoUrl,
        coverImage: editorData.coverImage
    };

    if (editingIndex !== null) {
      newUpdates[editingIndex] = itemToSave;
    } else {
      newUpdates.unshift(itemToSave);
    }

    const newData = { ...data, updates: newUpdates };
    await handleSave(newData);
    setIsEditing(false);
    setEditingIndex(null);
  };

  const deleteItem = async (index: number) => {
    if (!confirm('确定要删除这条动态吗？')) return;
    const newUpdates = data.updates.filter((_, i) => i !== index);
    const newData = { ...data, updates: newUpdates };
    await handleSave(newData);
  };

  const toggleSelect = (index: number) => {
    const newSelected = new Set(selectedIndices);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedIndices(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedIndices.size === data.updates.length) {
      setSelectedIndices(new Set());
    } else {
      const allIndices = new Set(data.updates.map((_, i) => i));
      setSelectedIndices(allIndices);
    }
  };

  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedIndices(new Set());
  };

  const deleteSelected = async () => {
    if (!confirm(`确定要删除选中的 ${selectedIndices.size} 条动态吗？`)) return;
    const newUpdates = data.updates.filter((_, i) => !selectedIndices.has(i));
    const newData = { ...data, updates: newUpdates };
    await handleSave(newData);
    setSelectedIndices(new Set());
    setIsSelectionMode(false);
  };

  const toggleSticky = async (index: number) => {
    const newUpdates = [...data.updates];
    newUpdates[index] = {
      ...newUpdates[index],
      isSticky: !newUpdates[index].isSticky
    };
    
    // Sort updates: Sticky first, then by date
    newUpdates.sort((a, b) => {
        // Sticky priority
        if (a.isSticky && !b.isSticky) return -1;
        if (!a.isSticky && b.isSticky) return 1;
        
        // Date priority (newest first)
        return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    const newData = { ...data, updates: newUpdates };
    await handleSave(newData);
  };

  if (isEditing) {
    // Try to extract the first image (HTML or Markdown) from body as coverImage
    let coverImage: string | undefined = undefined;
    if (currentItem.body) {
      const htmlImgMatch = currentItem.body.match(/<img[^>]*src=["']([^"']+)["'][^>]*>/i);
      const mdImgMatch = currentItem.body.match(/!\[[^\]]*\]\(([^)]+)\)/);
      coverImage = (htmlImgMatch?.[1] || mdImgMatch?.[1]) || undefined;
    }

    const articleData: ArticleData = {
        title: currentItem.title,
        content: currentItem.body,
        summary: currentItem.content,
        date: currentItem.date,
        tags: currentItem.tags,
        type: currentItem.type,
        isSticky: currentItem.isSticky,
        coverImage,
        videoUrl: currentItem.videoUrl
    };

    return (
      <ArticleEditor
        initialData={articleData}
        onSave={handleEditorSave}
        onCancel={() => setIsEditing(false)}
        showType={true}
        showCoverImage={true}
        showVideo={true}
      />
    );
  }

  return (
    <div className="space-y-4 pb-20 md:space-y-8">
      <div className="flex flex-col items-stretch gap-3 px-3 md:flex-row md:items-center md:justify-between md:px-0">
        <div className="flex items-center gap-4">
          <div className="hidden md:block">
            <h1 className="text-3xl font-bold text-white">动态管理</h1>
            <p className="text-gray-400 mt-2">管理发布的文章和动态更新</p>
          </div>
          {searchQuery && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-purple-500/10 border border-purple-500/20 rounded-lg text-sm text-purple-300 animate-in fade-in zoom-in-95 mt-2">
                <SearchIcon size={14} />
                <span>"{searchQuery}" 的搜索结果</span>
                <button 
                    onClick={() => router.push('/admin/updates')}
                    className="p-0.5 hover:bg-purple-500/20 rounded-full transition-colors ml-1"
                >
                    <X size={14} />
                </button>
            </div>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 md:gap-3 md:pb-0">
            {isSelectionMode ? (
              <>
                {selectedIndices.size > 0 && (
                  <button
                    onClick={deleteSelected}
                    className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-400 border border-red-500/50 rounded-lg hover:bg-red-500/20 transition-all"
                  >
                    <Trash2 size={18} />
                    删除选中 ({selectedIndices.size})
                  </button>
                )}
                <button
                  onClick={toggleSelectionMode}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all"
                >
                  <X size={18} />
                  取消批量
                </button>
              </>
            ) : (
              <button
                onClick={toggleSelectionMode}
                className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all"
              >
                <Check size={18} />
                批量管理
              </button>
            )}
            <button
              onClick={() => {
                  router.refresh();
                  // Optional: Show a toast or loading indicator
              }}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all"
            >
               <RotateCw size={18} />
               刷新数据
            </button>
            <button
              onClick={() => setShowAiModal(true)}
              className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Sparkles size={20} />
              AI一键采集
            </button>
            <button
              onClick={startNew}
              className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-cyan-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Plus size={20} />
              发布新动态
            </button>
        </div>
      </div>

      {showAiModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[110] flex items-end justify-center p-0 md:items-center md:p-4 animate-fade-in">
          <div className="bg-gray-900 border-gray-800 w-full max-w-lg h-dvh overflow-y-auto shadow-2xl md:h-auto md:rounded-xl md:border md:overflow-hidden">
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
                输入文章链接或标题，AI 将自动采集并为您改写成一篇完整的动态。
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
                  onClick={handleAiGenerate}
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

      <div className="grid gap-0 md:gap-4">
        {data.updates.length > 0 && isSelectionMode && (
          <div className="flex items-center gap-3 px-5 py-2 text-sm text-gray-400 animate-fade-in">
            <input
              type="checkbox"
              checked={selectedIndices.size === data.updates.length && data.updates.length > 0}
              onChange={toggleSelectAll}
              className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900"
            />
            <span>全选</span>
          </div>
        )}

        {filteredUpdates.slice((page - 1) * pageSize, page * pageSize).map((update) => {
          const idx = data.updates.indexOf(update);
          return (
          <div key={idx} className={`admin-mobile-list-row bg-gray-900/90 backdrop-blur-sm p-4 md:p-5 md:rounded-xl border-y md:border transition-all flex flex-col md:flex-row md:items-center justify-between group shadow-sm hover:shadow-md ${selectedIndices.has(idx) ? 'border-purple-500/50 bg-purple-500/5' : 'border-gray-800 hover:border-gray-600 hover:bg-gray-800/90'}`}>
            <div className="flex items-center gap-3 md:gap-5 overflow-hidden flex-1 w-full">
               {isSelectionMode && (
                 <div className="flex items-center h-full pl-1 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                   <input
                     type="checkbox"
                     checked={selectedIndices.has(idx)}
                     onChange={() => toggleSelect(idx)}
                     className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900 cursor-pointer"
                   />
                 </div>
               )}
               <div className={`w-1.5 h-16 rounded-full self-stretch ${update.type === 'purple' ? 'bg-gradient-to-b from-purple-400 to-purple-600' : 'bg-gradient-to-b from-blue-400 to-blue-600'}`} />
               <div className="flex-1 min-w-0 py-1 cursor-pointer" onClick={() => isSelectionMode ? toggleSelect(idx) : startEdit(idx)}>
                 <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-2">
                   <h3 className="text-lg font-bold text-white truncate">{update.title || '(无标题)'}</h3>
                   <span className="text-xs text-gray-400 font-mono px-2 py-0.5 bg-gray-950/90 rounded-md border border-gray-800 flex items-center">
                      <Calendar size={12} className="mr-1.5 text-gray-500"/>
                      {update.date}
                   </span>
                 </div>
                 <p className="text-gray-400 text-sm line-clamp-2 pr-8">{update.content}</p>
               </div>
            </div>

            <div className="admin-mobile-list-actions mt-3 flex w-full items-center justify-end gap-2 opacity-100 translate-x-0 md:mt-0 md:w-auto md:opacity-0 md:group-hover:opacity-100 md:translate-x-4 md:group-hover:translate-x-0 transition-all">
              {update.id && <ChangeCategoryButton category="updates" id={update.id} title={update.title || '无标题'} onMoved={() => window.location.reload()} />}
              <button
                onClick={() => toggleSticky(idx)}
                className={`p-2.5 border border-transparent rounded-lg transition-all ${update.isSticky ? 'text-purple-400 bg-purple-500/10 border-purple-500/50' : 'text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 hover:border-purple-500/50'}`}
                title={update.isSticky ? "取消置顶" : "置顶"}
              >
                {update.isSticky ? <PinOff size={18} /> : <Pin size={18} />}
              </button>
              <button
                onClick={() => startEdit(idx)}
                className="p-2.5 text-gray-400 hover:text-white hover:bg-purple-600/20 hover:border-purple-500/50 border border-transparent rounded-lg transition-all"
                title="编辑"
              >
                <Edit size={18} />
              </button>
              <button
                onClick={() => deleteItem(idx)}
                className="p-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/50 border border-transparent rounded-lg transition-all"
                title="删除"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
          )})}

        {filteredUpdates.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-gray-500 bg-gray-900/90 rounded-2xl border border-gray-800 border-dashed">
                <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mb-4">
                    <FileText size={32} className="text-gray-600" />
                </div>
                <p className="text-lg font-medium text-gray-400">
                    {searchQuery ? `未找到与 "${searchQuery}" 相关的动态` : '暂无动态'}
                </p>
                {!searchQuery && <p className="text-sm mt-1">点击右上角发布您的第一条动态</p>}
            </div>
        )}
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-gray-400">共 {filteredUpdates.length} 条，每页 20 条</div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => page > 1 && setPage(page - 1)}
              disabled={page <= 1}
              className={`px-3 py-1.5 rounded-lg border text-sm ${page <= 1 ? 'bg-gray-800 text-gray-600 border-gray-800 cursor-not-allowed' : 'bg-gray-900 text-gray-300 border-gray-700 hover:bg-gray-800'}`}
            >
              上一页
            </button>
            <span className="text-sm text-gray-400">第 {page} / {Math.max(1, Math.ceil(filteredUpdates.length / pageSize))} 页</span>
            <button
              onClick={() => page < Math.ceil(filteredUpdates.length / pageSize) && setPage(page + 1)}
              disabled={page >= Math.ceil(filteredUpdates.length / pageSize)}
              className={`px-3 py-1.5 rounded-lg border text-sm ${page >= Math.ceil(filteredUpdates.length / pageSize) ? 'bg-gray-800 text-gray-600 border-gray-800 cursor-not-allowed' : 'bg-gray-900 text-gray-300 border-gray-700 hover:bg-gray-800'}`}
            >
              下一页
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
