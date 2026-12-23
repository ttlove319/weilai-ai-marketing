import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface UserListModalProps {
  onClose: () => void;
}

const UserListModal: React.FC<UserListModalProps> = ({ onClose }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  
  // Detail Modal State
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);

  const fetchUsers = async (pageNum: number, searchTerm: string, refresh = false) => {
    setLoading(true);
    try {
      const data = await api.getUsers(pageNum, 20, searchTerm);
      if (refresh) {
        setUsers(data.users);
      } else {
        setUsers(prev => [...prev, ...data.users]);
      }
      setTotal(data.total);
      setHasMore(users.length + data.users.length < data.total);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(1, search, true);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchUsers(1, search, true);
  };

  const loadMore = () => {
    if (!loading && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchUsers(nextPage, search);
    }
  };

  const openUserDetail = (user: any) => {
      setSelectedUser(user);
      setEditForm({
          nickname: user.nickname || '',
          email: user.email || '',
          role: user.role || 'user',
          points: user.points || 0,
          isActive: user.isActive !== false // Default true if undefined
      });
  };

  const handleSave = async () => {
      if (!selectedUser) return;
      setIsSaving(true);
      try {
          const updated = await api.adminUpdateUser(selectedUser.id, editForm);
          if (updated) {
              setUsers(prev => prev.map(u => u.id === selectedUser.id ? updated : u));
              setSelectedUser(null);
              // alert('保存成功');
          } else {
              alert('保存失败');
          }
      } catch (e) {
          alert('保存出错');
      } finally {
          setIsSaving(false);
      }
  };

  const handleDelete = async () => {
      if (!selectedUser) return;
      if (!confirm('确定要删除该用户吗？此操作不可恢复。')) return;
      
      setIsSaving(true);
      try {
          const success = await api.adminDeleteUser(selectedUser.id);
          if (success) {
              setUsers(prev => prev.filter(u => u.id !== selectedUser.id));
              setTotal(prev => prev - 1);
              setSelectedUser(null);
          } else {
              alert('删除失败');
          }
      } catch (e) {
          alert('删除出错');
      } finally {
          setIsSaving(false);
      }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
       {/* Main List Modal */}
       <div className={`w-full max-w-sm bg-[#1a1d24] border border-white/10 rounded-3xl overflow-hidden animate-slide-up shadow-2xl flex flex-col h-[80vh] transition-transform duration-300 ${selectedUser ? 'scale-95 opacity-50 pointer-events-none' : 'scale-100 opacity-100'}`}>
          {/* Header */}
          <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-[#1a1d24] shrink-0">
             <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <i className="fas fa-users text-blue-500"></i>
                会员列表
                <span className="text-xs bg-white/10 px-2 py-0.5 rounded-full text-white/60">{total}</span>
             </h3>
             <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white/60">
                <i className="fas fa-times"></i>
             </button>
          </div>

          {/* Search Bar */}
          <div className="p-4 border-b border-white/5">
            <form onSubmit={handleSearch} className="relative">
                <input 
                    type="text" 
                    placeholder="搜索用户 (昵称/用户名/邮箱)" 
                    className="w-full bg-black/20 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:border-blue-500 outline-none transition-colors"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <i className="fas fa-search absolute left-3.5 top-3 text-white/30 text-xs"></i>
            </form>
          </div>

          {/* User List */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3" onScroll={(e) => {
             const target = e.currentTarget;
             if (target.scrollHeight - target.scrollTop === target.clientHeight) {
                 loadMore();
             }
          }}>
            {users.length === 0 && !loading ? (
                <div className="flex flex-col items-center justify-center h-40 text-white/40">
                    <i className="fas fa-user-slash text-2xl mb-2"></i>
                    <p className="text-xs">未找到匹配用户</p>
                </div>
            ) : (
                users.map(user => (
                    <div 
                        key={user.id} 
                        onClick={() => openUserDetail(user)}
                        className={`bg-white/5 rounded-xl p-3 flex items-center gap-3 active:bg-white/10 transition-colors cursor-pointer ${user.isActive === false ? 'opacity-50 grayscale' : ''}`}
                    >
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm overflow-hidden shrink-0">
                            {user.avatar ? <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" /> : user.nickname?.[0] || user.username?.[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <h4 className="text-white font-bold text-sm truncate">{user.nickname || user.username}</h4>
                                {user.role === 'admin' || user.role === 'root' ? (
                                    <span className="text-[9px] bg-red-500/20 text-red-300 px-1.5 py-0.5 rounded font-black uppercase tracking-wider">ADMIN</span>
                                ) : (
                                    <span className="text-[9px] bg-white/10 text-white/40 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">USER</span>
                                )}
                                {user.isActive === false && (
                                    <span className="text-[9px] bg-gray-500/20 text-gray-400 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">BANNED</span>
                                )}
                            </div>
                            <div className="flex items-center gap-3 mt-0.5">
                                <p className="text-[10px] text-white/40 truncate flex items-center gap-1">
                                    <i className="fas fa-envelope text-[8px]"></i> {user.email || '未绑定邮箱'}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                             <div className="flex items-center gap-1 text-amber-400">
                                 <i className="fas fa-bolt text-[10px]"></i>
                                 <span className="text-xs font-black">{user.points || 0}</span>
                             </div>
                             <span className="text-[9px] text-white/20 font-mono">{new Date(user.createdAt).toLocaleDateString()}</span>
                        </div>
                    </div>
                ))
            )}
            
            {loading && (
                <div className="flex justify-center py-4">
                    <i className="fas fa-spinner fa-spin text-white/40"></i>
                </div>
            )}
          </div>
       </div>

       {/* Detail/Edit Modal */}
       {selectedUser && (
           <div className="absolute inset-0 z-[2010] flex items-center justify-center p-4 animate-fade-in">
               <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedUser(null)}></div>
               <div className="w-full max-w-sm bg-[#1e232b] border border-white/10 rounded-3xl overflow-hidden shadow-2xl relative z-10 animate-scale-up flex flex-col max-h-[85vh]">
                   
                   {/* Header with Cover */}
                   <div className="h-24 bg-gradient-to-r from-blue-600 to-purple-600 relative shrink-0">
                       <button 
                           onClick={() => setSelectedUser(null)}
                           className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 text-white flex items-center justify-center backdrop-blur-sm transition-colors"
                       >
                           <i className="fas fa-times"></i>
                       </button>
                       <div className="absolute -bottom-10 left-6">
                           <div className="w-20 h-20 rounded-full bg-[#1e232b] p-1">
                               <div className="w-full h-full rounded-full bg-gray-700 overflow-hidden flex items-center justify-center text-2xl font-bold text-white/20">
                                   {selectedUser.avatar ? (
                                       <img src={selectedUser.avatar} alt="Avatar" className="w-full h-full object-cover" />
                                   ) : (
                                       selectedUser.nickname?.[0] || selectedUser.username?.[0]
                                   )}
                               </div>
                           </div>
                       </div>
                   </div>

                   {/* Content */}
                   <div className="pt-12 px-6 pb-6 flex-1 overflow-y-auto custom-scrollbar">
                       <div className="flex justify-between items-start mb-6">
                           <div>
                               <h2 className="text-xl font-bold text-white">{selectedUser.username}</h2>
                               <p className="text-xs text-white/40 font-mono mt-1">ID: {selectedUser.id}</p>
                           </div>
                           <div className="flex gap-2">
                               {editForm.isActive ? (
                                   <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded text-[10px] font-bold uppercase">Active</span>
                               ) : (
                                   <span className="px-2 py-1 bg-red-500/20 text-red-400 rounded text-[10px] font-bold uppercase">Banned</span>
                               )}
                           </div>
                       </div>

                       <div className="space-y-4">
                           <div className="space-y-1">
                               <label className="text-xs font-bold text-white/40 uppercase tracking-wider">昵称</label>
                               <input 
                                   type="text" 
                                   value={editForm.nickname}
                                   onChange={e => setEditForm({...editForm, nickname: e.target.value})}
                                   className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                               />
                           </div>

                           <div className="space-y-1">
                               <label className="text-xs font-bold text-white/40 uppercase tracking-wider">邮箱</label>
                               <input 
                                   type="text" 
                                   value={editForm.email}
                                   onChange={e => setEditForm({...editForm, email: e.target.value})}
                                   className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                               />
                           </div>

                           <div className="grid grid-cols-2 gap-4">
                               <div className="space-y-1">
                                   <label className="text-xs font-bold text-white/40 uppercase tracking-wider">角色</label>
                                   <select 
                                       value={editForm.role}
                                       onChange={e => setEditForm({...editForm, role: e.target.value})}
                                       className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-blue-500 outline-none appearance-none"
                                   >
                                       <option value="user">User</option>
                                       <option value="admin">Admin</option>
                                   </select>
                               </div>
                               <div className="space-y-1">
                                   <label className="text-xs font-bold text-white/40 uppercase tracking-wider">积分</label>
                                   <input 
                                       type="number" 
                                       value={editForm.points}
                                       onChange={e => setEditForm({...editForm, points: parseInt(e.target.value) || 0})}
                                       className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-blue-500 outline-none"
                                   />
                               </div>
                           </div>

                           <div className="pt-2 flex items-center justify-between p-3 bg-white/5 rounded-xl">
                               <span className="text-sm font-bold text-white">账号状态</span>
                               <button 
                                   onClick={() => setEditForm({...editForm, isActive: !editForm.isActive})}
                                   className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 relative ${editForm.isActive ? 'bg-green-500' : 'bg-gray-600'}`}
                               >
                                   <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-300 ${editForm.isActive ? 'translate-x-6' : 'translate-x-0'}`}></div>
                               </button>
                           </div>
                       </div>
                   </div>

                   {/* Footer Actions */}
                   <div className="p-6 border-t border-white/10 bg-[#1a1d24] shrink-0 flex gap-3">
                       <button 
                           onClick={handleDelete}
                           disabled={isSaving}
                           className="flex-1 py-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl font-bold text-sm hover:bg-red-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                       >
                           <i className="fas fa-trash"></i> 删除
                       </button>
                       <button 
                           onClick={handleSave}
                           disabled={isSaving}
                           className="flex-[2] py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-500 active:scale-95 transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2"
                       >
                           {isSaving ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-check"></i>}
                           保存更改
                       </button>
                   </div>
               </div>
           </div>
       )}
    </div>
  );
};

export default UserListModal;
