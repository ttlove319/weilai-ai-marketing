import React, { useState, useEffect } from 'react';
import { ViewType } from '../types';
import { api } from '../services/api';

interface NotificationsProps {
  onBack: () => void;
}

interface NotificationItem {
  id: string;
  type: 'system' | 'friend' | 'activity' | 'security';
  title: string;
  content: string;
  time: string; // or createdAt
  isRead: boolean;
  icon?: string;
  color?: string;
}

const Notifications: React.FC<NotificationsProps> = ({ onBack }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    const fetchNotifications = async () => {
      const data = await api.getNotifications();
      if (data && Array.isArray(data)) {
        // Map data to display format
        const formatted = data.map((n: any) => ({
           id: n.id,
           type: n.type,
           title: n.title,
           content: n.content,
           time: new Date(n.createdAt).toLocaleDateString(),
           isRead: n.isRead,
           icon: getIconForType(n.type),
           color: getColorForType(n.type)
        }));
        setNotifications(formatted);
      }
    };
    fetchNotifications();
  }, []);

  const getIconForType = (type: string) => {
    switch (type) {
      case 'system': return 'fa-microchip';
      case 'friend': return 'fa-user-plus';
      case 'activity': return 'fa-medal';
      case 'security': return 'fa-shield-alt';
      default: return 'fa-bell';
    }
  };

  const getColorForType = (type: string) => {
     switch (type) {
      case 'system': return 'text-blue-400';
      case 'friend': return 'text-green-400';
      case 'activity': return 'text-amber-400';
      case 'security': return 'text-red-400';
      default: return 'text-white';
    }
  };

  const markAsRead = async (id: string) => {
    setNotifications(prev => prev.map(n => 
      n.id === id ? { ...n, isRead: true } : n
    ));
    await api.markNotificationRead(id);
  };

  const markAllAsRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    await api.markNotificationRead(undefined, true);
  };

  return (
    <div className="h-full bg-[#02040a] flex flex-col relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[20%] w-[60%] h-[60%] bg-blue-600/10 blur-[100px] rounded-full"></div>
        <div className="absolute bottom-[10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 blur-[80px] rounded-full"></div>
      </div>

      {/* Header */}
      <div className="relative z-10 pt-10 pb-6 px-6 flex items-center justify-between bg-[#02040a]/80 backdrop-blur-xl border-b border-white/5">
        <div className="flex items-center space-x-4">
          <button 
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:text-white active:scale-95 transition-all"
          >
            <i className="fas fa-chevron-left"></i>
          </button>
          <div>
            <h2 className="text-xl font-black text-white tracking-widest uppercase">消息中心</h2>
            <span className="text-[10px] text-blue-400 font-bold tracking-widest uppercase opacity-80">System Notifications</span>
          </div>
        </div>
        <button 
          onClick={markAllAsRead}
          className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 active:scale-95 transition-all"
        >
          <i className="fas fa-check-double"></i>
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 relative z-10">
        {notifications.map((item, index) => (
          <div 
            key={item.id}
            onClick={() => markAsRead(item.id)}
            className={`relative p-5 rounded-3xl border transition-all duration-300 active:scale-[0.98] ${
              item.isRead 
                ? 'bg-white/[0.02] border-white/5 opacity-60' 
                : 'bg-white/[0.08] border-white/10 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)]'
            }`}
            style={{ animation: `slide-up 0.5s ease-out ${index * 0.1}s backwards` }}
          >
            {!item.isRead && (
              <div className="absolute top-5 right-5 w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_10px_#3b82f6] animate-pulse"></div>
            )}
            
            <div className="flex items-start space-x-4">
              <div className={`w-12 h-12 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-center shrink-0 ${item.color}`}>
                <i className={`fas ${item.icon} text-lg`}></i>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-1">
                  <h3 className={`text-sm font-black tracking-tight ${item.isRead ? 'text-white/60' : 'text-white'}`}>
                    {item.title}
                  </h3>
                  <span className="text-[10px] font-bold text-white/30 whitespace-nowrap ml-2">{item.time}</span>
                </div>
                <p className="text-xs text-white/50 leading-relaxed font-medium line-clamp-2">
                  {item.content}
                </p>
              </div>
            </div>
          </div>
        ))}

        <div className="py-8 text-center">
          <p className="text-[10px] text-white/20 uppercase tracking-[0.5em] font-black">End of Stream</p>
        </div>
      </div>

      <style>{`
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default Notifications;
