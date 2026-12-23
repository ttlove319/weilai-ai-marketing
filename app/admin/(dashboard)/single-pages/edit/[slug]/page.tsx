"use client";
import { useEffect, useState, use, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Save, ArrowLeft, Plus, Trash, Upload, Music, Image as ImageIcon } from 'lucide-react';
import dynamic from 'next/dynamic';

import { defaultAuthorData } from '@/app/about/author/data';

const RichEditor = dynamic(() => import('../../../../components/RichEditor'), { ssr: false });

type Feature = {
  title: string;
  description: string;
  icon?: string;
};

type SinglePage = {
  id?: number;
  title: string;
  slug: string;
  content: string;
  features: Feature[];
};

export default function EditSinglePage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [page, setPage] = useState<SinglePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);
  const [isJsonMode, setIsJsonMode] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.adminEditorActive = 'true';
    window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: true } }));
    return () => {
      delete document.documentElement.dataset.adminEditorActive;
      window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: false } }));
    };
  }, []);

  useEffect(() => {
    (async () => {
      if (!resolvedParams?.slug) return;
      const slug = resolvedParams.slug;
      
      try {
        const res = await fetch(`/api/single-pages/${slug}`);
        if (res.ok) {
          const data = await res.json();
          // Parse features if it's a string
          let features = [];
          try {
             features = typeof data.features === 'string' ? JSON.parse(data.features) : (data.features || []);
          } catch(e) {}

          setPage({ ...data, features });
          
          // Auto-detect JSON mode
          if (slug === 'about-author' && data.content && data.content.trim().startsWith('{')) {
            setIsJsonMode(true);
          }
        } else {
           // Not found, init with defaults
           if (slug === 'about-platform') {
             // ... existing fallback ...
             setPage({
               title: '关于平台',
               slug: 'about-platform',
               content: '这是一个目前市面上非常领先的AI驱动开发的独立部署的智能网站管理系统。',
               features: [
                 { title: '智能语音交互系统', description: '可回答各种问题，包括站内自有专业知识库、站内文章动态、阅读站内文章、执行站内各种已经设置好的命令' },
                 { title: '手势隔空交互系统', description: '手掌激活、左滑栏目间翻页、右滑返回、上滑向上滚动、下滑返回顶端、捏手双击、握拳返回首页' },
                 { title: '定时文章采集系统', description: '可指定时间，设定不同任务执行自动采集文章。' },
                 { title: '文章自动改写系统', description: '可根据一个链接或一个标题，采集并改写、扩写文章内容' },
                 { title: '标题自动创建文章', description: '输入一个话题自动创建文章标题、文章摘要、文章详细内容' },
                 { title: '智能客服系统', description: '前端文字输入或语音输入的信息，在后端客服系统全部记录，并可参与人工客服事实回复消息，前端带语音播报功能' },
                 { title: '网站访问统计系统', description: '详细的内置网站访问统计，包含：今日浏览量、来路、访问哪些页面等信息' },
                 { title: '各种AI小工具等', description: 'AI图片编辑、视频解析。后续开发上更多小工具，包含Markdown转word等。' },
               ]
             });
           } else if (slug === 'about-author') {
             // Default for about-author
             setPage({
               title: '关于作者',
               slug: 'about-author',
               content: JSON.stringify(defaultAuthorData, null, 2),
               features: [
                 { title: '姓名', description: 'Alex Chen' },
                 { title: '头像', description: '' }, // Admin can upload
                 { title: '背景音乐', description: '' } // Admin can upload
               ]
             });
             setIsJsonMode(true);
           } else {
             setPage({ title: '', slug, content: '', features: [] });
           }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [resolvedParams?.slug]);

  const handleSave = async () => {
    if (!page) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/single-pages/${page.slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(page)
      });
      if (res.ok) {
        alert('保存成功');
      } else {
        alert('保存失败');
      }
    } catch (e) {
      alert('保存出错');
    } finally {
      setSaving(false);
    }
  };

  const addFeature = () => {
    if (!page) return;
    setPage({ ...page, features: [...page.features, { title: '', description: '' }] });
  };

  const removeFeature = (index: number) => {
    if (!page) return;
    const newFeatures = [...page.features];
    newFeatures.splice(index, 1);
    setPage({ ...page, features: newFeatures });
  };

  const updateFeature = (index: number, field: keyof Feature, value: string) => {
    if (!page) return;
    const newFeatures = [...page.features];
    newFeatures[index] = { ...newFeatures[index], [field]: value };
    setPage({ ...page, features: newFeatures });
  };

  const loadDefaultTemplate = () => {
    if (!page) return;
    if (confirm('确定要加载默认模板吗？这将覆盖当前内容。')) {
      setPage({
        ...page,
        content: JSON.stringify(defaultAuthorData, null, 2)
      });
      setIsJsonMode(true);
    }
  };

  const handleFileUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(index);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        updateFeature(index, 'description', data.url);
      } else {
        alert('Upload failed');
      }
    } catch (error) {
      console.error('Error uploading file:', error);
      alert('Error uploading file');
    } finally {
      setUploading(null);
      e.target.value = '';
    }
  };

  if (loading || !page) return <div className="p-8 text-white">加载中...</div>;

  return (
    <div className="pb-[calc(5rem+env(safe-area-inset-bottom))] min-h-screen text-white md:pb-20">
        {/* Header */}
        <div className="relative z-30 flex items-center justify-between gap-3 border-b border-gray-800 bg-gray-900/95 p-3 shadow-xl backdrop-blur-md md:sticky md:top-0 md:rounded-b-xl md:border-x md:p-4">
           <div className="flex min-w-0 items-center gap-2 md:gap-4">
               <button onClick={() => router.back()} className="text-gray-400 hover:text-white flex items-center gap-1"><ArrowLeft size={18} /> 返回</button>
               <h1 className="truncate text-sm font-bold md:text-xl">编辑单页: {page.slug}</h1>
           </div>
           <button onClick={handleSave} disabled={saving} className="shrink-0 bg-purple-600 px-4 md:px-6 py-2 rounded-lg flex items-center gap-2 hover:bg-purple-500 transition-colors">
               <Save size={18} /> {saving ? '保存中...' : '保存'}
           </button>
        </div>

        <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6 md:space-y-8">
            <div className="space-y-2">
                <label className="text-gray-400">页面标题</label>
                <input 
                  value={page.title} 
                  onChange={e => setPage({...page, title: e.target.value})}
                  className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-2 outline-none focus:border-purple-500"
                />
            </div>

            <div className="space-y-2">
                <div className="flex justify-between items-center mb-2">
                   <label className="text-gray-400">介绍内容</label>
                   <div className="flex gap-2">
                      {page.slug === 'about-author' && (
                        <button 
                          onClick={loadDefaultTemplate}
                          className="text-xs bg-blue-600 px-2 py-1 rounded hover:bg-blue-500"
                        >
                          加载默认模板
                        </button>
                      )}
                      <button 
                        onClick={() => setIsJsonMode(!isJsonMode)}
                        className={`text-xs px-2 py-1 rounded border ${isJsonMode ? 'bg-yellow-600 border-yellow-500 text-white' : 'border-gray-600 text-gray-400 hover:text-white'}`}
                      >
                        {isJsonMode ? '切换至富文本' : '切换至代码模式'}
                      </button>
                   </div>
                </div>
                
                {isJsonMode ? (
                  <textarea
                    value={page.content}
                    onChange={e => setPage({...page, content: e.target.value})}
                    className="w-full h-[600px] bg-gray-950 border border-gray-800 rounded-xl p-4 font-mono text-sm text-green-400 outline-none focus:border-purple-500"
                    spellCheck={false}
                  />
                ) : (
                  <RichEditor 
                     content={page.content} 
                     onChange={(c: string) => setPage({...page, content: c})} 
                  />
                )}
            </div>

            <div className="space-y-4">
                <div className="flex justify-between items-center">
                    <label className="text-gray-400">功能卡片 (Features)</label>
                    <button onClick={addFeature} className="text-sm bg-gray-800 px-3 py-1 rounded-lg hover:bg-gray-700 flex items-center gap-1">
                        <Plus size={14} /> 添加卡片
                    </button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {page.features.map((feature, idx) => (
                        <div key={idx} className="bg-gray-900/90 p-4 rounded-xl border border-gray-800 relative group">
                            <button 
                                onClick={() => removeFeature(idx)} 
                                className="absolute top-2 right-2 p-2 text-red-400 bg-gray-950/80 rounded-lg opacity-100 md:p-0 md:text-gray-600 md:bg-transparent md:opacity-0 md:group-hover:opacity-100 hover:text-red-400 transition-opacity"
                            >
                                <Trash size={16} />
                            </button>
                            <div className="flex gap-2 mb-2">
                                <input 
                                    placeholder="图标 (Lucide Icon Name)"
                                    value={feature.icon || ''}
                                    onChange={e => updateFeature(idx, 'icon', e.target.value)}
                                    className="w-1/3 bg-transparent border-b border-gray-700 pb-1 focus:border-purple-500 outline-none text-xs text-purple-400 font-mono"
                                />
                                <input 
                                    placeholder="功能标题"
                                    value={feature.title}
                                    onChange={e => updateFeature(idx, 'title', e.target.value)}
                                    className="flex-1 bg-transparent border-b border-gray-700 pb-1 focus:border-purple-500 outline-none font-bold text-white"
                                />
                            </div>
                            
                            <div className="relative">
                                <textarea 
                                    placeholder="功能描述 (或上传文件URL)"
                                    value={feature.description}
                                    onChange={e => updateFeature(idx, 'description', e.target.value)}
                                    className="w-full bg-transparent text-sm text-gray-400 outline-none resize-none h-20 pr-8"
                                />
                                {/* File Upload Trigger */}
                                <div className="absolute bottom-2 right-2">
                                    <input
                                        type="file"
                                        id={`file-upload-${idx}`}
                                        className="hidden"
                                        onChange={(e) => handleFileUpload(idx, e)}
                                    />
                                    <label
                                        htmlFor={`file-upload-${idx}`}
                                        className="cursor-pointer text-gray-500 hover:text-purple-400 transition-colors p-1 block"
                                        title="上传文件 (图片/音频)"
                                    >
                                        {uploading === idx ? (
                                            <div className="animate-spin w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full"></div>
                                        ) : (
                                            <Upload size={16} />
                                        )}
                                    </label>
                                </div>
                            </div>

                            {/* Preview Helpers */}
                            {feature.description && (feature.description.startsWith('/uploads/') || feature.description.startsWith('http')) && (
                                <div className="mt-2 text-xs text-gray-500 flex items-center gap-2">
                                    {['.mp3', '.wav', '.ogg'].some(ext => feature.description.toLowerCase().endsWith(ext)) ? (
                                        <div className="flex items-center gap-1 text-cyan-400">
                                            <Music size={12} /> 音频文件
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1 text-purple-400">
                                            <ImageIcon size={12} /> 图片文件
                                        </div>
                                    )}
                                    <span className="truncate max-w-[200px]">{feature.description.split('/').pop()}</span>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
  );
}
