"use client";

import { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2, Shield, X, Check, AlertCircle, Info } from 'lucide-react';

interface Permission {
  id: number;
  name: string;
  code: string;
  description: string | null;
}

interface AdminRole {
  id: number;
  name: string;
  description: string | null;
  permissions: Permission[];
  _count: {
    users: number;
  };
  createdAt: string;
}

export default function RolesPage() {
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<AdminRole | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    permissionIds: [] as number[]
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRoles();
    fetchPermissions();
  }, []);

  const fetchRoles = async () => {
    try {
      const res = await fetch('/api/admin/members/roles');
      const data = await res.json();
      // Map API response to match AdminRole interface
      const mappedData = data.map((role: any) => ({
        ...role,
        permissions: role.adminpermission || [],
        _count: {
          ...role._count,
          users: role._count?.adminuser || 0
        }
      }));
      setRoles(mappedData);
    } catch (err) {
      console.error('Fetch roles error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPermissions = async () => {
    try {
      const res = await fetch('/api/admin/members/permissions');
      const data = await res.json();
      setPermissions(data);
    } catch (err) {
      console.error('Fetch permissions error:', err);
    }
  };

  const handleOpenModal = (role: AdminRole | null = null) => {
    if (role) {
      setEditingRole(role);
      setFormData({
        name: role.name,
        description: role.description || '',
        permissionIds: (role.permissions || []).map(p => p.id)
      });
    } else {
      setEditingRole(null);
      setFormData({
        name: '',
        description: '',
        permissionIds: []
      });
    }
    setError(null);
    setIsModalOpen(true);
  };

  const togglePermission = (id: number) => {
    setFormData(prev => ({
      ...prev,
      permissionIds: prev.permissionIds.includes(id)
        ? prev.permissionIds.filter(pid => pid !== id)
        : [...prev.permissionIds, id]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const url = editingRole 
      ? `/api/admin/members/roles/${editingRole.id}` 
      : '/api/admin/members/roles';
    
    const method = editingRole ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (res.ok) {
        setIsModalOpen(false);
        fetchRoles();
      } else {
        setError(data.error || '操作失败');
      }
    } catch (err) {
      setError('网络错误，请稍后再试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除该角色吗？')) return;

    try {
      const res = await fetch(`/api/admin/members/roles/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        fetchRoles();
      } else {
        const data = await res.json();
        alert(data.error || '删除失败');
      }
    } catch (err) {
      alert('网络错误');
    }
  };

  return (
    <div className="space-y-5 md:space-y-6 animate-fade-in pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="hidden text-2xl font-bold text-white md:block">权限管理</h1>
          <p className="text-gray-400 text-sm mt-1">定义管理角色并分配相应的操作权限</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-all shadow-lg shadow-purple-500/20"
        >
          <Plus size={18} />
          添加角色
        </button>
      </div>

      {/* Roles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-0 md:gap-6">
        {loading ? (
          <div className="col-span-full py-10 text-center text-gray-500">加载中...</div>
        ) : roles.length === 0 ? (
          <div className="col-span-full py-10 text-center text-gray-500">暂无数据</div>
        ) : (
          roles.map((role) => (
            <div key={role.id} className="bg-gray-900/90 backdrop-blur-sm p-4 md:p-6 rounded-none md:rounded-2xl border-x-0 border-t md:border border-gray-800 hover:border-purple-500/50 transition-all group flex flex-col h-full shadow-sm">
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl border border-purple-500/20">
                  <Shield size={24} />
                </div>
                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => handleOpenModal(role)}
                    className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-all"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button 
                    onClick={() => handleDelete(role.id)}
                    className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              
              <h3 className="text-lg font-bold text-white mb-2">{role.name}</h3>
              <p className="text-sm text-gray-400 mb-6 flex-grow">{role.description || '暂无描述'}</p>
              
              <div className="space-y-4 pt-4 border-t border-gray-800">
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>拥有权限: {role.permissions?.length || 0} 项</span>
                  <span>关联用户: {role._count.users} 位</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(role.permissions || []).slice(0, 5).map(p => (
                    <span key={p.id} className="px-2 py-0.5 bg-gray-800 text-gray-400 rounded text-[10px] border border-gray-700">
                      {p.name}
                    </span>
                  ))}
                  {(role.permissions?.length || 0) > 5 && (
                    <span className="px-2 py-0.5 bg-gray-800 text-gray-500 rounded text-[10px]">
                      +{(role.permissions?.length || 0) - 5}...
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
          <div className="bg-gray-900 w-full max-w-2xl overflow-hidden shadow-2xl animate-scale-in flex h-dvh flex-col pt-[env(safe-area-inset-top)] md:h-auto md:max-h-[90vh] md:rounded-2xl md:border md:border-gray-800 md:pt-0">
            <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-800 shrink-0">
              <h3 className="text-lg font-bold text-white">
                {editingRole ? '编辑角色' : '添加角色'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col flex-grow overflow-hidden">
              <div className="p-4 md:p-6 space-y-6 overflow-y-auto">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg flex items-center gap-2 text-sm">
                    <AlertCircle size={16} />
                    {error}
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1.5">角色名称</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                        placeholder="如：内容管理员"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1.5">描述</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white h-32 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none resize-none"
                        placeholder="简要描述角色的职责范围"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="block text-sm font-medium text-gray-400">权限分配</label>
                    <div className="bg-gray-950/90 border border-gray-800 rounded-xl p-3 md:p-4 h-[42dvh] md:h-[250px] overflow-y-auto space-y-2 custom-scrollbar">
                      {permissions.map(p => (
                        <label 
                          key={p.id} 
                          className={`flex items-start gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                            formData.permissionIds.includes(p.id) 
                              ? 'bg-purple-500/10 border border-purple-500/20' 
                              : 'hover:bg-gray-800 border border-transparent'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-1 accent-purple-500"
                            checked={formData.permissionIds.includes(p.id)}
                            onChange={() => togglePermission(p.id)}
                          />
                          <div>
                            <div className={`text-sm font-medium ${formData.permissionIds.includes(p.id) ? 'text-purple-400' : 'text-gray-300'}`}>
                              {p.name}
                            </div>
                            <div className="text-xs text-gray-500">{p.description}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-800 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-all flex items-center gap-2 font-medium disabled:opacity-50"
                >
                  {submitting ? '提交中...' : '保存角色'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
