"use client";

import { useEffect, useState, useRef } from 'react';
import { Trash2, RefreshCw, Plus, X, Edit2, ImageIcon, Link as LinkIcon, Eye, EyeOff, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Banner = {
  id: number;
  title: string;
  subtitle: string | null;
  image: string;
  link: string | null;
  order: number;
  isVisible: boolean;
  animationDuration: number;
  playSound: boolean;
  tagHeading: string | null;
  tags: string[];
  tagLink: string | null;
  createdAt: string;
};

export default function BannersManager() {
  const [items, setItems] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<Banner> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/banners');
      if (res.ok) {
        const data = await res.json();
        setItems(data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    try {
        const rawId = (editingItem as any).id;
        const idNum = typeof rawId === 'string' ? parseInt(rawId, 10) : Number(rawId);
        const hasId = Number.isInteger(idNum) && idNum > 0;
        const url = hasId ? `/api/admin/banners/${String(idNum)}` : '/api/admin/banners';
        const method = hasId ? 'PUT' : 'POST';

        const payload: any = {
            title: editingItem.title,
            subtitle: editingItem.subtitle,
            image: editingItem.image,
            link: editingItem.link,
            order: typeof editingItem.order === 'number' ? editingItem.order : parseInt(String(editingItem.order || 0), 10),
            isVisible: editingItem.isVisible,
            animationDuration: editingItem.animationDuration ?? 6,
            playSound: editingItem.playSound ?? false,
            tagHeading: editingItem.tagHeading,
            tags: Array.isArray(editingItem.tags) ? editingItem.tags : [],
            tagLink: editingItem.tagLink
        };

        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(hasId ? { id: idNum, ...payload } : payload)
        });

        if (res.ok) {
            load();
            setEditingItem(null);
            setIsCreating(false);
            router.refresh();
        } else {
            let msg = '保存失败';
            try {
              const errorData = await res.json();
              msg = errorData?.error || errorData?.message || msg;
            } catch {}
            alert(msg);
        }
    } catch (error) {
        console.error(error);
        const msg = (error as any)?.message ? `保存出错: ${(error as any).message}` : '保存出错';
        alert(msg);
    }
  };

  const uploadFile = async (file: File) => {
    // 100MB limit
    if (file.size > 100 * 1024 * 1024) {
        alert('文件大小不能超过 100MB');
        return;
    }

    setUploading(true);

    try {
      // Use Raw Body Upload to avoid FormData limits
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
            'Content-Type': file.type,
            'X-Filename': encodeURIComponent(file.name)
        },
        body: file,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          setEditingItem(prev => prev ? { ...prev, image: data.url } : null);
        }
      } else {
        const error = await res.json();
        alert(error.error || '上传失败');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('上传出错，请检查网络或文件大小');
    } finally {
      setUploading(false);
      // Reset input so same file can be selected again if needed
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadFile(file);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          await uploadFile(file);
          break; // Only upload the first image found
        }
      }
    }
  };

  const remove = async (id: number) => {
    if (!confirm('确定删除该Banner？')) return;
    const res = await fetch(`/api/admin/banners/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setItems(prev => prev.filter(p => p.id !== id));
      router.refresh();
    } else {
      alert('删除失败');
    }
  };

  const toggleVisible = async (item: Banner) => {
    const res = await fetch(`/api/admin/banners/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isVisible: !item.isVisible })
    });
    
    if (res.ok) {
      setItems(prev => prev.map(i => 
        i.id === item.id ? { ...i, isVisible: !item.isVisible } : i
      ));
    } else {
      alert('操作失败');
    }
  };

  const openEdit = (item: Banner) => {
    setEditingItem(item);
    setIsCreating(false);
  };

  const openCreate = () => {
    setEditingItem({
        title: '',
        subtitle: '',
        image: '',
        link: '',
        order: 0,
        isVisible: true,
        animationDuration: 6,
        playSound: false,
        tagHeading: '',
        tags: [],
        tagLink: ''
    });
    setIsCreating(true);
  };

  const isVideo = (url: string) => {
    if (!url) return false;
    const cleanUrl = url.split('?')[0];
    const ext = cleanUrl.split('.').pop()?.toLowerCase();
    return ['mp4', 'webm', 'mov'].includes(ext || '');
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="admin-mobile-banner-header flex items-center justify-between gap-3 px-4 md:px-0">
        <div>
          <h1 className="hidden text-2xl font-bold text-white md:block">Banner 管理</h1>
          <p className="text-sm text-gray-400 mt-1">管理首页轮播图 (支持图片和 MP4 视频)</p>
        </div>
        <div className="flex shrink-0 gap-2 md:gap-3">
            <button
              onClick={openCreate}
              className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm rounded-lg hover:shadow-lg transition-all"
            >
              <Plus size={16} />
              添加 Banner
            </button>
            <button onClick={load} className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all text-sm">
              <RefreshCw size={16} />
              刷新
            </button>
        </div>
      </div>

      <div className="grid gap-0 md:gap-4">
        {items.map(item => (
          <div 
            key={item.id} 
            className="admin-mobile-list-row bg-gray-900/90 backdrop-blur-sm p-4 md:p-5 rounded-none md:rounded-xl border-x-0 border-t md:border border-gray-800 hover:border-gray-600 transition-all flex flex-col md:flex-row md:items-center justify-between group shadow-sm hover:shadow-md"
          >
            <div className="admin-mobile-banner-content flex items-center gap-5 overflow-hidden flex-1">
               {/* Image Preview */}
               <div className="admin-mobile-banner-media shrink-0 w-32 h-20 rounded-lg bg-gray-800 overflow-hidden border border-gray-700 relative group/img">
                   {item.image ? (
                       isVideo(item.image) ? (
                         <video 
                           src={item.image} 
                           className="w-full h-full object-cover" 
                           muted 
                           loop 
                           autoPlay 
                           playsInline 
                         />
                       ) : (
                         <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                       )
                   ) : (
                       <div className="w-full h-full flex items-center justify-center text-gray-500">
                           <ImageIcon size={20} />
                       </div>
                   )}
               </div>

               <div className="admin-mobile-banner-copy flex-1 min-w-0 py-1">
                 <div className="flex flex-wrap items-center gap-3 mb-1">
                   <h3 className="text-lg font-bold text-white truncate" title={item.title}>
                    {item.title}
                  </h3>
                   {!item.isVisible && (
                       <span className="text-xs text-gray-400 bg-gray-800 border border-gray-700 px-2 py-0.5 rounded">已隐藏</span>
                   )}
                 </div>
                 <div className="flex flex-wrap items-center gap-2 md:gap-4 text-xs text-gray-500">
                    <span className="bg-gray-800 px-2 py-0.5 rounded">排序: {item.order}</span>
                    <span className="bg-gray-800 px-2 py-0.5 rounded">动画: {item.animationDuration ?? 6} 秒</span>
                    <span className="bg-gray-800 px-2 py-0.5 rounded">声音: {item.playSound ? '开启' : '静音'}</span>
                    {item.link && (
                        <span className="flex items-center gap-1 truncate max-w-[200px]" title={item.link}>
                            <LinkIcon size={12} />
                            {item.link}
                        </span>
                    )}
                 </div>
                 {item.subtitle && (
                    <p className="text-gray-400 text-sm line-clamp-1 mt-1">
                        {item.subtitle}
                    </p>
                 )}
                 {(item.tagHeading || item.tags?.length > 0) && (
                    <div className="mt-2 flex items-center gap-2 overflow-hidden text-xs text-gray-400">
                        {item.tagHeading && <span className="shrink-0 rounded bg-red-600/80 px-2 py-0.5 text-white">{item.tagHeading}</span>}
                        {item.tags?.length > 0 && <span className="truncate">{item.tags.join('、')}</span>}
                    </div>
                 )}
               </div>
            </div>

            <div className="admin-mobile-list-actions mt-3 flex w-full items-center justify-end gap-2 opacity-100 translate-x-0 transition-all md:mt-0 md:w-auto md:opacity-0 md:translate-x-4 md:group-hover:opacity-100 md:group-hover:translate-x-0">
              <button
                onClick={() => toggleVisible(item)}
                className={`p-2.5 border border-transparent rounded-lg transition-all ${!item.isVisible ? 'text-gray-400 hover:text-white' : 'text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/50'}`}
                title={item.isVisible ? "隐藏" : "显示"}
              >
                {item.isVisible ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
              
              <button
                onClick={() => openEdit(item)}
                className="p-2.5 text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/50 border border-transparent rounded-lg transition-all"
                title="编辑"
              >
                <Edit2 size={18} />
              </button>
              
              <button
                onClick={() => remove(item.id)}
                className="p-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/50 border border-transparent rounded-lg transition-all"
                title="删除"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500 bg-gray-900/90 rounded-xl border border-gray-800 border-dashed">
            暂无 Banner
          </div>
        )}
      </div>

      {editingItem && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
            <div className="flex h-dvh w-full max-w-lg flex-col overflow-hidden bg-gray-900 pt-[env(safe-area-inset-top)] shadow-2xl md:h-auto md:max-h-[90vh] md:rounded-xl md:border md:border-gray-800 md:pt-0">
                <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-800 shrink-0">
                    <h2 className="text-xl font-bold text-white">{isCreating ? '添加 Banner' : '编辑 Banner'}</h2>
                    <button onClick={() => setEditingItem(null)} className="text-gray-400 hover:text-white">
                        <X size={24} />
                    </button>
                </div>
                
                <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">标题</label>
                        <input
                            type="text"
                            value={editingItem.title || ''}
                            onChange={e => setEditingItem({...editingItem, title: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">副标题 (可选)</label>
                        <input
                            type="text"
                            value={editingItem.subtitle || ''}
                            onChange={e => setEditingItem({...editingItem, subtitle: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">标签栏标题</label>
                        <input
                            type="text"
                            value={editingItem.tagHeading || ''}
                            onChange={e => setEditingItem({...editingItem, tagHeading: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            placeholder="例如：本站主要探索"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">标签（每行一个）</label>
                        <textarea
                            value={Array.isArray(editingItem.tags) ? editingItem.tags.join('\n') : ''}
                            onChange={e => setEditingItem({...editingItem, tags: e.target.value.split('\n')})}
                            rows={8}
                            className="w-full resize-y bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            placeholder={'AI\n大模型\nAI Coding'}
                        />
                        <p className="mt-1 text-xs text-gray-500">保存时会自动去除空行和重复标签，标签数量不限。</p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">标签点击链接（可选）</label>
                        <input
                            type="text"
                            value={editingItem.tagLink || ''}
                            onChange={e => setEditingItem({...editingItem, tagLink: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            placeholder="留空则跳转到 /tags/标签名"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">图片链接</label>
                        <div className="flex gap-2" onPaste={handlePaste}>
                            <input
                                type="text"
                                value={editingItem.image || ''}
                                onChange={e => setEditingItem({...editingItem, image: e.target.value})}
                                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                                required
                                placeholder="https://... 或粘贴图片"
                            />
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileUpload}
                                className="hidden"
                                accept="image/*,video/mp4,video/webm,video/quicktime"
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading}
                                className="px-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-gray-300 hover:bg-gray-700 hover:text-white transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {uploading ? <RefreshCw className="animate-spin" size={18} /> : <Upload size={18} />}
                                上传
                            </button>
                        </div>
                        {editingItem.image && (
                            <div className="mt-2 rounded-lg overflow-hidden h-32 border border-gray-700 relative bg-gray-800">
                                {isVideo(editingItem.image) ? (
                                    <video 
                                      src={editingItem.image} 
                                      className="w-full h-full object-contain" 
                                      muted 
                                      loop 
                                      autoPlay 
                                      playsInline 
                                      controls
                                    />
                                ) : (
                                    <img src={editingItem.image} alt="Preview" className="w-full h-full object-contain" />
                                )}
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">跳转链接 (可选)</label>
                        <input
                            type="text"
                            value={editingItem.link || ''}
                            onChange={e => setEditingItem({...editingItem, link: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            placeholder="https://... 或 /posts/..."
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">动画时长（秒）</label>
                            <input
                                type="number"
                                min={3}
                                max={240}
                                step={1}
                                value={editingItem.animationDuration ?? 6}
                                onChange={e => setEditingItem({...editingItem, animationDuration: Number(e.target.value)})}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                                required
                            />
                            <p className="mt-1 text-xs text-gray-500">每条 Banner 独立设置，范围 3–240 秒（最长 4 分钟），默认 6 秒。</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">排序 (越小越前)</label>
                            <input
                                type="number"
                                value={editingItem.order || 0}
                                onChange={e => setEditingItem({...editingItem, order: parseInt(e.target.value)})}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                        <div className="flex items-center">
                            <input
                                type="checkbox"
                                id="playSound"
                                checked={editingItem.playSound ?? false}
                                onChange={e => setEditingItem({...editingItem, playSound: e.target.checked})}
                                className="w-5 h-5 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900"
                            />
                            <label htmlFor="playSound" className="ml-2 text-gray-300 select-none">播放动画声音</label>
                        </div>
                        <div className="flex items-center pt-8">
                            <input
                                type="checkbox"
                                id="isVisible"
                                checked={editingItem.isVisible ?? true}
                                onChange={e => setEditingItem({...editingItem, isVisible: e.target.checked})}
                                className="w-5 h-5 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900"
                            />
                            <label htmlFor="isVisible" className="ml-2 text-gray-300 select-none">显示</label>
                        </div>
                    </div>

                    <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
                        <button
                            type="button"
                            onClick={() => setEditingItem(null)}
                            className="px-6 py-2.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all font-medium"
                        >
                            取消
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 transition-all font-medium"
                        >
                            保存
                        </button>
                    </div>
                </form>
            </div>
        </div>
      )}
    </div>
  );
}
