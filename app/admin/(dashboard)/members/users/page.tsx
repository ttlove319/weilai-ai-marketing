"use client";

import { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2, Shield, User, Mail, MoreVertical, X, Check, AlertCircle } from 'lucide-react';

interface Role {
  id: number;
  name: string;
}

interface AdminUser {
  id: number;
  username: string;
  name: string | null;
  email: string | null;
  status: string;
  roleId: number | null;
  role: Role | null;
  createdAt: string;
}

interface AppMember {
  id: number;
  username: string;
  nickname: string | null;
  avatar: string | null;
  email: string | null;
  status: string;
  points: number;
  roleId: number | null;
  role: Role | null;
  createdAt: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [appMembers, setAppMembers] = useState<AppMember[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    email: '',
    roleId: '',
    status: 'active'
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingMember, setEditingMember] = useState<AppMember | null>(null);
  const [memberForm, setMemberForm] = useState({ nickname: '', email: '', points: '0', roleId: '', isActive: true });
  const [memberSubmitting, setMemberSubmitting] = useState(false);

  useEffect(() => {
    fetchUsers();
    fetchRoles();
    fetchAppMembers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/admin/members/users');
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      console.error('Fetch users error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoles = async () => {
    try {
      const res = await fetch('/api/admin/members/roles');
      const data = await res.json();
      setRoles(data);
    } catch (err) {
      console.error('Fetch roles error:', err);
    }
  };

  const fetchAppMembers = async () => {
    try {
      const res = await fetch('/api/admin/users?page=1&limit=200');
      const data = await res.json();
      setAppMembers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      console.error('Fetch app members error:', err);
    }
  };

  const handleOpenModal = (user: AdminUser | null = null) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        username: user.username,
        password: '', // Don't show password
        name: user.name || '',
        email: user.email || '',
        roleId: user.roleId?.toString() || '',
        status: user.status
      });
    } else {
      setEditingUser(null);
      setFormData({
        username: '',
        password: '',
        name: '',
        email: '',
        roleId: '',
        status: 'active'
      });
    }
    setError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const url = editingUser 
      ? `/api/admin/members/users/${editingUser.id}` 
      : '/api/admin/members/users';
    
    const method = editingUser ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (res.ok) {
        setIsModalOpen(false);
        fetchUsers();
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
    if (!confirm('确定要删除该用户吗？')) return;

    try {
      const res = await fetch(`/api/admin/members/users/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        fetchUsers();
      } else {
        const data = await res.json();
        alert(data.error || '删除失败');
      }
    } catch (err) {
      alert('网络错误');
    }
  };

  const openMemberEditor = (member: AppMember) => {
    setEditingMember(member);
    setMemberForm({
      nickname: member.nickname || '',
      email: member.email || '',
      points: String(member.points || 0),
      roleId: member.roleId ? String(member.roleId) : '',
      isActive: member.status === 'active'
    });
    setError(null);
  };

  const saveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setMemberSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${editingMember.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(memberForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '保存失败');
      setEditingMember(null);
      await fetchAppMembers();
    } catch (err: any) {
      setError(err.message || '保存失败');
    } finally {
      setMemberSubmitting(false);
    }
  };

  const filteredUsers = users.filter(user => 
    user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (user.name && user.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (user.email && user.email.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-5 md:space-y-6 animate-fade-in pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="hidden text-2xl font-bold text-white md:block">用户与会员管理</h1>
          <p className="text-gray-400 text-sm mt-1">管理后台管理员账号，并查看小程序登录会员</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-all shadow-lg shadow-purple-500/20"
        >
          <Plus size={18} />
          添加管理员
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-gray-900/90 backdrop-blur-sm p-4 rounded-xl border border-gray-800 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
          <input
            type="text"
            placeholder="搜索用户名、姓名或邮箱..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-950/90 border border-gray-800 rounded-lg pl-10 pr-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-gray-900/90 backdrop-blur-sm rounded-none md:rounded-xl border-x-0 md:border border-gray-800 overflow-hidden shadow-sm">
        <div className="md:overflow-x-auto">
          <table className="block w-full text-left md:table">
            <thead className="hidden md:table-header-group">
              <tr className="border-b border-gray-800 bg-gray-900/90">
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">管理员</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">角色</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">状态</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">创建时间</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">操作</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-gray-800/50 md:table-row-group">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-gray-500">加载中...</td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-gray-500">暂无数据</td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="block p-4 hover:bg-gray-800/90 transition-colors group md:table-row md:p-0">
                    <td className="block p-0 md:table-cell md:px-6 md:py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center text-purple-400 border border-gray-700">
                          <User size={20} />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white">{user.name || user.username}</div>
                          <div className="text-xs text-gray-500">{user.email || '无邮箱'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="inline-block px-0 py-3 pr-4 md:table-cell md:px-6 md:py-4">
                      <div className="flex items-center gap-2">
                        <Shield size={14} className="text-blue-400" />
                        <span className="text-sm text-gray-300">{user.role?.name || '未分配'}</span>
                      </div>
                    </td>
                    <td className="inline-block px-0 py-3 md:table-cell md:px-6 md:py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        user.status === 'active' 
                          ? 'bg-green-500/10 text-green-400 border border-green-500/20' 
                          : 'bg-red-500/10 text-red-400 border border-red-500/20'
                      }`}>
                        {user.status === 'active' ? '启用' : '禁用'}
                      </span>
                    </td>
                    <td className="hidden px-6 py-4 text-sm text-gray-500 md:table-cell">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="inline-block float-right px-0 py-2 text-right md:float-none md:table-cell md:px-6 md:py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleOpenModal(user)}
                          className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-all"
                          title="编辑"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(user.id)}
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

      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-white">小程序会员</h2>
          <p className="text-gray-500 text-xs mt-1">微信一键登录后会自动创建记录；头像和昵称由会员主动授权完善。</p>
        </div>
        <div className="bg-gray-900/90 backdrop-blur-sm rounded-none md:rounded-xl border-x-0 md:border border-gray-800 overflow-hidden shadow-sm">
          <div className="md:overflow-x-auto">
            <table className="block w-full text-left md:table">
              <thead className="hidden md:table-header-group"><tr className="border-b border-gray-800 bg-gray-900/90">
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase">会员</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase">来源</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase">积分</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase">角色</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase">状态</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase">注册时间</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase text-right">操作</th>
              </tr></thead>
              <tbody className="block divide-y divide-gray-800/50 md:table-row-group">
                {appMembers.length === 0 ? <tr><td colSpan={7} className="px-6 py-10 text-center text-gray-500">暂无小程序会员</td></tr> : appMembers.map(member => (
                  <tr key={member.id} className="block p-4 hover:bg-gray-800/90 transition-colors md:table-row md:p-0">
                    <td className="block p-0 md:table-cell md:px-6 md:py-4"><div className="flex items-center gap-3">
                      {member.avatar ? <img src={member.avatar} alt="" className="w-10 h-10 rounded-full object-cover border border-gray-700" /> : <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center text-cyan-400"><User size={20} /></div>}
                      <div><div className="text-sm font-medium text-white">{member.nickname || '未完善昵称'}</div><div className="text-xs text-gray-500">会员 ID：{member.id}</div></div>
                    </div></td>
                    <td className="inline-block px-0 py-3 pr-4 text-sm text-gray-300 md:table-cell md:px-6 md:py-4">{member.username.startsWith('wx_') ? '微信小程序' : '账号注册'}</td>
                    <td className="inline-block px-0 py-3 pr-4 text-sm text-cyan-300 md:table-cell md:px-6 md:py-4">积分 {member.points}</td>
                    <td className="inline-block px-0 py-3 text-sm text-gray-300 md:table-cell md:px-6 md:py-4">{member.role?.name || '普通会员'}</td>
                    <td className="inline-block px-0 py-3 md:table-cell md:px-6 md:py-4"><span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs ${member.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>{member.status === 'active' ? '正常' : '禁用'}</span></td>
                    <td className="hidden px-6 py-4 text-sm text-gray-500 md:table-cell">{new Date(member.createdAt).toLocaleString()}</td>
                    <td className="float-right px-0 py-2 text-right md:float-none md:table-cell md:px-6 md:py-4"><button onClick={() => openMemberEditor(member)} className="p-2 text-gray-400 hover:text-cyan-300 hover:bg-cyan-500/10 rounded-lg" title="编辑会员并分配角色"><Edit2 size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {editingMember && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
          <div className="flex h-dvh w-full max-w-md flex-col overflow-hidden bg-gray-900 pt-[env(safe-area-inset-top)] shadow-2xl md:h-auto md:rounded-2xl md:border md:border-gray-800 md:pt-0">
            <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-800">
              <div><h3 className="text-lg font-bold text-white">编辑小程序会员</h3><p className="text-xs text-gray-500 mt-1">会员 ID：{editingMember.id}</p></div>
              <button onClick={() => setEditingMember(null)} className="text-gray-400 hover:text-white"><X size={24} /></button>
            </div>
            <form onSubmit={saveMember} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
              {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm">{error}</div>}
              <div><label className="block text-sm text-gray-400 mb-1.5">昵称</label><input value={memberForm.nickname} onChange={e => setMemberForm({...memberForm, nickname:e.target.value})} className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white outline-none focus:border-cyan-500" /></div>
              <div><label className="block text-sm text-gray-400 mb-1.5">联系邮箱</label><input type="email" value={memberForm.email} onChange={e => setMemberForm({...memberForm, email:e.target.value})} className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white outline-none focus:border-cyan-500" /></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm text-gray-400 mb-1.5">积分</label><input type="number" min="0" value={memberForm.points} onChange={e => setMemberForm({...memberForm, points:e.target.value})} className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white outline-none focus:border-cyan-500" /></div>
                <div><label className="block text-sm text-gray-400 mb-1.5">状态</label><select value={memberForm.isActive ? 'active' : 'banned'} onChange={e => setMemberForm({...memberForm, isActive:e.target.value==='active'})} className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white outline-none"><option value="active">正常</option><option value="banned">禁用</option></select></div>
              </div>
              <div><label className="block text-sm text-gray-400 mb-1.5">管理角色</label><select value={memberForm.roleId} onChange={e => setMemberForm({...memberForm, roleId:e.target.value})} className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white outline-none focus:border-cyan-500"><option value="">普通会员（无管理权限）</option>{roles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select><p className="text-xs text-gray-500 mt-2">分配角色后，该会员将在小程序“我的”页面看到角色权限允许的管理卡片。</p></div>
              <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0"><button type="button" onClick={() => setEditingMember(null)} className="px-4 py-2 text-gray-400 hover:text-white">取消</button><button type="submit" disabled={memberSubmitting} className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg disabled:opacity-50">{memberSubmitting ? '保存中…' : '保存会员'}</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
          <div className="flex h-dvh w-full max-w-md flex-col overflow-hidden bg-gray-900 pt-[env(safe-area-inset-top)] shadow-2xl animate-scale-in md:h-auto md:rounded-2xl md:border md:border-gray-800 md:pt-0">
            <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-800">
              <h3 className="text-lg font-bold text-white">
                {editingUser ? '编辑管理员' : '添加管理员'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg flex items-center gap-2 text-sm">
                  <AlertCircle size={16} />
                  {error}
                </div>
              )}
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">用户名</label>
                  <input
                    type="text"
                    required
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                    placeholder="用于登录的账号"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">
                    {editingUser ? '重置密码 (留空则不修改)' : '登录密码'}
                  </label>
                  <input
                    type="password"
                    required={!editingUser}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                    placeholder="至少 6 位字符"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">姓名</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">状态</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none appearance-none"
                    >
                      <option value="active">启用</option>
                      <option value="disabled">禁用</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">邮箱</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">所属角色</label>
                  <select
                    value={formData.roleId}
                    onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none appearance-none"
                  >
                    <option value="">未分配角色</option>
                    {roles.map(role => (
                      <option key={role.id} value={role.id}>{role.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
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
                  {submitting ? '提交中...' : '保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
