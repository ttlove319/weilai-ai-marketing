"use client";

import { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2, Shield, X, Save } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Permission {
  id: number;
  name: string;
  code: string;
  description: string | null;
  createdAt: string;
}

export default function PermissionsPage() {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPermission, setEditingPermission] = useState<Permission | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
  });

  useEffect(() => {
    fetchPermissions();
  }, []);

  const fetchPermissions = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/members/permissions');
      if (!res.ok) throw new Error('Failed to fetch permissions');
      const data = await res.json();
      setPermissions(data);
    } catch (error) {
      toast.error('获取权限列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = '/api/admin/members/permissions';
      const method = editingPermission ? 'PUT' : 'POST';
      const body = editingPermission ? { ...formData, id: editingPermission.id } : formData;

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '操作失败');
      }

      toast.success(editingPermission ? '更新成功' : '创建成功');
      setIsModalOpen(false);
      setEditingPermission(null);
      setFormData({ name: '', code: '', description: '' });
      fetchPermissions();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除该权限吗？此操作不可恢复。')) return;
    try {
      const res = await fetch(`/api/admin/members/permissions?id=${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('删除失败');
      toast.success('删除成功');
      fetchPermissions();
    } catch (error) {
      toast.error('删除失败');
    }
  };

  const openModal = (permission: Permission | null = null) => {
    if (permission) {
      setEditingPermission(permission);
      setFormData({
        name: permission.name,
        code: permission.code,
        description: permission.description || '',
      });
    } else {
      setEditingPermission(null);
      setFormData({ name: '', code: '', description: '' });
    }
    setIsModalOpen(true);
  };

  const filteredPermissions = permissions.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5 md:space-y-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="hidden text-2xl font-bold text-white md:flex items-center gap-2">
            <Shield className="text-purple-500" />
            权限定义
          </h1>
          <p className="text-gray-400 text-sm mt-1">定义系统中可用的功能权限编码</p>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl transition-all shadow-lg shadow-purple-900/20"
        >
          <Plus size={18} />
          添加权限
        </button>
      </div>

      <div className="bg-gray-900/90 backdrop-blur-xl border-x-0 md:border border-gray-800 rounded-none md:rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-gray-800 flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
            <input
              type="text"
              placeholder="搜索权限名称或编码..."
              className="w-full pl-10 pr-4 py-2 bg-gray-950/90 border border-gray-700 rounded-xl text-gray-200 focus:outline-none focus:border-purple-500 transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="md:overflow-x-auto">
          <table className="block w-full md:table">
            <thead className="hidden md:table-header-group">
              <tr className="text-left border-b border-gray-800 bg-gray-950/90">
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">权限名称</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">权限编码</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">描述</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">创建时间</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">操作</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-gray-800 md:table-row-group">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-gray-500">加载中...</td>
                </tr>
              ) : filteredPermissions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-gray-500">暂无数据</td>
                </tr>
              ) : (
                filteredPermissions.map((permission) => (
                  <tr key={permission.id} className="block p-4 hover:bg-gray-800/90 transition-colors group md:table-row md:p-0">
                    <td className="block p-0 whitespace-nowrap md:table-cell md:px-6 md:py-4">
                      <div className="text-sm font-medium text-gray-200">{permission.name}</div>
                    </td>
                    <td className="inline-block px-0 py-3 whitespace-nowrap md:table-cell md:px-6 md:py-4">
                      <code className="text-xs px-2 py-1 bg-gray-950 border border-gray-700 rounded text-purple-400">
                        {permission.code}
                      </code>
                    </td>
                    <td className="block p-0 md:table-cell md:px-6 md:py-4">
                      <div className="text-sm text-gray-400 line-clamp-1">{permission.description || '-'}</div>
                    </td>
                    <td className="hidden px-6 py-4 whitespace-nowrap md:table-cell">
                      <div className="text-sm text-gray-500">
                        {new Date(permission.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="block px-0 pt-3 text-right text-sm font-medium md:table-cell md:px-6 md:py-4 whitespace-nowrap">
                      <div className="admin-mobile-always-visible flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openModal(permission)}
                          className="p-2 text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 rounded-lg transition-all"
                          title="编辑"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(permission.id)}
                          className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                          title="删除"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center p-0 md:items-center md:p-4 bg-black/90 backdrop-blur-sm">
          <div className="flex h-dvh w-full max-w-md flex-col overflow-hidden bg-gray-900 pt-[env(safe-area-inset-top)] shadow-2xl animate-in fade-in zoom-in duration-200 md:h-auto md:rounded-2xl md:border md:border-gray-800 md:pt-0">
            <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                {editingPermission ? <Edit2 size={20} className="text-purple-500" /> : <Plus size={20} className="text-purple-500" />}
                {editingPermission ? '编辑权限' : '添加权限'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-400">权限名称</label>
                <input
                  type="text"
                  required
                  placeholder="如：查看用户"
                  className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-gray-200 focus:outline-none focus:border-purple-500 transition-all"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-400">权限编码</label>
                <input
                  type="text"
                  required
                  placeholder="如：admin.user.view"
                  className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-gray-200 focus:outline-none focus:border-purple-500 transition-all font-mono"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-400">描述</label>
                <textarea
                  rows={3}
                  placeholder="权限的具体用途描述..."
                  className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-gray-200 focus:outline-none focus:border-purple-500 transition-all resize-none"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-xl transition-all"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl transition-all shadow-lg shadow-purple-900/20 flex items-center justify-center gap-2"
                >
                  <Save size={18} />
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
