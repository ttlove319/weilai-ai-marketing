import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { CATEGORIES } from '../constants';
import { Article } from '../types';
import QuillEditor from './QuillEditor';
import ErrorBoundary from './ErrorBoundary';

interface CreatePostModalProps {
  onClose: () => void;
  onSuccess: (post: Article) => void;
  initialData?: { title: string; content: string };
  post?: Article;
}

const CreatePostModal: React.FC<CreatePostModalProps> = ({ onClose, onSuccess, initialData, post }) => {
  const [title, setTitle] = useState(initialData?.title || post?.title || '');
  const [content, setContent] = useState(initialData?.content || post?.content || '');
  const [categoryId, setCategoryId] = useState(post?.categoryId || 'updates');
  const [coverImage, setCoverImage] = useState(post?.cover || '');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [rewritingTitle, setRewritingTitle] = useState(false);
  const [isMaximized, setIsMaximized] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [generatingArticle, setGeneratingArticle] = useState(false);

  // Draft auto-save & restore
  useEffect(() => {
    // Only restore if creating new post
    if (!initialData && !post) {
        try {
            const draft = localStorage.getItem('create_post_draft');
            if (draft) {
                const { title: dTitle, content: dContent, timestamp } = JSON.parse(draft);
                // Valid for 24 hours
                if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
                    if (dTitle || dContent) {
                        // Auto restore or ask user. For mobile, auto restore is better UX if fields are empty
                        if (!title && !content) {
                            setTitle(dTitle || '');
                            setContent(dContent || '');
                        }
                    }
                }
            }
        } catch (e) {}
    }
  }, []);

  useEffect(() => {
    if (!post && (title || content)) {
        const timeout = setTimeout(() => {
            localStorage.setItem('create_post_draft', JSON.stringify({
                title,
                content,
                timestamp: Date.now()
            }));
        }, 1000);
        return () => clearTimeout(timeout);
    }
  }, [title, content, post]);

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title);
      setContent(initialData.content);
    } else if (post) {
      setTitle(post.title);
      setContent(post.content);
      setCategoryId(post.categoryId || 'updates');
      setCoverImage(post.cover || '');
    }
  }, [initialData, post]);

  const handleGenerateArticle = async () => {
    if (!title) {
        alert('请先输入文章标题');
        return;
    }
    setGeneratingArticle(true);
    try {
        const response = await fetch('/api/ai/rewrite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                input: title, 
                type: 'generate_article' 
            })
        });
        const data = await response.json();
        
        if (data.content) {
            if (data.title) setTitle(data.title);
            setContent(data.content);
        } else {
            alert('生成失败，请重试');
        }
    } catch (e) {
        console.error(e);
        alert('请求失败');
    } finally {
        setGeneratingArticle(false);
    }
  };

  const handleRewriteTitle = async () => {
    if (!title && !content) {
        alert('请先输入标题或内容');
        return;
    }
    setRewritingTitle(true);
    try {
        const response = await fetch('/api/ai/rewrite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                input: content || title, 
                type: 'generate_title' 
            })
        });
        const data = await response.json();
        if (data.title) {
            setTitle(data.title);
        } else {
            alert('生成失败，请重试');
        }
    } catch (e) {
        console.error(e);
        alert('请求失败');
    } finally {
        setRewritingTitle(false);
    }
  };

  const handleOptimizeContent = async () => {
    if (!content) {
        alert('请先输入内容');
        return;
    }
    setOptimizing(true);
    try {
        const cleanContent = content.replace(/<(.|\n)*?>/g, '').trim();
        const response = await fetch('/api/ai/rewrite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                input: cleanContent, 
                type: 'optimize_content'
            })
        });
        const data = await response.json();
        if (data.body) {
            setContent(data.body);
        } else {
            alert('优化失败，请重试');
        }
    } catch (e) {
        console.error(e);
        alert('请求失败');
    } finally {
        setOptimizing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    setUploading(true);
    const url = await api.uploadFile(file);
    if (url) {
        setCoverImage(url);
    } else {
        alert('上传失败');
    }
    setUploading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Check for empty content (Quill might leave <p><br></p>)
    const cleanContent = content.replace(/<(.|\n)*?>/g, '').trim();
    if (!categoryId) {
        alert('请选择文章分类');
        return;
    }

    if (!title.trim() || !cleanContent) {
        if (!title.trim()) alert('请输入标题');
        else alert('请输入内容');
        return;
    }

    if (title.length > 100) {
        alert('标题不能超过 100 个字符');
        return;
    }

    if (cleanContent.length < 10) {
        alert('内容太短，请至少输入 10 个字符');
        return;
    }

    setLoading(true);
    
    try {
      let result;
      if (post && post.id) {
        result = await api.updatePost(post.id, {
           title, 
           content, 
           category: categoryId || undefined, 
           cover: coverImage
        } as any);
      } else {
        result = await api.createPost(title, content, categoryId || undefined, coverImage);
      }

      if (result) {
         localStorage.removeItem('create_post_draft'); // Clear draft
         onSuccess(result);
      }
    } catch (e: any) {
      alert(e.message || (post ? '更新出错' : '发布出错'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-[2000] flex items-center justify-center bg-black/90 backdrop-blur-md transition-all duration-300 ${isMaximized ? 'p-0' : 'p-4'}`}>
      <div className={`bg-[#1a1d24] border border-white/10 relative overflow-hidden animate-slide-up flex flex-col shadow-2xl ${isMaximized ? 'w-full h-full rounded-none' : 'w-full max-w-lg rounded-3xl'}`}>
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-[#1a1d24] z-20 shrink-0">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <i className="fas fa-pen-nib text-amber-500"></i>
                {post ? '编辑文章' : (initialData ? '编辑 AI 文章' : '发布新文章')}
            </h3>
            <div className="flex items-center gap-3">
                <button 
                    onClick={() => setIsMaximized(!isMaximized)} 
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                    title={isMaximized ? "退出全屏" : "全屏编辑"}
                >
                  <i className={`fas ${isMaximized ? 'fa-compress' : 'fa-expand'}`}></i>
                </button>
                <button 
                    onClick={onClose} 
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-500/20 text-white/60 hover:text-red-500 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
            </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar relative z-10">
            <form onSubmit={handleSubmit} className="p-6 space-y-6 flex flex-col min-h-full">
                
                {/* Title Section */}
                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">文章标题</label>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={handleGenerateArticle}
                                disabled={generatingArticle || !title}
                                className="text-xs bg-green-500/20 text-green-400 hover:bg-green-500/30 px-3 py-1 rounded-full flex items-center gap-1 transition-all disabled:opacity-50"
                            >
                                <i className={`fas fa-robot ${generatingArticle ? 'animate-spin' : ''}`}></i>
                                {generatingArticle ? '生成中...' : '一键创建文章'}
                            </button>
                            <button
                                type="button"
                                onClick={handleRewriteTitle}
                                disabled={rewritingTitle || (!title && !content)}
                                className="text-xs bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 px-3 py-1 rounded-full flex items-center gap-1 transition-all disabled:opacity-50"
                            >
                                <i className={`fas fa-magic ${rewritingTitle ? 'animate-spin' : ''}`}></i>
                                {rewritingTitle ? '生成中...' : '一键改写标题'}
                            </button>
                        </div>
                    </div>
                    <input 
                        type="text" 
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-bold focus:border-amber-500 focus:ring-1 focus:ring-amber-500/50 outline-none transition-all placeholder:text-gray-600"
                        placeholder="输入精彩的标题..."
                    />
                </div>

                {/* Metadata Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     {/* Category */}
                     <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">选择分类</label>
                        <div className="relative">
                            <select
                                value={categoryId}
                                onChange={(e) => setCategoryId(e.target.value)}
                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white appearance-none focus:border-amber-500 outline-none transition-colors cursor-pointer"
                            >
                                {CATEGORIES.map(cat => (
                                <option key={cat.id} value={cat.id} className="bg-[#1a1d24]">
                                    {cat.name}
                                </option>
                                ))}
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                                <i className="fas fa-chevron-down text-xs"></i>
                            </div>
                        </div>
                     </div>

                     {/* Cover Image */}
                     <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">封面图片</label>
                        <div className="flex gap-3">
                            <label className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-black/20 border border-white/10 border-dashed rounded-xl text-gray-400 cursor-pointer hover:bg-white/5 hover:border-amber-500/50 transition-all ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                                <i className="fas fa-image"></i>
                                <span className="text-sm">{uploading ? '上传中...' : '上传封面'}</span>
                                <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={uploading} />
                            </label>
                            {coverImage && (
                                <div className="relative w-16 h-12 rounded-lg overflow-hidden border border-white/20 shrink-0 group">
                                    <img src={coverImage} alt="Cover" className="w-full h-full object-cover" />
                                    <button 
                                        type="button"
                                        onClick={() => setCoverImage('')}
                                        className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white"
                                    >
                                        <i className="fas fa-trash text-xs"></i>
                                    </button>
                                </div>
                            )}
                        </div>
                     </div>
                </div>

                {/* Rich Text Editor */}
                <div className="flex-1 flex flex-col space-y-2 min-h-[300px]">
                     <div className="flex justify-between items-center">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">详细内容</label>
                        <button
                            type="button"
                            onClick={handleOptimizeContent}
                            disabled={optimizing || !content}
                            className="text-xs bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 px-3 py-1 rounded-full flex items-center gap-1 transition-all disabled:opacity-50"
                        >
                            <i className={`fas fa-wand-magic-sparkles ${optimizing ? 'animate-spin' : ''}`}></i>
                            {optimizing ? '优化中...' : 'AI 一键优化排版'}
                        </button>
                     </div>
                     <div className="flex-1 bg-black/20 border border-white/10 rounded-xl focus-within:border-amber-500 transition-colors flex flex-col relative">
                        <ErrorBoundary>
                            <QuillEditor 
                                value={content}
                                onChange={setContent}
                                placeholder="请输入内容..."
                                className="flex-1 text-white flex flex-col h-full"
                            />
                        </ErrorBoundary>
                     </div>
                     <style>{`
                        .quill-editor-container { display: flex; flex-direction: column; height: 100%; min-height: 250px; }
                        .ql-toolbar { 
                            border: none !important; 
                            border-bottom: 1px solid rgba(255,255,255,0.1) !important; 
                            background: rgba(26, 29, 36, 0.95); /* Dark background matching modal */
                            backdrop-filter: blur(10px);
                            position: sticky;
                            top: 0;
                            z-index: 50;
                        }
                        .ql-container { border: none !important; flex: 1; overflow-y: auto; font-size: 16px; color: #fff; }
                        .ql-editor { min-height: 200px; padding: 1rem; }
                        .ql-editor.ql-blank::before { color: rgba(255,255,255,0.3); font-style: normal; }
                        .ql-stroke { stroke: rgba(255,255,255,0.7) !important; }
                        .ql-fill { fill: rgba(255,255,255,0.7) !important; }
                        .ql-picker { color: rgba(255,255,255,0.7) !important; }
                        /* Ensure tooltip (link editor) is visible */
                        .ql-tooltip { z-index: 1000; }
                     `}</style>
                </div>

                <div className="h-4"></div>
            </form>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/10 bg-[#1a1d24] z-20 shrink-0">
            <button 
              onClick={(e) => handleSubmit(e)} 
              disabled={loading}
              className={`w-full bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold py-3.5 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 ${
                loading ? 'opacity-70 cursor-wait' : ''
              }`}
            >
              {loading ? (
                <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>正在发布...</span>
                </>
              ) : (
                <>
                  <i className="fas fa-paper-plane"></i>
                  <span>立即发布文章</span>
                </>
              )}
            </button>
        </div>
      </div>
    </div>
  );
};

export default CreatePostModal;