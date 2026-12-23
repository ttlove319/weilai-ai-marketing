
import React, { useState, useEffect } from 'react';
import { ARTICLES } from '../constants';
import LoginModal from '../components/LoginModal';
import CreatePostModal from '../components/CreatePostModal';
import SettingsModal from '../components/SettingsModal';
import AuditModal from '../components/AuditModal';
import { api } from '../services/api';
import { ViewType, Article, User } from '../types';

import UserListModal from '../components/UserListModal';
import PointsModal from '../components/PointsModal';

interface ProfileProps {
  onNavigate?: (view: ViewType, params?: any) => void;
  onArticleSelect?: (article: Article, articles?: Article[]) => void;
}

const Profile: React.FC<ProfileProps> = ({ onNavigate, onArticleSelect }) => {
  const [stats, setStats] = useState({
    todayRead: 15,
    totalCreated: 3,
    rank: 'NO.128',
    level: 'S'
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [recentHistory, setRecentHistory] = useState<Article[]>([]);
  const [userInfo, setUserInfo] = useState<User | null>(null);
  const [myArticles, setMyArticles] = useState<Article[]>([]);
  const [editingPost, setEditingPost] = useState<Article | null>(null);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showUserList, setShowUserList] = useState(false);
  const [showPointsModal, setShowPointsModal] = useState(false);
  const [auditStats, setAuditStats] = useState({ pending: 0, rejected: 0 });

  const isAdmin = userInfo?.role === 'admin' || userInfo?.role === 'root';
  
  // Define card configuration in order (Index 0 to N)
  const allCards = [
    { id: 'recent_history', adminOnly: false }, // Index 0
    { id: 'post_mgmt', adminOnly: true },       // Index 1
    { id: 'service_center', adminOnly: false }, // Index 2
    { id: 'data_insight', adminOnly: true },    // Index 3
    // { id: 'social_space', adminOnly: false },   // Index 4 (Hidden)
    { id: 'member_mgmt', adminOnly: true },     // Index 5
    { id: 'post_audit', adminOnly: true },      // Index 6
  ];

  const activeCardIds = allCards
    .filter(c => !c.adminOnly || isAdmin)
    .map(c => c.id);

  const totalCards = activeCardIds.length;
  const getCardIndex = (id: string) => activeCardIds.indexOf(id);

  const fetchUserProfile = async () => {
      try {
        const data = await api.getMe();
        if (data && data.user) {
          setIsLoggedIn(true);
          setUserInfo(data.user);
          if (data.stats) {
            setStats(prev => ({ ...prev, ...data.stats }));
          }
        }
      } catch (error) {
        console.error('Auth check failed:', error);
      } finally {
        setIsLoading(false);
      }
  };

  const fetchAuditStats = async () => {
      if (!isAdmin) return;
      try {
          const token = api.getToken();
          const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
          
          // Fetch pending count
          const resPending = await fetch('/api/admin/posts?status=pending&limit=1', { headers });
          const dataPending = await resPending.json();
          
          // Fetch rejected count
          const resRejected = await fetch('/api/admin/posts?status=rejected&limit=1', { headers });
          const dataRejected = await resRejected.json();
          
          setAuditStats({
              pending: dataPending.total || 0,
              rejected: dataRejected.total || 0
          });
      } catch (e) {
          console.error('Fetch audit stats failed', e);
      }
  };

  useEffect(() => {
    // Check login status
    fetchUserProfile();

    // Load history
    try {
      const historyStr = localStorage.getItem('recent_history');
      if (historyStr) {
        setRecentHistory(JSON.parse(historyStr));
      } else {
        setRecentHistory(ARTICLES.slice(0, 20));
      }
    } catch (e) {
      setRecentHistory(ARTICLES.slice(0, 20));
    }
  }, []);

  useEffect(() => {
      if (isAdmin) {
          fetchAuditStats();
      }
  }, [isAdmin, fetchAuditStats]);

  useEffect(() => {
    if (isLoggedIn) {
      api.getUserPosts().then(posts => setMyArticles(posts));
    } else {
      setMyArticles([]);
    }
  }, [isLoggedIn]);

  const handleLogout = async () => {
      const success = await api.appLogout();
      if (success) {
        setIsLoggedIn(false);
        setUserInfo(null);
        setShowSettings(false);
      }
  };

  interface MenuItem {
    name: string;
    icon: string;
    color: string;
    count?: number;
    value?: string;
  }

  const handleManagementClick = (item: MenuItem) => {
    if (!isLoggedIn) {
      setShowLogin(true);
      return;
    }
    
    if (item.name === '客服系统') {
      onNavigate?.(ViewType.AI_CHAT);
      return;
    }

    if (item.name === '一键发文') {
      setShowCreatePost(true);
      return;
    }

    if (item.name === '文章管理' || item.name === '批量创建') {
      // For now, redirect to Explore or similar since we don't have dedicated admin views in mobile yet
      onNavigate?.(ViewType.ARTICLES);
      return;
    }

    // Navigate or show management view
    console.log("Accessing:", item.name);
    alert(`进入模块: ${item.name}`);
  };

  const handleServiceClick = async (item: MenuItem) => {
    if (item.name === '退出登录') {
      const success = await api.appLogout();
      if (success) {
        setIsLoggedIn(false);
        setUserInfo(null);
        alert('已退出登录');
      }
      return;
    }
    
    if (item.name === '我的收藏') {
       if (!isLoggedIn) {
         setShowLogin(true);
         return;
       }
       onNavigate?.(ViewType.ARTICLES, { filter: 'favorites' });
       return;
    }

    if (item.name === '系统通知') {
       onNavigate?.(ViewType.NOTIFICATIONS);
       return;
    }

    if (item.name === '我的分享') {
       if (!isLoggedIn) {
         setShowLogin(true);
         return;
       }
       onNavigate?.(ViewType.ARTICLES, { filter: 'shares' });
       return;
    }

    // Default
    alert(`${item.name}: ${item.value || ''}`);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % totalCards);
  };

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + totalCards) % totalCards);
  };

  const handleEditPost = (e: React.MouseEvent, post: any) => {
    e.stopPropagation();
    setEditingPost(post);
    setShowCreatePost(true);
  };

  const handlePinPost = async (e: React.MouseEvent, post: any) => {
    e.stopPropagation();
    const updated = await api.updatePost(post.id, { isTop: !post.isTop });
    if (updated) {
       setMyArticles(prev => prev.map(p => p.id === post.id ? updated : p));
    }
  };

  const handleDeletePost = async (e: React.MouseEvent, post: any) => {
    e.stopPropagation();
    if (confirm('确定要删除这篇文章吗？')) {
        const success = await api.deletePost(post.id);
        if (success) {
            setMyArticles(prev => prev.filter(p => p.id !== post.id));
        } else {
            alert('删除失败');
        }
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const touchEnd = e.changedTouches[0].clientX;
    const diff = touchStart - touchEnd;

    if (diff > 50) handleNext(); // Swipe left
    else if (diff < -50) handlePrev(); // Swipe right

    setTouchStart(null);
  };

  const dailyItems = [
    { name: '我的分享', icon: 'fa-share-nodes', color: 'text-white' },
    { name: '我的收藏', icon: 'fa-heart', color: 'text-white' },
    { name: '系统通知', icon: 'fa-bell', color: 'text-white' },
    { name: '退出登录', icon: 'fa-sign-out-alt', color: 'text-white/60' },
  ];

  const insightItems = [
    { label: '今日阅读', value: stats.todayRead.toString(), unit: 'Min' },
    { label: '我的收藏', value: stats.totalCreated.toString(), unit: 'Pcs' },
    { label: '全网排名', value: stats.rank, unit: '' },
    { label: '能量等级', value: stats.level, unit: '' },
  ];

  const adminItems = [
    { name: '会员列表', icon: 'fa-users', color: 'text-blue-400' },
    { name: '权限管理', icon: 'fa-user-shield', color: 'text-red-400' },
    { name: '黑名单', icon: 'fa-user-slash', color: 'text-gray-400' },
    { name: '操作日志', icon: 'fa-clipboard-list', color: 'text-yellow-400' },
  ];

  const auditItems = [
    { name: '待审核', icon: 'fa-clipboard-check', color: 'text-orange-400', count: auditStats.pending },
    { name: '已驳回', icon: 'fa-ban', color: 'text-red-400', count: auditStats.rejected },
    { name: '举报处理', icon: 'fa-gavel', color: 'text-purple-400', count: 0 },
    { name: '审核记录', icon: 'fa-clock-rotate-left', color: 'text-blue-400' },
  ];

  const handleAdminItemClick = (item: MenuItem) => {
      if (item.name === '待审核') {
          setShowAuditModal(true);
          return;
      }
      if (item.name === '会员列表') {
          setShowUserList(true);
          return;
      }
      alert(`管理员功能 [${item.name}] 开发中`);
  };

  const getCardStyle = (index: number): React.CSSProperties => {
    const diff = (index - activeIndex + totalCards) % totalCards;
    
    let translateX = 0;
    let rotateZ = 0;
    let rotateY = 0;
    let zIndex = 50;
    let opacity = 1;
    let scale = 1;
    let blur = 0;

    if (diff === 0) {
      // Active card - Front and center
      translateX = 0;
      rotateZ = 0;
      rotateY = 0;
      zIndex = 100;
      opacity = 1;
      scale = 1;
      blur = 0;
    } else {
      // Stacked cards - Precise offsets to fit 5 layers within narrow mobile width
      // xOffset is cumulative to ensure distinct edges
      translateX = diff * 32; 
      rotateZ = diff * 6;    
      rotateY = diff * -10; 
      zIndex = 100 - diff;
      opacity = Math.max(0.4, 1 - (diff * 0.12)); 
      scale = 1 - (diff * 0.05);
      blur = diff * 0.3;
    }

    return {
      transform: `translateX(${translateX}px) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
      zIndex,
      opacity,
      filter: `blur(${blur}px)`,
      transition: 'all 0.6s cubic-bezier(0.25, 1, 0.5, 1)',
      transformOrigin: diff === 0 ? 'right top' : 'center left',
    };
  };

  return (
    <div className="h-full bg-[#02040a] overflow-hidden pb-32 flex flex-col relative">
      <style>{`
        .mockup-avatar {
          width: 72px;
          height: 72px;
          background: linear-gradient(135deg, #60a5fa 0%, #4f46e5 100%);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 14px;
          font-weight: 900;
          box-shadow: 0 8px 24px rgba(59, 130, 246, 0.3);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .mockup-username {
          color: white;
          font-size: 22px;
          font-weight: 900;
          letter-spacing: -0.02em;
        }
        .mockup-points-bar {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.08);
          height: 52px;
          border-radius: 26px;
          display: flex;
          align-items: center;
          padding: 4px;
          width: 100%;
          box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .mockup-share-btn {
          background: linear-gradient(90deg, #3b82f6 0%, #8b5cf6 100%);
          height: 44px;
          border-radius: 22px;
          padding: 0 24px;
          color: white;
          font-weight: 900;
          font-size: 13px;
          margin-left: auto;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 15px rgba(59, 130, 246, 0.4);
        }
        .fanned-deck-container {
          position: relative;
          flex: 1;
          margin-top: 15px;
          width: 100%;
          perspective: 2000px;
        }
        .card-layer-v-final {
          position: absolute;
          width: 72%;
          height: 480px;
          left: 10%;
          border-radius: 44px;
          padding: 36px 28px;
          box-shadow: 0 20px 60px -10px rgba(0,0,0,0.8);
          cursor: grab;
          transform-style: preserve-3d;
          backface-visibility: hidden;
        }
        .card-layer-v-final:active {
          cursor: grabbing;
        }
        .deck-item-v9 {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(12px);
          border-radius: 22px;
          padding: 16px;
          margin-bottom: 12px;
          color: white;
          border: 1px solid rgba(255,255,255,0.1);
          transition: all 0.3s ease;
        }
        .nebula-glow {
          position: absolute;
          border-radius: 50%;
          filter: blur(140px);
          pointer-events: none;
          z-index: 0;
          opacity: 0.3;
        }
      `}</style>

      {/* Decorative Background Glows */}
      <div className="nebula-glow top-[-5%] right-[-10%] w-[80%] h-[80%] bg-blue-600/10"></div>
      <div className="nebula-glow bottom-[-10%] left-[-10%] w-[70%] h-[70%] bg-purple-600/10"></div>

      {/* Header Info */}
      <div className="pt-10 px-10 flex items-center space-x-5 relative z-10">
        <div className="mockup-avatar overflow-hidden">
             {userInfo?.avatar ? (
                <img src={userInfo.avatar} alt="Avatar" className="w-full h-full object-cover" />
             ) : (
                userInfo?.nickname?.[0] || userInfo?.username?.[0] || 'CORE'
             )}
        </div>
        <div className="flex flex-col">
          <h2 className="mockup-username">{userInfo?.nickname || userInfo?.username || '系统用户'}</h2>
          <span className="text-[9px] font-black text-indigo-400/60 uppercase tracking-[0.2em]">
             {userInfo?.role ? `Role: ${userInfo.role}` : 'Active Node v4.2'}
          </span>
        </div>
        {isLoading ? (
            <div className="ml-auto w-10 h-10 rounded-2xl bg-white/5 animate-pulse"></div>
        ) : isLoggedIn ? (
            <button 
                onClick={() => setShowSettings(true)}
                className="ml-auto w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 active:scale-95 transition-transform"
            >
               <i className="fas fa-cog"></i>
            </button>
        ) : (
            <button 
                onClick={() => setShowLogin(true)}
                className="ml-auto px-5 h-10 rounded-2xl bg-blue-600 border border-blue-500/50 flex items-center justify-center text-white font-bold active:scale-95 transition-transform shadow-[0_0_15px_rgba(37,99,235,0.3)]"
            >
               <i className="fas fa-sign-in-alt mr-2"></i>
               <span>登录</span>
            </button>
        )}
      </div>

      {/* Points Bar */}
      <div className="px-10 mt-8 relative z-10">
        <div className="mockup-points-bar">
          <div className="flex items-center ml-5 space-x-3">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shadow-[0_0_10px_#fbbf24]"></div>
            <span className="text-white text-sm font-black tracking-tighter">
              {userInfo?.points?.toLocaleString() || 0} NEURAL PTS
            </span>
          </div>
          <button 
            onClick={() => {
                if (!isLoggedIn) setShowLogin(true);
                else setShowPointsModal(true);
            }}
            className="mockup-share-btn active:scale-95 transition-transform"
          >
            同步奖励
          </button>
        </div>
      </div>

      {/* Optimized 5-Card Fanned Deck */}
      <div 
        className="fanned-deck-container"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {/* Card 7: Post Audit (Admin Only) */}
        {getCardIndex('post_audit') !== -1 && (
          <div className="card-layer-v-final bg-gradient-to-br from-[#b91c1c] to-[#7f1d1d]" style={getCardStyle(getCardIndex('post_audit'))}>
            <div className="flex flex-col items-center mb-8">
              <h3 className="text-white text-xl font-black uppercase tracking-[0.3em]">文章审核</h3>
              <div className="w-8 h-1 bg-orange-400 rounded-full mt-4"></div>
            </div>
            <div className="space-y-4">
              {auditItems.map(item => (
                <div key={item.name} onClick={() => handleAdminItemClick(item)} className="deck-item-v9 flex items-center justify-between group active:scale-95">
                  <div className="flex items-center space-x-4">
                    <div className="w-8 h-8 flex items-center justify-center">
                      <i className={`fas ${item.icon} text-lg ${item.color}`}></i>
                    </div>
                    <span className="font-bold text-sm">{item.name}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {item.count !== undefined && (
                      <span className="bg-white/20 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                        {item.count}
                      </span>
                    )}
                    <i className="fas fa-chevron-right text-[10px] opacity-30"></i>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-auto py-3 text-center border-t border-white/10">
               <p className="text-[9px] font-black text-white/40 tracking-widest uppercase">Content Safety System</p>
            </div>
          </div>
        )}

        {/* Card 6: Member Management (Admin Only) */}
        {getCardIndex('member_mgmt') !== -1 && (
          <div className="card-layer-v-final bg-gradient-to-br from-[#1e293b] to-[#0f172a]" style={getCardStyle(getCardIndex('member_mgmt'))}>
            <div className="flex flex-col items-center mb-8">
              <h3 className="text-white text-xl font-black uppercase tracking-[0.3em]">会员管理</h3>
              <div className="w-8 h-1 bg-yellow-500/50 rounded-full mt-4"></div>
            </div>
            <div className="space-y-4">
              {adminItems.map(item => (
                <div key={item.name} onClick={() => handleAdminItemClick(item)} className="deck-item-v9 flex items-center justify-between group active:scale-95">
                  <div className="flex items-center space-x-4">
                    <div className="w-8 h-8 flex items-center justify-center">
                      <i className={`fas ${item.icon} text-lg ${item.color}`}></i>
                    </div>
                    <span className="font-bold text-sm">{item.name}</span>
                  </div>
                  <i className="fas fa-chevron-right text-[10px] opacity-30"></i>
                </div>
              ))}
            </div>
            <div className="mt-auto py-3 text-center border-t border-white/10">
               <p className="text-[9px] font-black text-amber-500/60 tracking-widest uppercase">Admin Privileges Active</p>
            </div>
          </div>
        )}

        {/* Card 5: Social Space (Amber/Orange Theme) */}
        {getCardIndex('social_space') !== -1 && (
        <div className="card-layer-v-final bg-gradient-to-br from-[#f39c12] to-[#d35400]" style={getCardStyle(getCardIndex('social_space'))}>
          <div className="flex flex-col items-center mb-8">
            <h3 className="text-white text-xl font-black uppercase tracking-[0.3em]">社交空间</h3>
            <div className="w-8 h-1 bg-white/20 rounded-full mt-4"></div>
          </div>
          <div className="space-y-4">
             <div className="deck-item-v9 flex items-center space-x-4">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <i className="fas fa-users"></i>
                </div>
                <div className="flex-1">
                  <p className="text-[11px] font-black uppercase tracking-widest">好友申请</p>
                  <p className="text-[9px] opacity-60">您有 3 条新的同步请求</p>
                </div>
             </div>
             <div className="deck-item-v9 flex items-center space-x-4">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <i className="fas fa-rss"></i>
                </div>
                <div className="flex-1">
                  <p className="text-[11px] font-black uppercase tracking-widest">动态广场</p>
                  <p className="text-[9px] opacity-60">查看好友最近在阅读什么</p>
                </div>
             </div>
          </div>
          <div className="mt-10 py-4 rounded-3xl bg-black/10 border border-white/5 text-center">
             <p className="text-[8px] text-white/40 font-black uppercase tracking-[0.4em]">Community Uplink Active</p>
          </div>
        </div>
        )}

        {/* Card 4: Data Insights (Blue Theme) */}
        {getCardIndex('data_insight') !== -1 && (
        <div className="card-layer-v-final bg-gradient-to-br from-[#3498db] to-[#2980b9]" style={getCardStyle(getCardIndex('data_insight'))}>
          <div className="flex flex-col items-center mb-8">
            <h3 className="text-white text-xl font-black uppercase tracking-[0.3em]">数据洞察</h3>
            <div className="w-8 h-1 bg-white/20 rounded-full mt-4"></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
             {insightItems.map(item => (
               <div key={item.label} className="deck-item-v9 flex flex-col items-center justify-center py-6">
                 <p className="text-[8px] font-black uppercase tracking-widest opacity-40 mb-1">{item.label}</p>
                 <div className="flex items-baseline space-x-1">
                   <p className="text-2xl font-black">{item.value}</p>
                   <p className="text-[8px] font-bold opacity-60">{item.unit}</p>
                 </div>
               </div>
             ))}
          </div>
          <div className="mt-auto py-3 text-center border-t border-white/10">
             <p className="text-[9px] font-black text-white/30 tracking-widest uppercase italic">Realtime Node Syncing...</p>
          </div>
        </div>
        )}

        {/* Card 3: Service Center (Purple Theme) */}
        {getCardIndex('service_center') !== -1 && (
        <div className="card-layer-v-final bg-gradient-to-br from-[#8e44ad] to-[#6c3483]" style={getCardStyle(getCardIndex('service_center'))}>
          <div className="flex flex-col items-center mb-8">
            <h3 className="text-white text-xl font-black uppercase tracking-[0.3em]">服务中心</h3>
            <div className="w-8 h-1 bg-white/20 rounded-full mt-4"></div>
          </div>
          <div className="space-y-4">
            {dailyItems.map(item => (
              <div key={item.name} onClick={() => handleServiceClick(item)} className="deck-item-v9 flex items-center justify-between group active:scale-95">
                <div className="flex items-center space-x-4">
                  <div className="w-8 h-8 flex items-center justify-center">
                    <i className={`fas ${item.icon} text-lg ${item.color}`}></i>
                  </div>
                  <span className="font-bold text-sm">{item.name}</span>
                </div>
                <i className="fas fa-chevron-right text-[10px] opacity-30"></i>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* Card 2: Management Panel (Green Theme) */}
        {getCardIndex('post_mgmt') !== -1 && (
        <div className="card-layer-v-final bg-gradient-to-br from-[#00a870] to-[#007a51] flex flex-col" style={getCardStyle(getCardIndex('post_mgmt'))}>
          <div className="flex items-center justify-between mb-8 flex-shrink-0 relative">
             <div className="w-10"></div>
             <div className="flex flex-col items-center">
                <h3 className="text-white text-xl font-black uppercase tracking-[0.3em]">文章管理</h3>
                <div className="w-8 h-1 bg-white/20 rounded-full mt-4"></div>
             </div>
             <button 
                onClick={() => {
                   if (!isLoggedIn) setShowLogin(true);
                   else {
                      setEditingPost(null);
                      setShowCreatePost(true);
                   }
                }}
                className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 active:scale-95 transition-all"
             >
                <i className="fas fa-plus"></i>
             </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1 min-h-0 space-y-3 custom-card-scrollbar">
             {!isLoggedIn ? (
               <div className="flex flex-col items-center justify-center h-full text-white/60 space-y-4">
                 <i className="fas fa-lock text-4xl"></i>
                 <p className="text-sm font-bold">请先登录以管理文章</p>
                 <button 
                   onClick={() => setShowLogin(true)}
                   className="px-6 py-2 bg-white/20 rounded-full text-xs font-black uppercase tracking-widest hover:bg-white/30 transition-colors"
                 >
                   立即登录
                 </button>
               </div>
             ) : myArticles.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-white/60 space-y-2">
                  <i className="fas fa-file-circle-xmark text-3xl opacity-50"></i>
                  <p className="text-xs">暂无文章，点击右上角发布</p>
                </div>
             ) : (
                myArticles.map(post => (
                  <div key={post.id} className="deck-item-v9 flex items-center justify-between group active:scale-[0.98] transition-all">
                     <div className="flex-1 min-w-0 mr-2">
                        <div className="flex items-center gap-2 mb-1">
                           {post.isTop && <span className="text-[9px] bg-yellow-500/80 px-1.5 py-0.5 rounded text-black font-black">TOP</span>}
                           <p className="text-sm font-black line-clamp-1 tracking-tight">{post.title}</p>
                        </div>
                        <div className="flex items-center space-x-2 opacity-60">
                           <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${
                             post.status === 'published' ? 'bg-green-500/30 text-green-200' : 'bg-yellow-500/30 text-yellow-200'
                           }`}>
                             {post.status === 'published' ? '已发布' : '审核中'}
                           </span>
                           <span className="text-[9px]">{new Date(post.createdAt).toLocaleDateString()}</span>
                        </div>
                     </div>
                     <div className="flex items-center space-x-1">
                        <button 
                          onClick={(e) => handleEditPost(e, post)}
                          className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-300 hover:bg-blue-500 hover:text-white flex items-center justify-center transition-colors"
                        >
                          <i className="fas fa-pen text-xs"></i>
                        </button>
                        <button 
                          onClick={(e) => handlePinPost(e, post)}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                            post.isTop ? 'bg-yellow-500 text-white' : 'bg-white/10 text-white/40 hover:bg-yellow-500/20 hover:text-yellow-300'
                          }`}
                        >
                          <i className="fas fa-thumbtack text-xs"></i>
                        </button>
                        <button 
                          onClick={(e) => handleDeletePost(e, post)}
                          className="w-8 h-8 rounded-full bg-red-500/20 text-red-300 hover:bg-red-500 hover:text-white flex items-center justify-center transition-colors"
                        >
                          <i className="fas fa-trash text-xs"></i>
                        </button>
                     </div>
                  </div>
                ))
             )}
          </div>
        </div>
        )}

        {/* Card 1: Recent History (Pink Theme) */}
        {getCardIndex('recent_history') !== -1 && (
        <div className="card-layer-v-final bg-gradient-to-br from-[#ff2d55] to-[#d61a44] flex flex-col" style={getCardStyle(getCardIndex('recent_history'))}>
          <div className="flex flex-col items-center mb-8 flex-shrink-0">
            <h3 className="text-white text-xl font-black uppercase tracking-[0.3em]">最近记录</h3>
            <div className="w-8 h-1 bg-white/20 rounded-full mt-4"></div>
          </div>
          <div className="space-y-3 overflow-y-auto flex-1 pr-1 min-h-0">
            {recentHistory.slice(0, 20).map((article, i) => (
              <div 
                key={i} 
                onClick={() => onArticleSelect?.(article, recentHistory)}
                className="deck-item-v9 group active:scale-95 cursor-pointer flex-shrink-0"
              >
                <p className="text-sm font-black line-clamp-1 mb-1 tracking-tight">{article.title}</p>
                <div className="flex justify-between items-center opacity-60">
                   <span className="text-[8px] font-black uppercase tracking-widest">Node: {article.id}</span>
                   <span className="text-[9px] font-bold">{article.author || 'System'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}
      </div>

      {showLogin && (
        <LoginModal 
          onClose={() => setShowLogin(false)}
          onSuccess={(user) => {
            if (user) {
                setIsLoggedIn(true);
                setUserInfo(user);
            }
            setShowLogin(false);
            fetchUserProfile();
          }}
        />
      )}

      {showCreatePost && (
        <CreatePostModal
          onClose={() => {
              setShowCreatePost(false);
              setEditingPost(null);
          }}
          post={editingPost}
          onSuccess={(post) => {
            setShowCreatePost(false);
            setEditingPost(null);
            alert(editingPost ? '更新成功' : '发布成功！审核通过后将展示在动态广场。');
            
            // Refresh list
            if (isAdmin) {
                api.getAdminPosts().then(posts => setMyArticles(posts));
            } else {
                api.getUserPosts().then(posts => setMyArticles(posts));
            }
            
            if (!editingPost) {
               setStats(prev => ({ ...prev, totalCreated: prev.totalCreated + 1 }));
            }
          }}
        />
      )}

      {showSettings && (
          <SettingsModal 
            onClose={() => setShowSettings(false)}
            userInfo={userInfo}
            onLogout={handleLogout}
            onRefreshProfile={fetchUserProfile}
          />
      )}

      {showAuditModal && (
          <AuditModal 
              onClose={() => setShowAuditModal(false)} 
              onUpdateStats={fetchAuditStats}
          />
      )}

      {showUserList && (
          <UserListModal 
              onClose={() => setShowUserList(false)}
          />
      )}

      {showPointsModal && (
          <PointsModal 
              onClose={() => setShowPointsModal(false)}
              onUpdate={fetchUserProfile}
              onNavigate={onNavigate}
          />
      )}

      {/* Navigation Indicators - Persistent at the bottom as requested */}
      <div className="absolute bottom-20 left-0 right-0 px-10 z-30 flex flex-col items-start pb-2">
        <div className="flex items-center justify-start w-full">
           <div className="flex space-x-3">
             {[...Array(totalCards)].map((_, i) => (
               <button 
                 key={i}
                 onClick={() => setActiveIndex(i)}
                 className={`h-1.5 rounded-full transition-all duration-500 ${
                   activeIndex === i ? 'w-10 bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'w-1.5 bg-white/10'
                 }`}
               ></button>
             ))}
           </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
