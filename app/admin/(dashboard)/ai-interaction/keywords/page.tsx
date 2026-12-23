'use client';

import { useState, useEffect } from 'react';
import { Plus, Search, Trash2, Edit2, Check, X, Tag, Zap, Link as LinkIcon } from 'lucide-react';

interface KeywordAction {
  id: number;
  keyword: string;
  actionType: string;
  actionValue: string;
  description: string;
  isActive: boolean;
}

export default function KeywordsPage() {
  const [keywords, setKeywords] = useState<KeywordAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KeywordAction | null>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    keyword: '',
    actionType: 'navigate',
    actionValue: '',
    description: '',
    isActive: true
  });

  useEffect(() => {
    fetchKeywords();
  }, []);

  const fetchKeywords = async () => {
    try {
      const res = await fetch('/api/admin/ai-interaction/keywords');
      const data = await res.json();
      if (Array.isArray(data)) {
        setKeywords(data);
      } else {
        console.error('Invalid response format:', data);
        setKeywords([]);
      }
    } catch (error) {
      console.error('Failed to fetch keywords', error);
      setKeywords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingItem 
        ? `/api/admin/ai-interaction/keywords/${editingItem.id}`
        : '/api/admin/ai-interaction/keywords';
        
      const method = editingItem ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        setIsModalOpen(false);
        setEditingItem(null);
        setFormData({
          keyword: '',
          actionType: 'navigate',
          actionValue: '',
          description: '',
          isActive: true
        });
        fetchKeywords();
      }
    } catch (error) {
      console.error('Failed to save', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个关键词规则吗？')) return;
    try {
      await fetch(`/api/admin/ai-interaction/keywords/${id}`, { method: 'DELETE' });
      fetchKeywords();
    } catch (error) {
      console.error('Failed to delete', error);
    }
  };

  const openEdit = (item: KeywordAction) => {
    setEditingItem(item);
    setFormData({
      keyword: item.keyword,
      actionType: item.actionType,
      actionValue: item.actionValue,
      description: item.description || '',
      isActive: item.isActive
    });
    setIsModalOpen(true);
  };

  return (
    <div className="px-4 py-4 md:p-8 space-y-5 md:space-y-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="hidden text-3xl font-bold text-white mb-2 md:block">关键词唤醒配置</h1>
          <p className="text-gray-400">配置特定的语音指令触发系统操作</p>
        </div>
        <button
          onClick={() => {
            setEditingItem(null);
            setFormData({
              keyword: '',
              actionType: 'navigate',
              actionValue: '',
              description: '',
              isActive: true
            });
            setIsModalOpen(true);
          }}
          className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-medium transition-colors"
        >
          <Plus size={20} />
          <span>添加规则</span>
        </button>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-0 md:gap-6 -mx-4 md:mx-0">
        {keywords.map(item => (
          <div key={item.id} className="bg-gray-900/90 border-x-0 border-t md:border border-gray-800 rounded-none md:rounded-xl p-4 md:p-6 hover:border-purple-500/30 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-2">
                <Tag size={16} className="text-purple-400" />
                <span className="text-lg font-bold text-white">{item.keyword}</span>
              </div>
              <div className="admin-mobile-always-visible flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <button onClick={() => openEdit(item)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg">
                  <Edit2 size={16} />
                </button>
                <button onClick={() => handleDelete(item.id)} className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <Zap size={14} />
                <span>类型: {item.actionType === 'navigate' ? '页面跳转' : item.actionType === 'open_modal' ? '打开弹窗' : '执行脚本'}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-400 break-all">
                <LinkIcon size={14} />
                <span className="font-mono bg-gray-950 px-2 py-1 rounded text-gray-300">{item.actionValue}</span>
              </div>
              {item.description && (
                <p className="text-sm text-gray-500 mt-2">{item.description}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
          <div className="flex h-dvh w-full max-w-lg flex-col overflow-hidden bg-gray-900 p-4 pt-[calc(1rem+env(safe-area-inset-top))] shadow-2xl md:h-auto md:rounded-2xl md:border md:border-gray-800 md:p-6">
            <h3 className="text-xl font-bold text-white mb-6">
              {editingItem ? '编辑规则' : '添加新规则'}
            </h3>
            
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">触发关键词</label>
                <input
                  type="text"
                  required
                  value={formData.keyword}
                  onChange={e => setFormData({...formData, keyword: e.target.value})}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-purple-500"
                  placeholder="例如：打开主页"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">操作类型</label>
                <select
                  value={formData.actionType}
                  onChange={e => setFormData({...formData, actionType: e.target.value})}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="navigate">页面跳转 (Navigate)</option>
                  <option value="open_modal">打开弹窗 (Open Modal)</option>
                  <option value="function_call">功能调用 (Function Call)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">操作值 (URL / ID)</label>
                <input
                  type="text"
                  required
                  value={formData.actionValue}
                  onChange={e => setFormData({...formData, actionValue: e.target.value})}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-purple-500"
                  placeholder="/admin, contact_modal, etc."
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">描述 (可选)</label>
                <textarea
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-purple-500 h-24 resize-none"
                />
              </div>

              <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0 mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-medium transition-colors"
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
