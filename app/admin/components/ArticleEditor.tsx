"use client";

import { useEffect, useState } from 'react';
import { Save, ArrowLeft, Wand2, RefreshCw, Sparkles, ExternalLink, Upload, X, CheckCircle2, CircleAlert } from 'lucide-react';
import dynamic from 'next/dynamic';

const RichEditor = dynamic(() => import('./RichEditor'), { ssr: false });

export interface ArticleData {
  id?: number;
  title: string;
  content: string; // The rich text body
  summary?: string;
  tags?: string;
  date?: string;
  slug?: string;
  coverImage?: string;
  status?: string;
  source?: string;
  sourceUrl?: string;
  type?: string;
  isSticky?: boolean;
  videoUrl?: string;
}

interface ArticleEditorProps {
  initialData: ArticleData;
  onSave: (data: ArticleData) => Promise<void>;
  onCancel: () => void;
  // Configuration flags
  showDate?: boolean;
  showSummary?: boolean;
  showTags?: boolean;
  showSlug?: boolean;
  showCoverImage?: boolean;
  showStatus?: boolean;
  showSource?: boolean;
  showType?: boolean; // For Updates (blue/purple)
  showVideo?: boolean;
  titleLabel?: string;
}

export default function ArticleEditor({
  initialData,
  onSave,
  onCancel,
  showDate = true,
  showSummary = true,
  showTags = true,
  showSlug = false,
  showCoverImage = false,
  showStatus = false,
  showSource = false,
  showType = false,
  showVideo = false,
  titleLabel = "文章标题"
}: ArticleEditorProps) {
  const [data, setData] = useState<ArticleData>(initialData);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [rewritingField, setRewritingField] = useState<'title' | 'content' | 'generate_title' | 'generate_summary' | null>(null);
  
  // AI Image Generation State
  const [showAiImageModal, setShowAiImageModal] = useState(false);
  const [aiImagePrompt, setAiImagePrompt] = useState('');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const publishChecks = [
    { label: '标题', complete: Boolean(data.title.trim()) },
    { label: '正文', complete: Boolean(data.content.replace(/<[^>]*>/g, '').trim()) },
    ...(showSummary ? [{ label: '摘要', complete: Boolean(data.summary?.trim()) }] : []),
    ...(showTags ? [{ label: '标签', complete: Boolean(data.tags?.trim()) }] : []),
    ...(showCoverImage ? [{ label: '封面', complete: Boolean(data.coverImage?.trim()) }] : []),
  ];
  const completedChecks = publishChecks.filter((item) => item.complete).length;

  useEffect(() => {
    document.documentElement.dataset.adminEditorActive = 'true';
    window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: true } }));
    return () => {
      delete document.documentElement.dataset.adminEditorActive;
      window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: false } }));
    };
  }, []);

  const handleAiImageGenerate = async () => {
    if (!aiImagePrompt.trim()) return;
    setIsGeneratingImage(true);
    try {
        const res = await fetch('/api/ai/image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: aiImagePrompt })
        });
        const resData = await res.json();
        if (res.ok && resData.url) {
            setData(prev => ({ ...prev, coverImage: resData.url }));
            setShowAiImageModal(false);
            setAiImagePrompt('');
        } else {
            alert('生成失败: ' + (resData.error || resData.details || '未知错误'));
        }
    } catch (e) {
        alert('请求出错');
        console.error(e);
    } finally {
        setIsGeneratingImage(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    const file = e.target.files[0];
    setUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const resData = await res.json();
      if (resData.url) {
        setData(prev => ({ ...prev, coverImage: resData.url }));
      } else {
        alert('上传失败');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('上传出错');
    } finally {
      setUploading(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    const file = e.target.files[0];
    setUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const resData = await res.json();
      if (resData.url) {
        setData(prev => ({ ...prev, videoUrl: resData.url }));
      } else {
        alert('上传失败: ' + (resData.error || '未知错误'));
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('上传出错');
    } finally {
      setUploading(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData.items;
    let file: File | null = null;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        file = items[i].getAsFile();
        break;
      }
    }

    if (!file) return;

    e.preventDefault();
    setUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const resData = await res.json();
      if (resData.url) {
        setData(prev => ({ ...prev, coverImage: resData.url }));
      } else {
        alert('上传失败');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('上传出错');
    } finally {
      setUploading(false);
    }
  };

  const handleRewrite = async (field: 'title' | 'content' | 'generate_title' | 'generate_summary') => {
    let input = '';
    
    if (field === 'title') {
      input = data.title;
    } else if (field === 'content') {
      input = data.content;
    } else if (field === 'generate_title' || field === 'generate_summary') {
      input = data.content;
    }

    if (!input) {
      alert((field === 'generate_title' || field === 'generate_summary') ? '请先输入详细内容' : '请先输入内容');
      return;
    }
    
    setRewritingField(field);
    try {
      const res = await fetch('/api/ai/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input, type: field })
      });
      
      const text = await res.text();
      let resData: { error?: string; title?: string; body?: string; summary?: string };
      try {
        resData = JSON.parse(text);
      } catch {
        if (text.includes('413 Request Entity Too Large')) {
             throw new Error('内容过长，请减少字数后重试');
        }
        throw new Error('服务器返回了非 JSON 格式数据');
      }

      if (resData.error) throw new Error(resData.error);
      
      if ((field === 'title' || field === 'generate_title') && resData.title) {
        setData(prev => ({ ...prev, title: resData.title! }));
      } else if (field === 'content' && resData.body) {
        setData(prev => ({ ...prev, content: resData.body! }));
      } else if (field === 'generate_summary' && resData.summary) {
        setData(prev => ({ ...prev, summary: resData.summary }));
      }
    } catch (e: any) {
      alert('操作失败: ' + e.message);
    } finally {
      setRewritingField(null);
    }
  };

  const handleSaveClick = async () => {
    setSaving(true);
    try {
      await onSave(data);
    } catch (error) {
      console.error(error);
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-20">
      <div className="relative z-30 flex items-center justify-between border-b border-gray-800 bg-gray-900/95 p-3 shadow-xl backdrop-blur-md transition-all duration-200 md:sticky md:top-0 md:rounded-b-xl md:border-x md:p-4">
        <button 
          onClick={onCancel}
          className="flex items-center text-gray-400 hover:text-white transition-colors group"
        >
          <div className="p-2 rounded-lg group-hover:bg-gray-800 mr-2 transition-colors">
              <ArrowLeft size={20} />
          </div>
          <span className="hidden sm:inline">返回列表</span>
        </button>
        <div className="flex items-center gap-3">
            {showSource && data.sourceUrl && (
             <a 
               href={data.sourceUrl} 
               target="_blank" 
               rel="noopener noreferrer"
               className="hidden sm:flex items-center gap-2 px-4 py-2 border border-gray-700 text-gray-300 text-sm rounded-lg hover:bg-gray-800 transition-colors"
             >
               <ExternalLink size={16} />
               查看原文
             </a>
           )}
            <button
              onClick={handleSaveClick}
              disabled={saving}
              className="flex items-center gap-2 px-4 md:px-6 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 disabled:opacity-50 transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Save size={18} />
              {saving ? '保存中...' : '保存'}
            </button>
        </div>
      </div>
      
      <div className="h-3 md:h-8"></div>

      <div className="mb-5 flex flex-col gap-3 border-y md:rounded-xl md:border border-cyan-400/15 bg-cyan-400/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {completedChecks === publishChecks.length ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> : <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />}
          <div>
            <p className="text-sm font-bold text-white">发布检查：已完成 {completedChecks}/{publishChecks.length}</p>
            <p className="mt-1 text-xs text-slate-400">完善标题、正文、摘要、标签和封面，有助于列表展示与搜索收录。</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {publishChecks.map((item) => (
            <span key={item.label} className={`rounded-full border px-2.5 py-1 text-xs font-medium ${item.complete ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300' : 'border-amber-400/20 bg-amber-400/10 text-amber-200'}`}>
              {item.complete ? '✓' : '○'} {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-gray-900/90 backdrop-blur-sm p-4 md:p-5 border-y md:rounded-xl md:border border-gray-800 space-y-5 shadow-sm">
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="col-span-1">
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-sm font-medium text-gray-400">{titleLabel}</label>
                  <div className="flex gap-2">
                      <button
                        onClick={() => handleRewrite('generate_title')}
                        disabled={rewritingField === 'generate_title' || !data.content}
                        className="px-3 py-1 bg-purple-600 text-white rounded-md text-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:bg-purple-500 shadow-sm hover:shadow-purple-500/30"
                        title="根据详细内容生成标题"
                      >
                        <Wand2 size={13} className={rewritingField === 'generate_title' ? "animate-spin" : ""} />
                        AI生成标题
                      </button>
                      <button
                        onClick={() => handleRewrite('title')}
                        disabled={rewritingField === 'title' || !data.title}
                        className="px-3 py-1 bg-blue-600 text-white rounded-md text-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:bg-blue-500 shadow-sm hover:shadow-blue-500/30"
                        title="优化当前标题"
                      >
                        <RefreshCw size={13} className={rewritingField === 'title' ? "animate-spin" : ""} />
                        AI改写
                      </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={data.title}
                  onChange={(e) => setData({ ...data, title: e.target.value })}
                  className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                  placeholder="输入标题..."
                />
              </div>
              
              <div className="col-span-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {showDate && (
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1.5">发布日期</label>
                      <input
                        type="date"
                        value={data.date || new Date().toISOString().split('T')[0]}
                        onChange={(e) => setData({ ...data, date: e.target.value })}
                        className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                      />
                    </div>
                  )}
                  {showStatus && (
                    <div>
                       <label className="block text-sm font-medium text-gray-400 mb-1.5">状态</label>
                       <select 
                         className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                         value={data.status || 'draft'}
                         onChange={e => setData({ ...data, status: e.target.value })}
                       >
                         <option value="published">已发布</option>
                         <option value="draft">草稿</option>
                         <option value="archived">归档</option>
                       </select>
                    </div>
                  )}
                  {typeof data.isSticky === 'boolean' && (
                    <label className="flex min-h-11 items-center gap-3 rounded-xl border border-gray-800 bg-gray-950/90 px-3 text-sm text-gray-300">
                      <input type="checkbox" checked={Boolean(data.isSticky)} onChange={event => setData({ ...data, isSticky: event.target.checked })} />
                      置顶
                    </label>
                  )}
                  {showType && (
                     <div>
                       <label className="block text-sm font-medium text-gray-400 mb-1.5">类型</label>
                       <select 
                         className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                         value={data.type || 'blue'}
                         onChange={e => setData({ ...data, type: e.target.value })}
                       >
                         <option value="blue">默认 (Blue)</option>
                         <option value="purple">重要 (Purple)</option>
                       </select>
                    </div>
                  )}
              </div>

              {showSlug && (
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">Slug (URL)</label>
                  <input
                    type="text"
                    value={data.slug || ''}
                    onChange={(e) => setData({ ...data, slug: e.target.value })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                    placeholder="custom-url-slug"
                  />
                </div>
              )}

              {showVideo && (
                <div className="md:col-span-2 relative">
                   <label className="block text-sm font-medium text-gray-400 mb-1.5">视频 URL (支持 .mp4, .webm 或外部链接)</label>
                   <div className="flex gap-2">
                     <input
                        type="text"
                        value={data.videoUrl || ''}
                        onChange={(e) => setData({ ...data, videoUrl: e.target.value })}
                        className="flex-1 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                        placeholder="https://... 或上传视频"
                      />
                      <label className={`flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-xl cursor-pointer hover:bg-gray-700 transition-colors ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                        <Upload size={18} />
                        {uploading ? '上传中...' : '上传视频'}
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="video/*"
                          onChange={handleVideoUpload}
                          disabled={uploading}
                        />
                      </label>
                   </div>
                   {data.videoUrl && (
                    <div className="mt-2 relative group w-fit">
                      <video src={data.videoUrl} controls className="h-32 rounded-xl border border-gray-800 bg-black" />
                      <button 
                        onClick={() => setData({...data, videoUrl: ''})}
                        className="absolute top-2 right-2 p-1 bg-black/90 hover:bg-red-500/90 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all"
                        title="移除视频"
                      >
                        <X size={14} />
                      </button>
                    </div>
                   )}
                </div>
              )}
              
              {showSource && (
                 <div className="md:col-span-2">
                   <label className="block text-sm font-medium text-gray-400 mb-1.5">来源信息</label>
                   <div className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-gray-400 flex items-center justify-between">
                      <span>{data.source || '未知'}</span>
                      {data.sourceUrl && <span className="text-xs truncate ml-4 opacity-50">{data.sourceUrl}</span>}
                   </div>
                </div>
              )}

              {showSummary && (
                <div className="md:col-span-2">
                    <div className="flex justify-between items-center mb-1.5">
                        <label className="block text-sm font-medium text-gray-400">简短摘要 (Summary)</label>
                        <button
                          onClick={() => handleRewrite('generate_summary')}
                          disabled={rewritingField === 'generate_summary' || !data.content}
                          className="px-3 py-1 bg-purple-600 text-white rounded-md text-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:bg-purple-500 shadow-sm hover:shadow-purple-500/30"
                          title="根据详细内容生成摘要"
                        >
                          <Wand2 size={13} className={rewritingField === 'generate_summary' ? "animate-spin" : ""} />
                          AI生成摘要
                        </button>
                    </div>
                    <p className="text-xs text-gray-500 mb-1.5">显示在列表页的简短描述</p>
                    <textarea
                      value={data.summary || ''}
                      onChange={(e) => setData({ ...data, summary: e.target.value })}
                      className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-3 text-white h-24 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none resize-none transition-all"
                      placeholder="简要描述..."
                    />
                </div>
              )}

              {showTags && (
                <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">标签 (多个标签用逗号分隔)</label>
                    <input
                      type="text"
                      value={data.tags || ''}
                      onChange={(e) => setData({ ...data, tags: e.target.value })}
                      className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                      placeholder="例如: AI, LLM, OpenAI"
                    />
                </div>
              )}

              {showCoverImage && (
                <div className="md:col-span-2 relative">
                   <label className="block text-sm font-medium text-gray-400 mb-1.5">封面图 URL</label>
                   <div className="flex flex-col gap-2 sm:flex-row">
                     <input
                        type="text"
                        value={data.coverImage || ''}
                        onChange={(e) => setData({ ...data, coverImage: e.target.value })}
                        onPaste={handlePaste}
                        className="flex-1 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                        placeholder="https://... 或粘贴图片上传"
                      />
                      <button
                        onClick={() => {
                            setAiImagePrompt(data.title || data.summary || '');
                            setShowAiImageModal(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-orange-600 to-red-600 text-white rounded-xl hover:shadow-lg hover:shadow-orange-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
                      >
                        <Sparkles size={18} />
                        AI生图
                      </button>
                      <label className={`flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-xl cursor-pointer hover:bg-gray-700 transition-colors ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                        <Upload size={18} />
                        {uploading ? '上传中...' : '上传图片'}
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={uploading}
                        />
                      </label>
                   </div>
                   
                   {/* AI Image Modal */}
                   {showAiImageModal && (
                    <>
                        <div 
                            className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[100] animate-fade-in"
                            onClick={() => !isGeneratingImage && setShowAiImageModal(false)}
                        />
                        <div className="absolute top-20 left-0 z-[101] w-full max-w-md animate-fade-in">
                            <div className="bg-gray-900 border border-gray-800 rounded-xl shadow-2xl overflow-hidden">
                                <div className="p-5 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                            <Sparkles className="text-orange-500" size={20} />
                                            AI 封面生成 (火山引擎)
                                        </h3>
                                        <button 
                                            onClick={() => !isGeneratingImage && setShowAiImageModal(false)}
                                            className="text-gray-400 hover:text-white transition-colors"
                                        >
                                            <X size={20} />
                                        </button>
                                    </div>
                                    
                                    <p className="text-sm text-gray-400">
                                        输入画面描述，AI 将为您生成一张封面图。
                                    </p>
    
                                    <textarea
                                        value={aiImagePrompt}
                                        onChange={(e) => setAiImagePrompt(e.target.value)}
                                        className="w-full h-32 bg-gray-950 border border-gray-800 rounded-lg p-3 text-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-none resize-none"
                                        placeholder="例如：科技感十足的未来城市，赛博朋克风格..."
                                    />
                                    
                                    <div className="flex justify-end gap-3 pt-2">
                                        <button
                                            onClick={() => setShowAiImageModal(false)}
                                            disabled={isGeneratingImage}
                                            className="px-4 py-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                                        >
                                            取消
                                        </button>
                                        <button
                                            onClick={handleAiImageGenerate}
                                            disabled={isGeneratingImage || !aiImagePrompt.trim()}
                                            className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-orange-600 to-red-600 text-white rounded-lg hover:shadow-lg hover:shadow-orange-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                        >
                                            {isGeneratingImage ? '生成中...' : '开始生成'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                   )}

                   {data.coverImage && (
                    <div className="mt-2 relative group w-fit">
                      <img src={data.coverImage} alt="Cover" className="h-32 object-cover rounded-xl border border-gray-800" />
                      <button 
                        onClick={() => setData({...data, coverImage: ''})}
                        className="absolute top-2 right-2 p-1 bg-black/90 hover:bg-red-500/90 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all"
                        title="移除封面"
                      >
                        <X size={14} />
                      </button>
                    </div>
                   )}
                </div>
              )}
          </div>

          <div className="flex flex-col">
              <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-sm font-medium text-gray-400">详细内容 (Rich Text)</label>
                  <button
                    onClick={() => handleRewrite('content')}
                    disabled={rewritingField === 'content' || !data.content}
                    className="px-3 py-1 bg-blue-600 text-white rounded-md text-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:bg-blue-500 shadow-sm hover:shadow-blue-500/30"
                  >
                    <RefreshCw size={13} className={rewritingField === 'content' ? "animate-spin" : ""} />
                    AI润色改写
                  </button>
              </div>
              <p className="text-xs text-gray-500 mb-1.5">文章详情页的内容，支持富文本编辑</p>
              <RichEditor
                content={data.content || ''}
                onChange={(content) => setData({ ...data, content })}
              />
          </div>
        </div>
      </div>
    </div>
  );
}
