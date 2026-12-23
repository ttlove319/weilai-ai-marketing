"use client";

import { useEffect, useState } from 'react';
import { Trash2, RefreshCw, Plus, X, Edit2, Link as LinkIcon, Eye, EyeOff, ImageIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';

type FriendLink = {
  id: number;
  name: string;
  description: string | null;
  url: string;
  avatar: string | null;
  order: number;
  isVisible: boolean;
  createdAt?: string;
};

export default function FriendLinksManager() {
  const [items, setItems] = useState<FriendLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<FriendLink> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/friend-links');
      if (res.ok) {
        const data = await res.json();
        setItems(data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSaving(true);
    try {
      const rawId = (editingItem as any).id;
      const idNum = typeof rawId === 'string' ? parseInt(rawId, 10) : Number(rawId);
      const hasId = Number.isInteger(idNum) && idNum > 0;
      const url = hasId ? `/api/admin/friend-links/${String(idNum)}` : '/api/admin/friend-links';
      const method = hasId ? 'PUT' : 'POST';

      const payload: any = {
        name: editingItem.name,
        description: editingItem.description ?? '',
        url: editingItem.url,
        avatar: editingItem.avatar ?? '',
        order: typeof editingItem.order === 'number' ? editingItem.order : parseInt(String(editingItem.order || 0), 10),
        isVisible: editingItem.isVisible !== undefined ? editingItem.isVisible : true,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hasId ? { id: idNum, ...payload } : payload),
      });

      if (res.ok) {
        await load();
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
      alert('保存出错');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    if (!confirm('确定删除该友链？')) return;
    const res = await fetch(`/api/admin/friend-links/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setItems((prev) => prev.filter((p) => p.id !== id));
      router.refresh();
    } else {
      alert('删除失败');
    }
  };

  const toggleVisible = async (item: FriendLink) => {
    const res = await fetch(`/api/admin/friend-links/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isVisible: !item.isVisible }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isVisible: !item.isVisible } : i)));
      router.refresh();
    } else {
      alert('操作失败');
    }
  };

  const openEdit = (item: FriendLink) => {
    setEditingItem(item);
    setIsCreating(false);
  };

  const openCreate = () => {
    setEditingItem({
      name: '',
      description: '',
      url: '',
      avatar: '',
      order: 0,
      isVisible: true,
    });
    setIsCreating(true);
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between gap-3 px-4 md:px-0">
        <div>
          <h1 className="hidden text-2xl font-bold text-white md:block">友情链接管理</h1>
          <p className="text-sm text-gray-400 mt-1">管理公开页 /links 展示的互换友链（仅显示已开启项）</p>
        </div>
        <div className="flex shrink-0 gap-2 md:gap-3">
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm rounded-lg hover:shadow-lg transition-all"
          >
            <Plus size={16} />
            添加友链
          </button>
          <button
            onClick={load}
            className="flex items-center gap-2 px-4 py-1.5 bg-gray-800 text-gray-300 border border-gray-700 rounded-lg hover:bg-gray-700 transition-all text-sm"
          >
            <RefreshCw size={16} />
            刷新
          </button>
        </div>
      </div>

      <div className="grid gap-0 md:gap-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="admin-mobile-list-row bg-gray-900/90 backdrop-blur-sm p-4 md:p-5 rounded-none md:rounded-xl border-x-0 border-t md:border border-gray-800 hover:border-gray-600 transition-all flex flex-col md:flex-row md:items-center justify-between group shadow-sm hover:shadow-md"
          >
            <div className="flex items-center gap-5 overflow-hidden flex-1">
              <div className="shrink-0 w-16 h-16 rounded-lg bg-gray-800 overflow-hidden border border-gray-700 flex items-center justify-center">
                {item.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.avatar} alt={item.name} className="w-full h-full object-contain bg-white/90 p-1" />
                ) : (
                  <ImageIcon size={20} className="text-gray-500" />
                )}
              </div>
              <div className="flex-1 min-w-0 py-1">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-lg font-bold text-white truncate" title={item.name}>
                    {item.name}
                  </h3>
                  {!item.isVisible && (
                    <span className="text-xs text-gray-400 bg-gray-800 border border-gray-700 px-2 py-0.5 rounded">已隐藏</span>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span className="bg-gray-800 px-2 py-0.5 rounded">排序: {item.order}</span>
                  <span className="flex items-center gap-1 truncate max-w-[280px]" title={item.url}>
                    <LinkIcon size={12} />
                    {item.url}
                  </span>
                </div>
                {item.description && <p className="text-gray-400 text-sm line-clamp-1 mt-1">{item.description}</p>}
              </div>
            </div>

            <div className="admin-mobile-list-actions mt-3 flex w-full items-center justify-end gap-2 opacity-100 translate-x-0 transition-all md:mt-0 md:w-auto md:opacity-0 md:translate-x-4 md:group-hover:opacity-100 md:group-hover:translate-x-0">
              <button
                onClick={() => toggleVisible(item)}
                className={`p-2.5 border border-transparent rounded-lg transition-all ${
                  !item.isVisible ? 'text-gray-400 hover:text-white' : 'text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/50'
                }`}
                title={item.isVisible ? '隐藏' : '显示'}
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
            暂无友情链接
          </div>
        )}
      </div>

      {editingItem && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
          <div className="flex h-dvh w-full max-w-lg flex-col overflow-hidden bg-gray-900 pt-[env(safe-area-inset-top)] shadow-2xl md:h-auto md:max-h-[90vh] md:rounded-xl md:border md:border-gray-800 md:pt-0">
            <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-800 shrink-0">
              <h2 className="text-xl font-bold text-white">{isCreating ? '添加友链' : '编辑友链'}</h2>
              <button onClick={() => setEditingItem(null)} className="text-gray-400 hover:text-white">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">站名</label>
                <input
                  type="text"
                  value={editingItem.name || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">简介</label>
                <textarea
                  value={editingItem.description || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none min-h-[88px]"
                  placeholder="一句话介绍该站点"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">链接 URL</label>
                <input
                  type="url"
                  value={editingItem.url || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, url: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  required
                  placeholder="https://"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">头像 / Logo URL</label>
                <input
                  type="url"
                  value={editingItem.avatar || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, avatar: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  placeholder="https://.../favicon.svg"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">排序</label>
                  <input
                    type="number"
                    value={editingItem.order ?? 0}
                    onChange={(e) => setEditingItem({ ...editingItem, order: parseInt(e.target.value || '0', 10) })}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingItem.isVisible !== false}
                      onChange={(e) => setEditingItem({ ...editingItem, isVisible: e.target.checked })}
                      className="rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500"
                    />
                    公开显示
                  </label>
                </div>
              </div>

              <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-500 disabled:opacity-60"
                >
                  {saving ? '保存中...' : '保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
