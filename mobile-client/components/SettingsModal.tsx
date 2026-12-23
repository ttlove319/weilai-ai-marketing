import React, { useState } from 'react';
import DOMPurify from 'isomorphic-dompurify';
import { api } from '../services/api';

interface SettingsModalProps {
  onClose: () => void;
  userInfo: any;
  onLogout: () => void;
  onRefreshProfile?: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, userInfo, onLogout, onRefreshProfile }) => {
  const [cacheSize, setCacheSize] = useState('24.5MB');
  const [view, setView] = useState<'main' | 'privacy' | 'profile'>('main');
  const [privacyPolicy, setPrivacyPolicy] = useState<string>('');
  const [loadingPrivacy, setLoadingPrivacy] = useState(false);
  const [editingProfile, setEditingProfile] = useState<{ nickname: string; email: string; avatar: string }>({
    nickname: userInfo?.nickname || '',
    email: userInfo?.email || '',
    avatar: userInfo?.avatar || ''
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const handleClearCache = () => {
    localStorage.clear();
    setCacheSize('0KB');
    alert('缓存已清理');
  };

  const handleOpenPrivacy = async () => {
      setView('privacy');
      setLoadingPrivacy(true);
      try {
          // Fetch settings directly or via api wrapper
          const response = await fetch('/api/settings');
          const data = await response.json();
          setPrivacyPolicy(data.privacyPolicy || '暂无隐私政策内容。');
      } catch (e) {
          setPrivacyPolicy('加载失败，请重试。');
      } finally {
          setLoadingPrivacy(false);
      }
  };

  const handleOpenProfile = () => {
    setView('profile');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    console.log('[SettingsModal] Avatar upload triggered');
    const file = e.target.files?.[0];
    if (file) {
      console.log('[SettingsModal] File selected:', file.name);
      try {
          const url = await api.uploadFile(file);
          console.log('[SettingsModal] Upload result:', url);
          if (url) {
            setEditingProfile(prev => ({ ...prev, avatar: url }));
          } else {
            alert('上传失败，请重试');
          }
      } catch (error) {
          console.error('[SettingsModal] Upload error:', error);
          alert('上传出错');
      }
    } else {
        console.log('[SettingsModal] No file selected');
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    const updatedUser = await api.updateProfile(editingProfile);
    setSavingProfile(false);
    if (updatedUser) {
      alert('修改成功');
      setView('main');
      if (onRefreshProfile) {
          onRefreshProfile();
      } else {
          window.location.reload(); 
      }
    } else {
      alert('修改失败');
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
       <div className="w-full max-w-sm bg-[#1a1d24] border border-white/10 rounded-3xl overflow-hidden animate-slide-up shadow-2xl flex flex-col max-h-[80vh]">
          {/* Header */}
          <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-[#1a1d24] shrink-0">
             <h3 className="text-lg font-bold text-white flex items-center gap-2">
                {view !== 'main' && (
                    <button onClick={() => setView('main')} className="mr-2 text-white/60 hover:text-white">
                        <i className="fas fa-arrow-left"></i>
                    </button>
                )}
                {view === 'privacy' ? '隐私政策' : view === 'profile' ? '个人资料' : (
                    <>
                        <i className="fas fa-cog text-blue-500"></i>
                        设置
                    </>
                )}
             </h3>
             <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white/60">
                <i className="fas fa-times"></i>
             </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {view === 'main' ? (
                <div className="p-6 space-y-6">
                    {/* User Info Section - Clickable to Edit */}
                    {userInfo && (
                        <div 
                            className="bg-white/5 rounded-2xl p-4 flex items-center gap-4 active:bg-white/10 transition-colors cursor-pointer"
                            onClick={handleOpenProfile}
                        >
                            <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-xl overflow-hidden relative group">
                                {userInfo.avatar ? <img src={userInfo.avatar} alt="Avatar" className="w-full h-full object-cover" /> : userInfo.nickname?.[0] || userInfo.username?.[0] || 'U'}
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <i className="fas fa-pen text-xs"></i>
                                </div>
                            </div>
                            <div className="flex-1">
                                <h4 className="text-white font-bold flex items-center gap-2">
                                    {userInfo.nickname || userInfo.username}
                                    <i className="fas fa-pen text-xs text-white/20"></i>
                                </h4>
                                <p className="text-xs text-white/40 uppercase tracking-wider">Role: {userInfo.role || 'User'}</p>
                            </div>
                            <i className="fas fa-chevron-right text-white/20 text-xs"></i>
                        </div>
                    )}

                    {/* Settings List */}
                    <div className="space-y-1">
                        {userInfo && (
                            <div 
                                className="flex items-center justify-between p-4 bg-white/5 rounded-xl active:bg-white/10 transition-colors"
                                onClick={handleOpenProfile}
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-500 flex items-center justify-center">
                                        <i className="fas fa-user-edit"></i>
                                    </div>
                                    <span className="text-white font-medium">修改资料</span>
                                </div>
                                <i className="fas fa-chevron-right text-white/20 text-xs"></i>
                            </div>
                        )}

                        <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl active:bg-white/10 transition-colors" onClick={handleClearCache}>
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-orange-500/20 text-orange-500 flex items-center justify-center">
                                    <i className="fas fa-broom"></i>
                                </div>
                                <span className="text-white font-medium">清理缓存</span>
                            </div>
                            <span className="text-xs text-white/40">{cacheSize}</span>
                        </div>

                        <div 
                            className="flex items-center justify-between p-4 bg-white/5 rounded-xl active:bg-white/10 transition-colors"
                            onClick={handleOpenPrivacy}
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-500 flex items-center justify-center">
                                    <i className="fas fa-shield-alt"></i>
                                </div>
                                <span className="text-white font-medium">隐私设置</span>
                            </div>
                            <i className="fas fa-chevron-right text-white/20 text-xs"></i>
                        </div>
                        
                        <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl active:bg-white/10 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-green-500/20 text-green-500 flex items-center justify-center">
                                    <i className="fas fa-info-circle"></i>
                                </div>
                                <span className="text-white font-medium">关于版本</span>
                            </div>
                            <span className="text-xs text-white/40">v4.2.0</span>
                        </div>

                        {/* Logout Button in Menu */}
                        {userInfo && (
                            <div 
                                className="flex items-center justify-between p-4 bg-red-500/10 rounded-xl active:bg-red-500/20 transition-colors mt-4"
                                onClick={onLogout}
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-red-500/20 text-red-500 flex items-center justify-center">
                                        <i className="fas fa-sign-out-alt"></i>
                                    </div>
                                    <span className="text-red-500 font-medium">退出登录</span>
                                </div>
                                <i className="fas fa-chevron-right text-red-500/20 text-xs"></i>
                            </div>
                        )}
                    </div>

                    {/* Old Logout Button (Removed) */}
                </div>
            ) : view === 'profile' ? (
                <div className="p-6 space-y-6">
                    {/* Avatar Upload */}
                    <div className="flex flex-col items-center gap-4">
                        <div className="relative w-24 h-24 rounded-full bg-white/5 border-2 border-dashed border-white/20 flex items-center justify-center overflow-hidden group">
                            {editingProfile.avatar ? (
                                <img src={editingProfile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                                <i className="fas fa-camera text-3xl text-white/20"></i>
                            )}
                            <label className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                                <span className="text-xs font-bold text-white">更换头像</span>
                                <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
                            </label>
                        </div>
                        <p className="text-xs text-white/40">点击头像上传新图片</p>
                    </div>

                    {/* Form Fields */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-white/40 uppercase tracking-widest mb-2">昵称</label>
                            <input 
                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-blue-500 outline-none transition-colors"
                                value={editingProfile.nickname}
                                onChange={(e) => setEditingProfile({ ...editingProfile, nickname: e.target.value })}
                                placeholder="设置昵称"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-white/40 uppercase tracking-widest mb-2">联系邮箱</label>
                            <input 
                                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-blue-500 outline-none transition-colors"
                                value={editingProfile.email}
                                onChange={(e) => setEditingProfile({ ...editingProfile, email: e.target.value })}
                                placeholder="设置邮箱"
                                type="email"
                            />
                        </div>
                    </div>

                    {/* Save Button */}
                    <button 
                        onClick={handleSaveProfile}
                        disabled={savingProfile}
                        className="w-full py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold transition-all active:scale-[0.98] shadow-lg shadow-blue-600/20 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {savingProfile ? (
                            <>
                                <i className="fas fa-spinner fa-spin"></i> 保存中...
                            </>
                        ) : (
                            '保存修改'
                        )}
                    </button>
                </div>
            ) : (
                <div className="p-6">
                    {loadingPrivacy ? (
                        <div className="flex items-center justify-center py-10 text-white/40">
                            <i className="fas fa-spinner fa-spin mr-2"></i> 加载中...
                        </div>
                    ) : (
                        <div className="prose prose-invert prose-sm max-w-none">
                            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(privacyPolicy) }} />
                        </div>
                    )}
                </div>
            )}
          </div>
       </div>
    </div>
  );
};

export default SettingsModal;
