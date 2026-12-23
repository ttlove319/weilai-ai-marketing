"use client";

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bell, Search, Trash2, Loader2, CheckCircle, Power, Lock, X, Home } from 'lucide-react';
import { useSidebar } from '../context/SidebarContext';
import AdminSearch from './AdminSearch';

export default function AdminHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { isCollapsed } = useSidebar();
  const [isClearing, setIsClearing] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordStatus, setPasswordStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [mounted, setMounted] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    
    const controller = new AbortController();
    
    // Initial fetch
    fetchUnreadCount(controller.signal);

    // Poll for unread messages
    const interval = setInterval(() => fetchUnreadCount(controller.signal), 10000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  const fetchUnreadCount = async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/admin/messages/unread', { signal });
      if (res.ok) {
        const data = await res.json();
        if (!signal?.aborted) {
          setUnreadCount(data.count);
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') return;
      console.error('Failed to fetch unread count:', error);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
        setPasswordStatus('error');
        setPasswordMessage('两次输入的密码不一致');
        return;
    }
    
    setPasswordStatus('loading');
    try {
        const res = await fetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                currentPassword: passwordData.currentPassword,
                newPassword: passwordData.newPassword
            })
        });
        
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || '修改失败');
        
        setPasswordStatus('success');
        setPasswordMessage('密码修改成功');
        setTimeout(() => {
            setShowPasswordModal(false);
            setShowUserMenu(false);
            setPasswordStatus('idle');
            setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        }, 1500);
    } catch (error: any) {
        setPasswordStatus('error');
        setPasswordMessage(error.message || '修改失败');
    }
  };

  const handleClearCache = async () => {
    if (isClearing) return;
    setIsClearing(true);
    
    try {
      const res = await fetch('/api/admin/system/cache', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to clear cache');

      // 刷新路由缓存
      router.refresh();
      
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (error) {
      console.error('Failed to clear cache:', error);
      alert('缓存清理失败');
    } finally {
      setIsClearing(false);
    }
  };

  const handleRestart = async () => {
    if (!confirm('确定要重启服务吗？这将导致短暂的服务中断。')) return;
    
    if (isRestarting) return;
    setIsRestarting(true);

    try {
      const res = await fetch('/api/admin/system/restart', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to restart');
      
      alert('服务正在重启，请稍后刷新页面');
    } catch (error) {
      console.error('Failed to restart:', error);
      alert('重启失败');
    } finally {
      setIsRestarting(false);
    }
  };

  const getPageTitle = (path: string) => {
    // 精确匹配
    if (path === '/admin') return '控制台';
    if (path === '/admin/content') return '内容管理';
    if (path === '/admin/updates') return '动态管理';
    if (path === '/admin/gallery-stories') return '图文动态管理';
    if (path === '/admin/thoughts') return '畅想管理';
    
    // 系统设置
    if (path === '/admin/navigation') return '导航管理';
    if (path === '/admin/statistics') return '访客统计';
    if (path === '/admin/settings') return '系统设置';
    if (path === '/admin/system') return '系统工具';
    
    // 客服系统
    if (path === '/admin/customer-service') return '消息列表';
    if (path === '/admin/customer-service/prompts') return 'Prompt模版';
    if (path === '/admin/customer-service/settings') return '接口设置';
    
    // 模糊匹配（处理子页面或详情页）
    if (path.startsWith('/admin/content')) return '内容管理';
    if (path.startsWith('/admin/updates')) return '动态管理';
    if (path.startsWith('/admin/gallery-stories')) return '图文动态管理';
    if (path.startsWith('/admin/thoughts')) return '畅想管理';
    if (path.startsWith('/admin/customer-service')) return '客服系统';
    
    return '管理后台';
  };

  return (
    <header className={`h-16 bg-gray-900/90 backdrop-blur-md border-b border-gray-800 flex items-center justify-between px-8 fixed top-0 right-0 z-40 transition-all duration-300 ${isCollapsed ? 'left-20' : 'left-64'}`}>
      <div className="flex items-center gap-4">
        <h2 className="text-lg font-semibold text-white">{getPageTitle(pathname)}</h2>
      </div>

      <div className="flex items-center gap-6">
        <AdminSearch />

        <Link 
          href="/"
          target="_blank"
          className="text-gray-400 hover:text-white transition-colors relative"
          title="前往首页"
        >
          <Home size={20} />
        </Link>

        <button 
          onClick={handleClearCache}
          className="text-gray-400 hover:text-white transition-colors relative"
          title="深度清理缓存"
          disabled={isClearing}
        >
          {isClearing ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <Trash2 size={20} />
          )}
        </button>

        <button 
          onClick={handleRestart}
          className="text-gray-400 hover:text-white transition-colors relative"
          title="重启服务"
          disabled={isRestarting}
        >
          {isRestarting ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <Power size={20} />
          )}
        </button>
        
        <Link 
          href="/admin/customer-service"
          prefetch={false}
          className="text-gray-400 hover:text-white transition-colors relative"
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></span>
          )}
        </Link>
        
        <div className="relative">
          <button 
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-3 pl-6 border-l border-gray-800 hover:bg-white/5 transition-colors py-2 rounded-lg"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-blue-500 flex items-center justify-center text-white text-xs font-bold">
              A
            </div>
            <span className="text-sm text-gray-300 font-medium">Admin</span>
          </button>

          {showUserMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
              <div className="absolute right-0 top-full mt-2 w-48 bg-gray-900 border border-gray-800 rounded-xl shadow-xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-200">
                <button 
                    onClick={() => {
                        setShowUserMenu(false);
                        setShowPasswordModal(true);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors text-left"
                >
                    <Lock size={16} className="text-purple-500" />
                    修改密码
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Password Modal */}
      {showPasswordModal && mounted && createPortal(
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/90 backdrop-blur-sm p-4 pt-32 overflow-y-auto">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
                <button 
                    onClick={() => {
                      setShowPasswordModal(false);
                      setPasswordStatus('idle');
                      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                    }}
                    className="absolute right-4 top-4 text-gray-500 hover:text-white transition-colors"
                >
                    <X size={20} />
                </button>
                
                <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/20">
                      <Lock className="text-purple-500" size={20} />
                    </div>
                    修改密码
                </h3>
                
                <form onSubmit={handleUpdatePassword} className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm text-gray-400">当前密码</label>
                        <input 
                            type="password"
                            required
                            value={passwordData.currentPassword}
                            onChange={e => setPasswordData({...passwordData, currentPassword: e.target.value})}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                            placeholder="输入当前密码"
                        />
                    </div>
                    
                    <div className="space-y-2">
                        <label className="text-sm text-gray-400">新密码</label>
                        <input 
                            type="password"
                            required
                            value={passwordData.newPassword}
                            onChange={e => setPasswordData({...passwordData, newPassword: e.target.value})}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                            placeholder="输入新密码"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm text-gray-400">确认新密码</label>
                        <input 
                            type="password"
                            required
                            value={passwordData.confirmPassword}
                            onChange={e => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                            placeholder="再次输入新密码"
                        />
                    </div>

                    {passwordMessage && (
                        <div className={`p-3 rounded-lg text-sm ${passwordStatus === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                            {passwordMessage}
                        </div>
                    )}

                    <div className="pt-2 flex gap-3">
                        <button
                            type="button"
                            onClick={() => setShowPasswordModal(false)}
                            className="flex-1 px-4 py-2.5 rounded-lg border border-gray-800 text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                        >
                            取消
                        </button>
                        <button
                            type="submit"
                            disabled={passwordStatus === 'loading' || passwordStatus === 'success'}
                            className="flex-1 px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {passwordStatus === 'loading' && <Loader2 size={16} className="animate-spin" />}
                            {passwordStatus === 'success' ? '修改成功' : '确认修改'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
      )}

      {showToast && (
        <div className="fixed top-20 right-8 bg-green-500/90 backdrop-blur-md text-white px-4 py-2 rounded-lg shadow-lg z-50 animate-fade-in-down flex items-center gap-2 pointer-events-none">
          <CheckCircle size={16} />
          <span className="text-sm font-medium">缓存已清理</span>
        </div>
      )}
    </header>
  );
}
