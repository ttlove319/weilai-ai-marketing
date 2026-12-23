'use client';

import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, ImageIcon, Loader2, Pencil, Pin, PinOff, Plus, RefreshCw, Sparkles, Trash2, Upload, X } from 'lucide-react';
import ChangeCategoryButton from './ChangeCategoryButton';

type Story = {
  id: number; title: string; description: string; content: string; altText: string; highlights: string[];
  image: string; miniProgramImage?: string; order: number; isVisible: boolean; isPinned: boolean;
};

const emptyStory: Omit<Story, 'id'> = {
  title: '', description: '', content: '', altText: '', highlights: [], image: '', miniProgramImage: '', order: 0, isVisible: true, isPinned: true,
};

async function compressImageToWebp(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('请选择图片文件');
  const bitmap = await createImageBitmap(file);
  const maxEdge = 1920;
  const ratio = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) throw new Error('浏览器无法处理该图片');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.84));
  if (!blob) throw new Error('图片转换 WebP 失败');
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'gallery-image';
  return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: Date.now() });
}

export default function GalleryStoriesManager() {
  const [items, setItems] = useState<Story[]>([]);
  const [editing, setEditing] = useState<Partial<Story> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingContent, setGeneratingContent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [miniUploading, setMiniUploading] = useState(false);
  const [imagePendingSave, setImagePendingSave] = useState(false);
  const [miniImagePendingSave, setMiniImagePendingSave] = useState(false);
  const [topic, setTopic] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const miniFileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/gallery-stories', { cache: 'no-store' });
      const data = await response.json();
      if (response.ok) setItems(data);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const hasId = Boolean(editing.id);
      const response = await fetch(hasId ? `/api/admin/gallery-stories/${editing.id}` : '/api/admin/gallery-stories', {
        method: hasId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '保存失败');
      setEditing(null); setTopic(''); setImagePendingSave(false); setMiniImagePendingSave(false); await load();
    } catch (error: any) { alert(error.message || '保存失败'); }
    finally { setSaving(false); }
  };

  const remove = async (item: Story) => {
    if (!confirm(`确定删除“${item.title}”吗？`)) return;
    const response = await fetch(`/api/admin/gallery-stories/${item.id}`, { method: 'DELETE' });
    if (response.ok) setItems((current) => current.filter((value) => value.id !== item.id));
    else alert('删除失败');
  };

  const toggle = async (item: Story) => {
    const response = await fetch(`/api/admin/gallery-stories/${item.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isVisible: !item.isVisible }),
    });
    if (response.ok) setItems((current) => current.map((value) => value.id === item.id ? { ...value, isVisible: !value.isVisible } : value));
  };

  const togglePin = async (item: Story) => {
    const response = await fetch(`/api/admin/gallery-stories/${item.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isPinned: !item.isPinned }),
    });
    if (response.ok) setItems((current) => current.map((value) => value.id === item.id ? { ...value, isPinned: !item.isPinned } : value));
    else alert('更新置顶状态失败');
  };

  const generate = async () => {
    if (!topic.trim()) return alert('请先输入创作主题');
    setGenerating(true);
    try {
      const response = await fetch('/api/admin/gallery-stories/generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '生成失败');
      setEditing((current) => ({ ...current, ...data }));
    } catch (error: any) { alert(error.message || '生成失败'); }
    finally { setGenerating(false); }
  };

  const generateContent = async () => {
    if (!editing?.title?.trim() || !editing?.description?.trim()) return alert('请先填写标题和摘要');
    setGeneratingContent(true);
    try {
      const response = await fetch('/api/admin/gallery-stories/generate-content', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editing.title, description: editing.description, highlights: editing.highlights || [] }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '详细内容生成失败');
      setEditing((current) => ({ ...current, content: data.content }));
    } catch (error: any) { alert(error.message || '详细内容生成失败'); }
    finally { setGeneratingContent(false); }
  };

  const upload = async (file: File, target: 'image' | 'miniProgramImage' = 'image') => {
    target === 'image' ? setUploading(true) : setMiniUploading(true);
    try {
      const optimizedFile = await compressImageToWebp(file);
      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': optimizedFile.type, 'X-Filename': encodeURIComponent(optimizedFile.name) },
        body: optimizedFile,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '上传失败');
      setEditing((current) => ({ ...current, [target]: data.url }));
      target === 'image' ? setImagePendingSave(true) : setMiniImagePendingSave(true);
    } catch (error: any) { alert(error.message || '上传失败'); }
    finally {
      target === 'image' ? setUploading(false) : setMiniUploading(false);
      if (target === 'image' && fileRef.current) fileRef.current.value = '';
      if (target === 'miniProgramImage' && miniFileRef.current) miniFileRef.current.value = '';
    }
  };

  return <div className="space-y-4 pb-20 md:space-y-6">
    <div className="flex flex-col items-stretch gap-3 px-3 md:flex-row md:items-center md:justify-between md:px-0">
      <div className="hidden md:block"><h1 className="text-2xl font-bold text-white">图文动态管理</h1><p className="text-sm text-gray-400 mt-1">新发布内容默认置顶；仅置顶内容进入首页“服务与案例”轮播，普通内容发布到首页文章列表。</p></div>
      <div className="flex gap-3 overflow-x-auto">
        <button onClick={() => { setEditing({ ...emptyStory, order: items.length + 1 }); setTopic(''); setImagePendingSave(false); setMiniImagePendingSave(false); }} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white"><Plus size={16}/>添加内容</button>
        <button onClick={load} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-300"><RefreshCw size={16}/>刷新</button>
      </div>
    </div>

    <div className="grid gap-0 md:gap-4">
      {items.map((item) => <div key={item.id} className="admin-mobile-list-row flex flex-col md:flex-row md:items-center gap-3 md:gap-5 border-y md:rounded-xl md:border border-gray-800 bg-gray-900/90 p-4">
        <div className="flex w-full md:w-44 aspect-video shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-800 border border-gray-700">{item.image ? <img src={item.image} alt={item.altText} className="w-full h-full object-cover"/> : <ImageIcon className="text-gray-600"/>}</div>
        <div className="admin-mobile-list-content min-w-0 flex-1"><div className="flex flex-wrap gap-2 items-center"><h3 className="min-w-0 text-lg font-semibold text-white">{item.title}</h3>{item.isPinned ? <span className="text-xs px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">已置顶 · 轮播</span> : <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">文章列表</span>}{!item.isVisible && <span className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400">已隐藏</span>}</div><p className="mt-2 text-sm text-gray-400 line-clamp-2">{item.description}</p><div className="mt-3 flex flex-wrap gap-2 text-xs text-purple-300">{item.highlights.map((value) => <span key={value} className="rounded bg-purple-500/10 px-2 py-1">{value}</span>)}<span className="text-gray-500">排序 {item.order}</span></div></div>
        <div className="admin-mobile-list-actions flex w-full justify-end gap-1 md:w-auto">
          <ChangeCategoryButton category="gallery" id={item.id} title={item.title} onMoved={load}/>
          <button onClick={() => toggle(item)} className="p-2 text-blue-400 hover:bg-blue-500/10 rounded-lg" title={item.isVisible ? '隐藏' : '显示'}>{item.isVisible ? <Eye size={18}/> : <EyeOff size={18}/>}</button>
          <button onClick={() => togglePin(item)} className="p-2 text-amber-300 hover:bg-amber-500/10 rounded-lg" title={item.isPinned ? '取消置顶，移至文章列表' : '置顶到服务与案例轮播'}>{item.isPinned ? <PinOff size={18}/> : <Pin size={18}/>}</button>
          <button onClick={() => { setEditing(item); setTopic(''); setImagePendingSave(false); setMiniImagePendingSave(false); }} className="p-2 text-purple-400 hover:bg-purple-500/10 rounded-lg" title="编辑"><Pencil size={18}/></button>
          <button onClick={() => remove(item)} className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg" title="删除"><Trash2 size={18}/></button>
        </div>
      </div>)}
      {!loading && items.length === 0 && <div className="p-12 text-center rounded-xl border border-dashed border-gray-700 text-gray-500">暂无图文动态</div>}
      {loading && <div className="p-12 flex justify-center text-gray-400"><Loader2 className="animate-spin"/></div>}
    </div>

    {editing && <div className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-black/85 p-0 md:p-6 md:pt-16">
      <form onSubmit={save} className="flex min-h-dvh w-full max-w-3xl flex-col bg-gray-900 shadow-2xl md:min-h-0 md:rounded-2xl md:border md:border-gray-700">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-800 bg-gray-900 p-4 md:p-5"><h2 className="text-xl font-bold text-white">{editing.id ? '编辑图文动态' : '添加图文动态'}</h2><button type="button" onClick={() => { setEditing(null); setImagePendingSave(false); setMiniImagePendingSave(false); }} className="text-gray-400 hover:text-white"><X/></button></div>
        <div className="flex-1 p-4 md:p-6 space-y-5">
          <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4"><label className="text-sm text-purple-200">AI 创作主题</label><div className="mt-2 flex gap-2"><input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="例如：企业私有知识库如何提升客服效率" className="flex-1 rounded-lg border border-gray-700 bg-gray-950 px-4 py-2.5 text-white outline-none focus:border-purple-500"/><button type="button" onClick={generate} disabled={generating} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 px-4 text-white disabled:opacity-50">{generating ? <Loader2 size={16} className="animate-spin"/> : <Sparkles size={16}/>}自动生成</button></div><p className="mt-2 text-xs text-gray-500">生成规则：价值型短标题；180–260 字专业说明；准确图片替代文本；4–6 个正文原文关键词；禁止虚假数据和绝对化承诺。</p></div>
          <Field label="标题"><input required value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="input"/></Field>
          <Field label="摘要（首页展示和详情页摘要）"><textarea required rows={6} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input resize-y"/></Field>
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3"><label htmlFor="gallery-content" className="text-sm font-medium text-gray-400">文章详细内容</label><button type="button" onClick={generateContent} disabled={generatingContent || !editing.title?.trim() || !editing.description?.trim()} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50">{generatingContent ? <Loader2 size={16} className="animate-spin"/> : <Sparkles size={16}/>}AI 生成详细内容</button></div>
            <textarea id="gallery-content" rows={9} value={editing.content || ''} onChange={(e) => setEditing({ ...editing, content: e.target.value })} placeholder="可手动编写，或填写标题与摘要后点击 AI 生成；适合朋友圈或小红书风格的短文。" className="input resize-y"/>
            <p className="mt-2 text-xs text-gray-500">{Array.from(editing.content || '').length} 字 · 生成结果可编辑，点击下方“保存”后才会在详情页展示。</p>
          </div>
          <Field label="图片替代文本"><input value={editing.altText || ''} onChange={(e) => setEditing({ ...editing, altText: e.target.value })} className="input"/></Field>
          <Field label="重点关键词（用逗号分隔）"><input value={(editing.highlights || []).join('，')} onChange={(e) => setEditing({ ...editing, highlights: e.target.value.split(/[，,]/).map((v) => v.trim()).filter(Boolean) })} className="input"/></Field>
          <Field label="图片"><div className="flex gap-2"><input required value={editing.image || ''} onChange={(e) => setEditing({ ...editing, image: e.target.value })} className="input flex-1"/><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}/><button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="flex items-center gap-2 rounded-lg bg-gray-800 px-4 text-gray-300 disabled:opacity-50">{uploading ? <Loader2 size={16} className="animate-spin"/> : <Upload size={16}/>}上传</button></div><span className="mt-2 block text-xs text-gray-500">上传时自动按比例压缩至最长边不超过 1920px，并转换为 WebP（质量 84%）。</span>{imagePendingSave && <span className="mt-2 block rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-300">图片已上传，仍需点击下方“保存”才会新增或更新这条图文动态。</span>}</Field>
          <Field label="小程序端专用图片（可选）"><div className="flex gap-2"><input value={editing.miniProgramImage || ''} onChange={(e) => setEditing({ ...editing, miniProgramImage: e.target.value })} placeholder="未设置时自动使用上方 PC 端图片" className="input flex-1"/><input ref={miniFileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], 'miniProgramImage')}/><button type="button" onClick={() => miniFileRef.current?.click()} disabled={miniUploading} className="flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 text-cyan-200 disabled:opacity-50">{miniUploading ? <Loader2 size={16} className="animate-spin"/> : <Upload size={16}/>}上传小程序图片</button></div><span className="mt-2 block text-xs text-gray-500">仅用于小程序首页和文章详情页；不上传时沿用 PC 端图片。建议根据小程序卡片准备 3:4、4:3、9:16 或 16:9 图片。</span>{editing.miniProgramImage && <div className="mt-3 h-36 overflow-hidden rounded-lg border border-cyan-500/20 bg-gray-950"><img src={editing.miniProgramImage} alt="小程序端专用图片预览" className="h-full w-full object-contain"/></div>}{miniImagePendingSave && <span className="mt-2 block rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-200">小程序图片已上传，请点击下方“保存”完成关联。</span>}</Field>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3"><Field label="排序"><input type="number" value={editing.order || 0} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })} className="input"/></Field><label className="flex items-end gap-2 pb-3 text-gray-300"><input type="checkbox" checked={editing.isVisible ?? true} onChange={(e) => setEditing({ ...editing, isVisible: e.target.checked })}/>发布到首页</label><label className="flex items-end gap-2 pb-3 text-gray-300"><input type="checkbox" checked={editing.isPinned ?? true} onChange={(e) => setEditing({ ...editing, isPinned: e.target.checked })}/>置顶到“服务与案例”轮播</label></div>
        </div>
        <div className="sticky bottom-0 flex justify-end gap-3 border-t border-gray-800 bg-gray-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-5"><button type="button" onClick={() => { setEditing(null); setImagePendingSave(false); setMiniImagePendingSave(false); }} className="rounded-lg border border-gray-700 px-5 py-2.5 text-gray-300">取消</button><button disabled={saving} className="flex items-center gap-2 rounded-lg bg-purple-600 px-6 py-2.5 text-white disabled:opacity-50">{saving && <Loader2 size={16} className="animate-spin"/>}保存</button></div>
      </form>
    </div>}
    <style jsx>{`.input{width:100%;border:1px solid rgb(55 65 81);border-radius:.5rem;background:rgb(3 7 18);padding:.625rem 1rem;color:white;outline:none}.input:focus{border-color:rgb(168 85 247)}`}</style>
  </div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 block text-sm font-medium text-gray-400">{label}</span>{children}</label>;
}
