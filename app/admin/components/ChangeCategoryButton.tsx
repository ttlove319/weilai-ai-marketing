'use client';

import { useState } from 'react';
import { FolderInput, Loader2, X } from 'lucide-react';

export type ArticleCategory = 'hot' | 'updates' | 'thoughts' | 'gallery';
const labels: Record<ArticleCategory, string> = { hot: '行业热点', updates: '站内动态', thoughts: '畅想未来', gallery: '解决方案 / 服务与案例' };

export default function ChangeCategoryButton({ category, id, title, onMoved }: { category: ArticleCategory; id: number; title: string; onMoved: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<ArticleCategory | ''>('');
  const [saving, setSaving] = useState(false);
  const move = async () => {
    if (!target || target === category) return;
    if (!window.confirm(`确定把“${title}”从“${labels[category]}”移动到“${labels[target]}”吗？\n旧地址将永久重定向到新地址。`)) return;
    setSaving(true);
    try {
      const response = await fetch('/api/admin/articles/move-category', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceCategory: category, targetCategory: target, id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '修改分类失败');
      alert(`分类修改成功，新地址：${data.targetPath}`);
      setOpen(false); setTarget(''); await onMoved();
    } catch (error) { alert(error instanceof Error ? error.message : '修改分类失败'); }
    finally { setSaving(false); }
  };
  return <>
    <button type="button" onClick={() => setOpen(true)} className="p-2.5 text-gray-400 hover:text-cyan-300 hover:bg-cyan-500/10 border border-transparent hover:border-cyan-500/40 rounded-lg transition-all" title="修改分类"><FolderInput size={18}/></button>
    {open && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4" onClick={() => !saving && setOpen(false)}>
      <div className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900 p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4"><div><h3 className="text-lg font-bold text-white">修改分类</h3><p className="mt-1 line-clamp-2 text-sm text-gray-400">{title}</p></div><button onClick={() => setOpen(false)} disabled={saving} className="text-gray-400 hover:text-white"><X size={20}/></button></div>
        <label className="mt-5 block text-sm text-gray-300">目标分类<select value={target} onChange={(e) => setTarget(e.target.value as ArticleCategory)} className="mt-2 w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2.5 text-white"><option value="">请选择</option>{(Object.keys(labels) as ArticleCategory[]).map((value) => <option key={value} value={value} disabled={value === category}>{labels[value]}{value === category ? '（当前）' : ''}</option>)}</select></label>
        <p className="mt-3 text-xs leading-5 text-amber-300/80">移动后源记录会保留并隐藏，旧网址301到新网址；目标文章默认不置顶。</p>
        <div className="mt-6 flex justify-end gap-3"><button onClick={() => setOpen(false)} disabled={saving} className="rounded-lg border border-gray-700 px-4 py-2 text-gray-300">取消</button><button onClick={move} disabled={!target || saving} className="flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-white disabled:opacity-50">{saving && <Loader2 size={16} className="animate-spin"/>}确认移动</button></div>
      </div>
    </div>}
  </>;
}
