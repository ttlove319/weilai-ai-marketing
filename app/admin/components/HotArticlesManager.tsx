"use client";

import { useEffect, useState } from 'react';
import { Plus, Trash2, RefreshCw, Check, X, Pin, PinOff, Sparkles, Loader2, Layers, Search as SearchIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import ArticleEditor, { ArticleData } from './ArticleEditor';
import ChangeCategoryButton from './ChangeCategoryButton';

type HotArticle = {
  id: number
  title: string
  content: string | null
  source: string | null
  sourceUrl: string | null
  summary: string | null
  publishedAt: string | null
  createdAt: string
  isSticky: boolean
  coverImage?: string | null
}

export default function HotArticlesManager() {
  const [items, setItems] = useState<HotArticle[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [showAiModal, setShowAiModal] = useState(false)
  const [aiInput, setAiInput] = useState('')
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [aiProgress, setAiProgress] = useState(0)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [isEditing, setIsEditing] = useState(false)
  const [currentItem, setCurrentItem] = useState<Partial<HotArticle>>({})
  const [saving, setSaving] = useState(false)

  const router = useRouter()
  const searchParams = useSearchParams()
  const searchQuery = searchParams.get('search') || ''

  const handleAiGenerate = async () => {
    if (!aiInput.trim()) return;
    setIsAiLoading(true);
    setAiProgress(10);
    
    try {
        // Call AI Rewrite API
        const rewriteRes = await fetch('/api/ai/rewrite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ input: aiInput })
        });

        if (!rewriteRes.ok) {
            const errData = await rewriteRes.json();
            throw new Error(errData.error || '采集失败');
        }

        const aiData = await rewriteRes.json();
        setAiProgress(70);

        // Save to Database
        const saveRes = await fetch('/api/hot-articles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: aiData.title,
                summary: aiData.summary,
                content: aiData.body,
                sourceUrl: aiInput.startsWith('http') ? aiInput : undefined,
                source: 'AI一键采集',
                status: 'published'
            })
        });

        if (!saveRes.ok) throw new Error('保存失败');

        setAiProgress(100);
        await new Promise(resolve => setTimeout(resolve, 500)); // Show 100% briefly
        
        setShowAiModal(false);
        setAiInput('');
        load(); // Refresh list
        alert('采集并发布成功！');
    } catch (error: any) {
        console.error(error);
        alert(error.message || '生成失败');
    } finally {
        setIsAiLoading(false);
        setAiProgress(0);
    }
  };

  const load = async (p: number = page) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: p.toString(),
        limit: '20',
        meta: '1'
      });
      if (searchQuery) params.set('search', searchQuery);

      const res = await fetch(`/api/hot-articles?${params.toString()}`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) {
          setItems(data)
          setTotal(data.length)
        } else {
          setItems(data.items || [])
          setTotal(data.total || 0)
        }
        setPage(p)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(1) }, [searchQuery]) // Reset to page 1 on search
  useEffect(() => { load(page) }, [page])

  const remove = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('确定删除该热点文章？')) return
    const res = await fetch(`/api/hot-articles/${id}`, { method: 'DELETE' })
    if (res.ok) {
      await load(page)
      router.refresh()
    } else {
      alert('删除失败')
    }
  }

  const toggleSticky = async (id: number, e: React.MouseEvent, currentSticky: boolean) => {
    e.stopPropagation()
    const res = await fetch(`/api/hot-articles/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isSticky: !currentSticky })
    })
    
    if (res.ok) {
      setItems(prev => prev.map(item => 
        item.id === id ? { ...item, isSticky: !currentSticky } : item
      ))
    } else {
      alert('操作失败')
    }
  }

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

  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedIds(new Set());
  };

  const deleteSelected = async () => {
    if (!confirm(`确定要删除选中的 ${selectedIds.size} 篇文章吗？`)) return;
    
    // Process deletes in parallel
    const promises = Array.from(selectedIds).map(id => 
        fetch(`/api/hot-articles/${id}`, { method: 'DELETE' })
    );

    await Promise.all(promises);
    
    // Refresh list
    await load(page);
    setSelectedIds(new Set());
    setIsSelectionMode(false);
    router.refresh();
  };

  const edit = (id: number) => {
    // Force hard navigation if router.push fails or isn't responsive in some contexts
    window.location.href = `/admin/hot-articles/${id}`
  }

  const startNew = () => {
    setCurrentItem({
      title: '',
      content: '',
      summary: '',
      source: '原创',
      sourceUrl: '',
      publishedAt: new Date().toISOString().split('T')[0],
      isSticky: false,
      coverImage: ''
    });
    setIsEditing(true);
  };

  const handleEditorSave = async (editorData: ArticleData) => {
    if (!editorData.title || !editorData.content) {
      alert('标题和内容不能为空');
      return;
    }

    setSaving(true);
    try {
      const method = currentItem.id ? 'PUT' : 'POST';
      const url = currentItem.id ? `/api/hot-articles/${currentItem.id}` : '/api/hot-articles';
      
      const payload = {
        ...currentItem,
        title: editorData.title,
        content: editorData.content,
        summary: editorData.summary,
        source: editorData.source || '原创',
        sourceUrl: editorData.sourceUrl,
        publishedAt: editorData.date,
        status: 'published',
        coverImage: editorData.coverImage,
        isSticky: editorData.isSticky ?? currentItem.isSticky,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      
      if (res.ok) {
        await load(page);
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

  if (isEditing) {
    const articleData: ArticleData = {
        id: currentItem.id,
        title: currentItem.title || '',
        content: currentItem.content || '',
        summary: currentItem.summary || '',
        date: currentItem.publishedAt ? new Date(currentItem.publishedAt).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        source: currentItem.source || '',
        sourceUrl: currentItem.sourceUrl || '',
        isSticky: currentItem.isSticky,
        coverImage: currentItem.coverImage || ''
    };

    return (
      <ArticleEditor
        initialData={articleData}
        onSave={handleEditorSave}
        onCancel={() => setIsEditing(false)}
        showSummary={true}
        showSource={true}
        showDate={true}
        showCoverImage={true}
        titleLabel="文章标题"
      />
    );
  }

  return (
    <div className="space-y-4 pb-20 md:space-y-6">
      <div className="flex flex-col items-stretch gap-3 px-3 md:flex-row md:items-center md:justify-between md:px-0">
        <div className="flex items-center gap-4">
          <div className="hidden md:block">
            <h1 className="text-2xl font-bold text-white">热点管理</h1>
            <p className="text-sm text-gray-400 mt-1">查看与清理采集产生的热点文章</p>
          </div>
          {searchQuery && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-purple-500/10 border border-purple-500/20 rounded-lg text-sm text-purple-300 animate-in fade-in zoom-in-95">
                <SearchIcon size={14} />
                <span>"{searchQuery}" 的搜索结果</span>
                <button 
                    onClick={() => router.push('/admin/hot-articles')}
                    className="p-0.5 hover:bg-purple-500/20 rounded-full transition-colors ml-1"
                >
                    <X size={14} />
                </button>
            </div>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 md:gap-3 md:pb-0">
            <Link
               href="/admin/hot-articles/batch"
               className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-white text-sm rounded-lg hover:bg-gray-700 transition-all border border-gray-700"
            >
               <Layers size={16} />
               批量生成
            </Link>
            {isSelectionMode ? (
              <>
                {selectedIds.size > 0 && (
                  <button
                    onClick={deleteSelected}
                    className="flex items-center gap-2 px-4 py-1.5 bg-red-500/10 text-red-400 border border-red-500/50 rounded-lg hover:bg-red-500/20 transition-all text-sm"
                  >
                    <Trash2 size={16} />
                    删除选中 ({selectedIds.size})
                  </button>
                )}
                <button
                  onClick={toggleSelectionMode}
                  className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all text-sm"
                >
                  <X size={16} />
                  取消批量
                </button>
              </>
            ) : (
              <button
                onClick={toggleSelectionMode}
                className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all text-sm"
              >
                <Check size={16} />
                批量管理
              </button>
            )}
            <button
              onClick={() => setShowAiModal(true)}
              className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-sm rounded-lg hover:shadow-lg hover:shadow-purple-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Sparkles size={16} />
              AI一键采集
            </button>
            <button
              onClick={startNew}
              className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 text-white text-sm rounded-lg hover:shadow-lg hover:shadow-cyan-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Plus size={16} />
              发布新文章
            </button>
            <button onClick={() => load(page)} className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all text-sm">
              <RefreshCw size={16} />
              刷新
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

        {items.map(a => (
          <div 
            key={a.id} 
            className={`admin-mobile-list-row bg-gray-900/90 backdrop-blur-sm p-4 md:p-5 md:rounded-xl border-y md:border transition-all flex flex-col md:flex-row md:items-center justify-between group shadow-sm hover:shadow-md ${selectedIds.has(a.id) ? 'border-purple-500/50 bg-purple-500/5' : 'border-gray-800 hover:border-gray-600 hover:bg-gray-800/90'}`}
          >
            <div 
              className={`admin-mobile-list-content flex items-center gap-3 md:gap-5 overflow-hidden flex-1 w-full ${!isSelectionMode ? 'cursor-pointer' : ''}`}
              onClick={() => !isSelectionMode ? edit(a.id) : toggleSelect(a.id)}
            >
               {isSelectionMode && (
                 <div className="flex items-center h-full pl-1 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                   <input
                     type="checkbox"
                     checked={selectedIds.has(a.id)}
                     onChange={() => toggleSelect(a.id)}
                     className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900 cursor-pointer"
                   />
                 </div>
               )}
               <div className="w-1.5 h-16 rounded-full self-stretch bg-gradient-to-b from-red-400 to-red-600" />
               <div className="flex-1 min-w-0 py-1">
                 <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-2">
                   <h3 className="text-lg font-bold text-white truncate" title={a.title}>
                    {a.title.length > 60 ? a.title.slice(0, 60) + '...' : a.title}
                  </h3>
                   <span className="text-xs text-gray-400 font-mono px-2 py-0.5 bg-gray-950/90 rounded-md border border-gray-800 flex items-center">
                      {a.source || '来源未知'}
                   </span>
                 </div>
                 <p className="text-gray-400 text-sm line-clamp-2 pr-8">
                  {a.summary || (a.sourceUrl || '')}
                </p>
                 <div className="text-xs text-gray-500 mt-1">
                   时间：{a.publishedAt ? new Date(a.publishedAt).toLocaleString() : '未知'} · 入库：{new Date(a.createdAt).toLocaleString()}
                 </div>
               </div>
            </div>

            <div className="admin-mobile-list-actions mt-3 flex w-full items-center justify-end gap-2 opacity-100 translate-x-0 md:mt-0 md:w-auto md:opacity-0 md:group-hover:opacity-100 md:translate-x-4 md:group-hover:translate-x-0 transition-all">
              <ChangeCategoryButton category="hot" id={a.id} title={a.title} onMoved={() => load(page)} />
              <button
                onClick={(e) => toggleSticky(a.id, e, a.isSticky)}
                className={`p-2.5 border border-transparent rounded-lg transition-all ${a.isSticky ? 'text-purple-400 bg-purple-500/10 border-purple-500/50' : 'text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 hover:border-purple-500/50'}`}
                title={a.isSticky ? "取消置顶" : "置顶"}
              >
                {a.isSticky ? <PinOff size={18} /> : <Pin size={18} />}
              </button>
              <button
                onClick={(e) => remove(a.id, e)}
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
            {searchQuery ? `未找到与 "${searchQuery}" 相关的热点文章` : '暂无数据，点击右上角刷新'}
          </div>
        )}
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-gray-400">共 {total} 条，每页 20 条</div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => page > 1 && load(page - 1)}
              disabled={page <= 1}
              className={`px-3 py-1.5 rounded-lg border text-sm ${page <= 1 ? 'bg-gray-800 text-gray-600 border-gray-800 cursor-not-allowed' : 'bg-gray-900 text-gray-300 border-gray-700 hover:bg-gray-800'}`}
            >
              上一页
            </button>
            <span className="text-sm text-gray-400">第 {page} / {Math.max(1, Math.ceil(total / 20))} 页</span>
            <button
              onClick={() => page < Math.ceil(total / 20) && load(page + 1)}
              disabled={page >= Math.ceil(total / 20)}
              className={`px-3 py-1.5 rounded-lg border text-sm ${page >= Math.ceil(total / 20) ? 'bg-gray-800 text-gray-600 border-gray-800 cursor-not-allowed' : 'bg-gray-900 text-gray-300 border-gray-700 hover:bg-gray-800'}`}
            >
              下一页
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
