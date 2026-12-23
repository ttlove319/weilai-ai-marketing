import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ViewType } from '../types';

interface PointsModalProps {
  onClose: () => void;
  onUpdate: () => void; // Callback to refresh profile stats
  onNavigate?: (view: any, params?: any) => void;
}

const PointsModal: React.FC<PointsModalProps> = ({ onClose, onUpdate, onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/app/points/status', {
         headers: { 'Authorization': `Bearer ${api.getToken()}` }
      });
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleClaim = async (type: 'CHECKIN' | 'SHARE') => {
    if (claiming) return;
    setClaiming(true);
    try {
      const res = await fetch('/api/app/points/claim', {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${api.getToken()}` 
        },
        body: JSON.stringify({ type })
      });
      const json = await res.json();
      if (json.success) {
        alert(type === 'CHECKIN' ? '签到成功 +10分' : '分享成功 +10分');
        fetchStatus();
        onUpdate();
      } else {
        alert(json.error || '领取失败');
      }
    } catch (e) {
      alert('网络错误');
    } finally {
      setClaiming(false);
    }
  };

  if (!data) return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-6 animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-[#0f172a] border border-white/10 rounded-[32px] overflow-hidden flex flex-col max-h-[85vh] shadow-2xl relative">
        
        {/* Header */}
        <div className="p-6 bg-gradient-to-br from-indigo-600 to-purple-700 relative overflow-hidden flex-shrink-0">
           <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
           <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/20 text-white flex items-center justify-center active:scale-95 z-20">
             <i className="fas fa-times"></i>
           </button>
           
           <div className="text-center relative z-10">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest mb-2">My Neural Points</p>
              <h2 className="text-4xl font-black text-white tracking-tighter">{data.totalPoints.toLocaleString()}</h2>
              <div className="mt-4 flex justify-center">
                 <button 
                   onClick={() => !data.daily.isCheckedIn && handleClaim('CHECKIN')}
                   disabled={data.daily.isCheckedIn}
                   className={`px-6 py-2 rounded-full font-bold text-sm flex items-center space-x-2 transition-all active:scale-95 ${
                      data.daily.isCheckedIn 
                      ? 'bg-white/20 text-white/60 cursor-not-allowed' 
                      : 'bg-amber-400 text-black shadow-lg shadow-amber-400/30'
                   }`}
                 >
                    <i className="fas fa-calendar-check"></i>
                    <span>{data.daily.isCheckedIn ? '今日已签到' : '立即签到 +10'}</span>
                 </button>
              </div>
           </div>
        </div>

        {/* Tasks */}
        <div className="p-6 space-y-4 overflow-y-auto custom-card-scrollbar flex-1 min-h-0">
           <h3 className="text-white/40 text-[10px] font-black uppercase tracking-widest">Daily Tasks</h3>
           
           {/* Share Task */}
           <div className="bg-white/5 rounded-2xl p-4 border border-white/5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                 <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                    <i className="fas fa-share-nodes"></i>
                 </div>
                 <div>
                    <p className="text-white font-bold text-sm">分享文章</p>
                    <p className="text-white/40 text-xs">进度: {data.daily.shareCount}/{data.daily.shareLimit}</p>
                 </div>
              </div>
              <button 
                 onClick={() => {
                     onClose();
                     if (onNavigate) {
                         onNavigate(ViewType.ARTICLES); 
                     } else {
                         alert('请前往文章列表，点击文章详情页的分享按钮');
                     }
                 }}
                 disabled={data.daily.shareCount >= data.daily.shareLimit}
                 className={`px-4 py-1.5 rounded-xl text-xs font-bold active:scale-95 transition-colors ${
                     data.daily.shareCount >= data.daily.shareLimit 
                     ? 'bg-white/5 text-white/20' 
                     : 'bg-white/10 text-white hover:bg-white/20'
                 }`}
              >
                 {data.daily.shareCount >= data.daily.shareLimit ? '已完成' : '去分享'}
              </button>
           </div>

           {/* Invite Task */}
           <div className="bg-white/5 rounded-2xl p-4 border border-white/5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                 <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400">
                    <i className="fas fa-user-plus"></i>
                 </div>
                 <div>
                    <p className="text-white font-bold text-sm">邀请好友</p>
                    <p className="text-white/40 text-xs">进度: {data.daily.inviteCount}/{data.daily.inviteLimit}</p>
                 </div>
              </div>
              <div className="text-right">
                 <span className="text-amber-400 font-black text-xs">+50/人</span>
              </div>
           </div>

           <h3 className="text-white/40 text-[10px] font-black uppercase tracking-widest mt-6">History</h3>
           <div className="space-y-3">
              {data.history.map((record: any) => (
                 <div key={record.id} className="flex justify-between items-center text-sm">
                    <div className="flex flex-col">
                       <span className="text-white/80 font-medium">{record.description || record.type}</span>
                       <span className="text-white/30 text-[10px]">{new Date(record.createdAt).toLocaleDateString()}</span>
                    </div>
                    <span className="text-green-400 font-black">+{record.amount}</span>
                 </div>
              ))}
              {data.history.length === 0 && (
                 <p className="text-center text-white/20 text-xs py-4">暂无记录</p>
              )}
           </div>
        </div>

      </div>
    </div>
  );
};

export default PointsModal;
