import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface AuditModalProps {
  onClose: () => void;
  onUpdateStats?: () => void;
  initialStatus?: 'pending' | 'rejected' | 'published';
}

const AuditModal: React.FC<AuditModalProps> = ({ onClose, onUpdateStats, initialStatus = 'pending' }) => {
  const [currentStatus, setCurrentStatus] = useState<'pending' | 'rejected' | 'published'>(initialStatus);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchPosts();
  }, [currentStatus]);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      // Direct fetch to admin API since we don't have a specific wrapper yet
      const token = api.getToken();
      const res = await fetch(`/api/admin/posts?status=${currentStatus}&limit=100`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (data.posts) {
        setPosts(data.posts);
      }
    } catch (e) {
      console.error('Fetch posts failed:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleAudit = async (status: 'published' | 'rejected' | 'delete') => {
    if (!selectedPost) return;
    
    if (status === 'delete') {
      if (!confirm('确定要删除这篇文章吗？此操作不可恢复。')) return;
      
      setProcessing(true);
      try {
        const token = api.getToken();
        const res = await fetch(`/api/admin/posts/${selectedPost.id}`, {
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });

        if (res.ok) {
           setPosts(prev => prev.filter(p => p.id !== selectedPost.id));
           setSelectedPost(null);
           alert('已删除');
           if (onUpdateStats) onUpdateStats();
        } else {
           alert('删除失败');
        }
      } catch(e) { alert('网络错误'); } 
      finally { setProcessing(false); }
      return;
    }
    
    if (status === 'rejected' && !confirm('确定要驳回这篇文章吗？')) {
      return;
    }

    setProcessing(true);
    try {
      const token = api.getToken();
      const res = await fetch(`/api/admin/posts/${selectedPost.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status })
      });

      if (res.ok) {
        // Remove from list
        setPosts(prev => prev.filter(p => p.id !== selectedPost.id));
        setSelectedPost(null);
        
        let msg = '操作成功';
        if (status === 'published') msg = '已通过审核';
        if (status === 'rejected') msg = '已驳回';
        
        alert(msg);
        if (onUpdateStats) onUpdateStats();
      } else {
        alert('操作失败');
      }
    } catch (e) {
      alert('网络错误');
    } finally {
      setProcessing(false);
    }
  };

  const tabs = [
    { id: 'pending', label: '待审核' },
    { id: 'rejected', label: '已驳回' },
    { id: 'published', label: '已发布' }
  ];

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
       <div className="w-full max-w-sm bg-[#1a1d24] border border-white/10 rounded-3xl overflow-hidden animate-slide-up shadow-2xl flex flex-col h-[80vh]">
          {/* Header */}
          <div className="flex flex-col border-b border-white/10 bg-[#1a1d24] shrink-0">
              <div className="flex justify-between items-center px-6 py-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    {selectedPost && (
                        <button onClick={() => setSelectedPost(null)} className="mr-2 text-white/60 hover:text-white">
                            <i className="fas fa-arrow-left"></i>
                        </button>
                    )}
                    {selectedPost ? '文章详情' : '文章审核'}
                </h3>
                <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white/60">
                    <i className="fas fa-times"></i>
                </button>
              </div>
              
              {!selectedPost && (
                  <div className="flex px-6 pb-2 gap-4">
                      {tabs.map(tab => (
                          <button
                            key={tab.id}
                            onClick={() => setCurrentStatus(tab.id as any)}
                            className={`pb-2 text-sm font-bold border-b-2 transition-colors ${
                                currentStatus === tab.id 
                                ? 'text-blue-400 border-blue-400' 
                                : 'text-white/40 border-transparent hover:text-white/60'
                            }`}
                          >
                              {tab.label}
                          </button>
                      ))}
                  </div>
              )}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#0f1115]">
            {loading ? (
                <div className="flex flex-col items-center justify-center h-full text-white/40 space-y-4">
                    <i className="fas fa-spinner fa-spin text-2xl"></i>
                    <p className="text-xs">加载数据中...</p>
                </div>
            ) : selectedPost ? (
                <div className="p-6 space-y-6">
                    {/* Post Detail */}
                    <div className="space-y-4">
                        <h2 className="text-xl font-bold text-white leading-tight">{selectedPost.title}</h2>
                        <div className="flex items-center gap-3 text-xs text-white/40 border-b border-white/10 pb-4">
                             <div className="flex items-center gap-1.5">
                                 <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px]">
                                     {selectedPost.user?.nickname?.[0] || 'U'}
                                 </div>
                                 <span>{selectedPost.user?.nickname || selectedPost.user?.username || 'Unknown'}</span>
                             </div>
                             <span>•</span>
                             <span>{new Date(selectedPost.createdAt).toLocaleString()}</span>
                        </div>
                        
                        {selectedPost.coverImage && (
                            <div className="w-full h-48 rounded-xl overflow-hidden bg-black/20">
                                <img src={selectedPost.coverImage} className="w-full h-full object-cover" alt="Cover" />
                            </div>
                        )}

                        <div className="prose prose-invert prose-sm max-w-none text-white/80 leading-relaxed whitespace-pre-wrap">
                            {selectedPost.content}
                        </div>
                    </div>
                </div>
            ) : posts.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-white/40 space-y-4">
                    <i className="fas fa-check-circle text-4xl text-green-500/20"></i>
                    <p className="text-sm">暂无待审核内容</p>
                </div>
            ) : (
                <div className="p-4 space-y-3">
                    {posts.map(post => (
                        <div 
                            key={post.id} 
                            onClick={() => setSelectedPost(post)}
                            className="bg-white/5 border border-white/5 rounded-2xl p-4 active:scale-[0.98] transition-all cursor-pointer hover:bg-white/10"
                        >
                            <div className="flex justify-between items-start gap-4">
                                <div className="flex-1 min-w-0">
                                    <h4 className="text-white font-bold text-sm line-clamp-2 mb-2">{post.title}</h4>
                                    <div className="flex items-center gap-2 text-[10px] text-white/40">
                                        <span className="bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">
                                            {post.user?.nickname || 'User'}
                                        </span>
                                        <span>{new Date(post.createdAt).toLocaleDateString()}</span>
                                    </div>
                                </div>
                                <i className="fas fa-chevron-right text-white/20 text-xs mt-1"></i>
                            </div>
                        </div>
                    ))}
                </div>
            )}
          </div>

          {/* Footer Actions (Only in Detail View) */}
          {selectedPost && (
              <div className="p-4 border-t border-white/10 bg-[#1a1d24] flex gap-3">
                  {currentStatus === 'pending' && (
                  <>
                    <button 
                        onClick={() => handleAudit('rejected')}
                        disabled={processing}
                        className="flex-1 py-3 rounded-xl bg-red-500/10 text-red-500 font-bold text-sm hover:bg-red-500/20 disabled:opacity-50"
                    >
                        驳回
                    </button>
                    <button 
                        onClick={() => handleAudit('published')}
                        disabled={processing}
                        className="flex-1 py-3 rounded-xl bg-green-500 text-white font-bold text-sm hover:bg-green-600 shadow-lg shadow-green-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {processing && <i className="fas fa-spinner fa-spin"></i>}
                        通过审核
                    </button>
                  </>
                  )}
                  
                  {currentStatus === 'rejected' && (
                  <>
                    <button 
                        onClick={() => handleAudit('delete')}
                        disabled={processing}
                        className="flex-1 py-3 rounded-xl bg-red-500/10 text-red-500 font-bold text-sm hover:bg-red-500/20 disabled:opacity-50"
                    >
                        <i className="fas fa-trash mr-1"></i> 删除
                    </button>
                    <button 
                        onClick={() => handleAudit('published')}
                        disabled={processing}
                        className="flex-1 py-3 rounded-xl bg-blue-500 text-white font-bold text-sm hover:bg-blue-600 shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {processing && <i className="fas fa-spinner fa-spin"></i>}
                        重新通过
                    </button>
                  </>
                  )}
                  
                  {currentStatus === 'published' && (
                  <>
                     <button 
                        onClick={() => handleAudit('rejected')}
                        disabled={processing}
                        className="flex-1 py-3 rounded-xl bg-orange-500/10 text-orange-500 font-bold text-sm hover:bg-orange-500/20 disabled:opacity-50"
                    >
                        下架(驳回)
                    </button>
                     <button 
                        onClick={() => handleAudit('delete')}
                        disabled={processing}
                        className="flex-1 py-3 rounded-xl bg-red-500/10 text-red-500 font-bold text-sm hover:bg-red-500/20 disabled:opacity-50"
                    >
                        <i className="fas fa-trash mr-1"></i> 删除
                    </button>
                  </>
                  )}
              </div>
          )}
       </div>
    </div>
  );
};

export default AuditModal;
