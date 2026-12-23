"use client";

import { useEffect, useState, useMemo } from 'react';
import { Save, Plus, Trash2, Edit, ArrowLeft, Link as LinkIcon, Upload, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface NavigationItem {
  id: number;
  label: string;
  href: string;
  order: number;
  position: string;
  banner?: string | null;
  parentId?: number | null;
}

export default function NavigationManager({ initialData }: { initialData: NavigationItem[] }) {
  const [items, setItems] = useState<NavigationItem[]>(initialData);
  const [isEditing, setIsEditing] = useState(false);
  const [currentItem, setCurrentItem] = useState<Partial<NavigationItem>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!isEditing) return;
    document.documentElement.dataset.adminEditorActive = 'true';
    window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: true } }));
    return () => {
      delete document.documentElement.dataset.adminEditorActive;
      window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: false } }));
    };
  }, [isEditing]);

  const sortedItems = useMemo(() => {
    const topLevel = items.filter(i => !i.parentId).sort((a, b) => a.order - b.order);
    const result: NavigationItem[] = [];
    
    topLevel.forEach(parent => {
        result.push(parent);
        const children = items.filter(i => i.parentId === parent.id).sort((a, b) => a.order - b.order);
        result.push(...children);
    });
    
    // Add any items that weren't included (orphans)
    const includedIds = new Set(result.map(i => i.id));
    const orphans = items.filter(i => !includedIds.has(i.id));
    result.push(...orphans);
    
    return result;
  }, [items]);

  const startNew = () => {
    setCurrentItem({ label: '', href: '', order: items.length + 1, position: 'main' });
    setIsEditing(true);
  };

  const startEdit = (item: NavigationItem) => {
    setCurrentItem(item);
    setIsEditing(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    const file = e.target.files[0];
    
    // Reset file input so the same file can be selected again if needed
    e.target.value = '';
    
    setUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      
      const text = await res.text();
      let resData: { error?: string; message?: string; url?: string };
      try {
        resData = JSON.parse(text);
      } catch (err) {
        console.error('Failed to parse response:', text);
        throw new Error('服务器返回了无效的数据格式');
      }

      if (!res.ok) {
        throw new Error(resData.error || resData.message || '上传失败');
      }

      if (resData.url) {
        setCurrentItem(prev => ({ ...prev, banner: resData.url }));
        // alert('上传成功'); // Optional: notify user
      } else {
        throw new Error('服务器未返回图片地址');
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      alert(`上传出错: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!currentItem.label || !currentItem.href) {
      alert('请填写完整信息');
      return;
    }

    setSaving(true);
    try {
      const url = currentItem.id 
        ? `/api/navigation/${currentItem.id}` 
        : '/api/navigation';
      
      const method = currentItem.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currentItem),
      });

      if (res.ok) {
        router.refresh();
        // Manually update local state to avoid waiting for refresh
        const savedItem = await res.json();
        if (currentItem.id) {
          setItems(items.map(i => i.id === savedItem.id ? savedItem : i).sort((a, b) => a.order - b.order));
        } else {
          setItems([...items, savedItem].sort((a, b) => a.order - b.order));
        }
        setIsEditing(false);
      } else {
        alert('保存失败');
      }
    } catch (error) {
      console.error(error);
      alert('保存出错');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个导航项吗？')) return;
    
    try {
      const res = await fetch(`/api/navigation/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setItems(items.filter(i => i.id !== id));
        router.refresh();
      } else {
        alert('删除失败');
      }
    } catch (error) {
      alert('删除出错');
    }
  };

  if (isEditing) {
    return (
      <div className="space-y-4 md:space-y-6 pb-20 animate-fade-in">
        <div className="relative z-30 flex items-center justify-between border-x-0 border-gray-800 bg-gray-900/95 p-3 shadow-xl backdrop-blur-md md:sticky md:top-4 md:rounded-xl md:border md:p-4">
          <button 
            onClick={() => setIsEditing(false)}
            className="flex items-center text-gray-400 hover:text-white transition-colors group"
          >
            <div className="p-2 rounded-lg group-hover:bg-gray-800 mr-2 transition-colors">
                <ArrowLeft size={20} />
            </div>
            返回列表
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 md:px-6 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 disabled:opacity-50 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Save size={18} />
            {saving ? '保存中...' : '保存'}
          </button>
        </div>

        <div className="bg-gray-900/90 backdrop-blur-sm p-4 md:p-8 rounded-none md:rounded-xl border-x-0 md:border border-gray-800 space-y-8 shadow-sm max-w-2xl mx-auto">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">显示名称</label>
              <input
                type="text"
                value={currentItem.label || ''}
                onChange={(e) => setCurrentItem({ ...currentItem, label: e.target.value })}
                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                placeholder="例如: 首页"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">链接地址</label>
              <input
                type="text"
                value={currentItem.href || ''}
                onChange={(e) => setCurrentItem({ ...currentItem, href: e.target.value })}
                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                placeholder="例如: / 或 #about"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Banner 图片 (用于栏目页顶部背景)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={currentItem.banner || ''}
                  onChange={(e) => setCurrentItem({ ...currentItem, banner: e.target.value })}
                  className="flex-1 bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                  placeholder="https://... 或上传图片"
                />
                <label className={`flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-xl cursor-pointer hover:bg-gray-700 transition-colors ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                  <Upload size={18} />
                  {uploading ? '...' : '上传'}
                  <input 
                    type="file" 
                    className="hidden" 
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                  />
                </label>
              </div>
              {currentItem.banner && (
                <div className="mt-2 relative group w-fit">
                  <img src={currentItem.banner} alt="Banner" className="h-20 object-cover rounded-lg border border-gray-800" />
                  <button 
                    onClick={() => setCurrentItem({...currentItem, banner: ''})}
                    className="admin-mobile-always-visible absolute top-1 right-1 p-2 bg-black/90 hover:bg-red-500/90 text-white rounded-full opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all"
                    title="移除图片"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">父级菜单 (可选)</label>
              <select
                value={currentItem.parentId || ''}
                onChange={(e) => setCurrentItem({ ...currentItem, parentId: e.target.value ? parseInt(e.target.value) : null })}
                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
              >
                <option value="">无 (顶级菜单)</option>
                {items.filter(i => !i.parentId && i.id !== currentItem.id).map(parent => (
                  <option key={parent.id} value={parent.id}>
                    {parent.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">显示位置</label>
              <select
                value={currentItem.position || 'main'}
                onChange={(e) => setCurrentItem({ ...currentItem, position: e.target.value })}
                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
              >
                <option value="main">主菜单 (顶部展开)</option>
                <option value="collapsed">折叠菜单 (下拉显示)</option>
                <option value="footer">页脚链接</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">排序 (越小越靠前)</label>
              <input
                type="number"
                value={currentItem.order || 0}
                onChange={(e) => setCurrentItem({ ...currentItem, order: parseInt(e.target.value) })}
                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between gap-3 px-4 md:px-0">
        <div>
          <h1 className="hidden text-2xl font-bold text-white md:block">导航管理</h1>
          <p className="text-sm text-gray-400 mt-1">管理网站顶部导航菜单</p>
        </div>
        <button
          onClick={startNew}
          className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 text-white text-sm rounded-lg hover:shadow-lg hover:shadow-cyan-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
        >
          <Plus size={16} />
          添加导航
        </button>
      </div>

      <div className="grid gap-2">
        {sortedItems.map((item) => (
          <div 
            key={item.id} 
            onClick={() => { if (window.matchMedia('(max-width: 767px)').matches) startEdit(item); }}
            onDoubleClick={() => startEdit(item)}
            className={`admin-mobile-list-row cursor-pointer bg-gray-900/90 backdrop-blur-sm rounded-lg border border-gray-800 hover:border-gray-600 hover:bg-gray-800/90 transition-all flex items-center justify-between group shadow-sm hover:shadow-md ${item.parentId ? 'py-2 px-3 ml-8 border-l-2 border-l-purple-500/30' : 'py-3 px-4'}`}
          >
            <div className={`flex items-center overflow-hidden flex-1 ${item.parentId ? 'gap-3' : 'gap-4'}`}>
               <div className={`flex items-center justify-center rounded-md bg-gray-800 text-gray-400 font-bold ${item.parentId ? 'w-6 h-6 text-xs' : 'w-8 h-8 text-sm'}`}>
                 {item.order}
               </div>
               <div className="flex-1 min-w-0">
                 <div className="flex items-center gap-2">
                   {item.parentId && (
                     <div className="flex items-center text-gray-500 text-[10px] bg-gray-800 px-1.5 py-0.5 rounded mr-1">
                       ↳ {items.find(p => p.id === item.parentId)?.label}
                     </div>
                   )}
                   <h3 className={`${item.parentId ? 'text-sm' : 'text-base'} font-bold text-white truncate`}>{item.label}</h3>
                   <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${item.position === 'footer' ? 'bg-blue-500/20 text-blue-300' : item.position === 'collapsed' ? 'bg-yellow-500/20 text-yellow-300' : 'bg-green-500/20 text-green-300'}`}>
                     {item.position === 'footer' ? '页脚' : item.position === 'collapsed' ? '折叠' : '主菜单'}
                   </span>
                 </div>
                 <div className="flex items-center text-gray-400 text-xs truncate mt-0.5">
                    <LinkIcon size={12} className="mr-1.5" />
                    {item.href}
                 </div>
               </div>
            </div>

            <div className="admin-mobile-list-actions flex items-center gap-1 opacity-100 translate-x-0 transition-all md:opacity-0 md:translate-x-4 md:group-hover:opacity-100 md:group-hover:translate-x-0">
              <button
                onClick={(event) => { event.stopPropagation(); startEdit(item); }}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-purple-600/20 hover:border-purple-500/50 border border-transparent rounded-md transition-all"
                title="编辑"
              >
                <Edit size={14} />
              </button>
              <button
                onClick={(event) => { event.stopPropagation(); void handleDelete(item.id); }}
                className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/50 border border-transparent rounded-md transition-all"
                title="删除"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}

        {items.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-gray-500 bg-gray-900/90 rounded-xl border border-gray-800 border-dashed">
                <p className="text-base font-medium text-gray-400">暂无导航项</p>
                <p className="text-xs mt-1">点击右上角添加</p>
            </div>
        )}
      </div>
    </div>
  );
}
