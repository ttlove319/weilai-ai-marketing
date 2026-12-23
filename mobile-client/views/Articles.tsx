
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Article, Category } from '../types';
import { CATEGORIES } from '../constants';
import { api } from '../services/api';

interface ArticlesProps {
  onArticleSelect: (article: Article, articles?: Article[]) => void;
  filterType?: 'all' | 'favorites' | 'shares';
}

const Articles: React.FC<ArticlesProps> = ({ onArticleSelect, filterType = 'all' }) => {
  const [selectedMainCat, setSelectedMainCat] = useState<Category>(CATEGORIES[0]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string>('');

  // Pagination State
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const loaderRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  // Search State
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [searchInputValue, setSearchInputValue] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchExpanded && inputRef.current) {
        setTimeout(() => {
            inputRef.current?.focus();
        }, 100);
    }
  }, [isSearchExpanded]);

  useEffect(() => {
    api.getHotTags().then(setTags);
  }, []);

  const fetchArticles = useCallback(async (pageNum: number, signal?: AbortSignal) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);

    try {
      let data: Article[] = [];
      let rawData: any[] = [];

      if (filterType === 'favorites') {
        rawData = await api.getFavorites();
        data = rawData.map((item: any) => ({
          id: item.articleId || item.id,
          title: item.title,
          content: '',
          category: 'favorites',
          author: 'Saved',
          cover: item.cover,
          publishedAt: item.createdAt,
          summary: ''
        }));
        setHasMore(false); // Favorites are not paginated currently
      } else if (filterType === 'shares') {
        const res = await fetch('/api/app/user/shares', {
            headers: { 'Authorization': `Bearer ${api.getToken()}` },
            signal
        });
        if (res.ok) {
            rawData = await res.json();
            data = Array.isArray(rawData) ? rawData.map((item: any) => ({
                ...item,
                author: 'Shared'
            })) : [];
        }
        setHasMore(false); // Shares are not paginated currently
      } else {
        // Standard categories with pagination
        if (selectedMainCat.id === 'updates') {
          data = await api.getUpdates(pageNum, 20, selectedTag, activeQuery, signal);
        } else if (selectedMainCat.id === 'thoughts') {
          data = await api.getThoughts(pageNum, 20, selectedTag, activeQuery, signal);
        } else {
          data = await api.getHotArticles(pageNum, 20, selectedTag, selectedMainCat.id, activeQuery, signal);
        }
        
        if (data.length < 20) {
            setHasMore(false);
        }
      }

      if (signal?.aborted) return;

      const mappedArticles: Article[] = data.map((item: any) => {
        let id = item.id;
        
        if (filterType === 'favorites') {
           if (item.articleId) id = item.articleId;
        } else if (filterType !== 'shares') {
           const prefix = selectedMainCat.id === 'updates' ? 'update' : 
                          selectedMainCat.id === 'thoughts' ? 'thought' : 'hot';
           if (item.id && !String(item.id).startsWith(prefix)) {
               id = `${prefix}-${item.id}`;
           }
        }

        return {
          id: id || Math.random().toString(),
          title: item.title || '无标题',
          author: item.author || '未知作者',
          views: item.views || Math.floor(Math.random() * 10000),
          content: item.content || item.summary || '',
          cover: item.coverImage || item.cover || `https://picsum.photos/seed/${item.id}/800/600`,
          category: selectedMainCat.name,
          categoryId: item.categoryId || (selectedMainCat.id !== 'all' ? selectedMainCat.id : undefined),
          authorAvatar: item.authorAvatar,
          date: item.publishedAt || item.date || item.createdAt,
          summary: item.summary
        };
      });

      setArticles(prev => {
          if (pageNum === 1) return mappedArticles;
          // Filter duplicates
          const existingIds = new Set(prev.map(a => a.id));
          const uniqueNew = mappedArticles.filter(a => !existingIds.has(a.id));
          return [...prev, ...uniqueNew];
      });

    } catch (error: any) {
      if (error.name !== 'AbortError') {
        console.error("Failed to fetch articles", error);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        loadingRef.current = false;
      }
    }
  }, [filterType, selectedMainCat, selectedTag, activeQuery]);

  // Reset and fetch when filters change
  useEffect(() => {
    setPage(1);
    setHasMore(true);
    setArticles([]); // Clear list to show loading state
    
    const controller = new AbortController();
    fetchArticles(1, controller.signal);
    
    return () => controller.abort();
  }, [selectedMainCat, refreshKey, selectedTag, filterType, activeQuery, fetchArticles]);

  // Fetch more when page increases
  useEffect(() => {
      if (page > 1) {
          const controller = new AbortController();
          fetchArticles(page, controller.signal);
          return () => controller.abort();
      }
  }, [page, fetchArticles]);

  // Intersection Observer
  useEffect(() => {
      const observer = new IntersectionObserver(
          (entries) => {
              if (entries[0].isIntersecting && hasMore && !loading && !loadingRef.current) {
                  setPage(prev => prev + 1);
              }
          },
          { threshold: 0.1, rootMargin: '100px' }
      );

      if (loaderRef.current) {
          observer.observe(loaderRef.current);
      }

      return () => observer.disconnect();
  }, [hasMore, loading]);

  return (
    <div className="h-full bg-gradient-to-br from-[#0f172a] via-[#08090a] to-[#1e1b4b] overflow-hidden relative">
      {/* Enhanced Dynamic Mesh Background Overlay */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-5%] left-[-5%] w-[60%] h-[60%] bg-blue-500/20 blur-[130px] rounded-full animate-pulse"></div>
        <div className="absolute bottom-[5%] right-[-10%] w-[50%] h-[50%] bg-purple-600/20 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '3s' }}></div>
        <div className="absolute top-[25%] right-[5%] w-[40%] h-[40%] bg-indigo-500/10 blur-[90px] rounded-full"></div>
        <div className="absolute inset-0 opacity-[0.03] mix-blend-overlay bg-[url('data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/200/svg\'%3E%3Cfilter id=\'noiseFilter\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.65\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noiseFilter)\' opacity=\'1\' /%3E%3C/svg%3E')]"></div>
      </div>

      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .glass-card {
          background: rgba(255, 255, 255, 0.04);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6);
        }
        .glow-text {
          text-shadow: 0 0 15px rgba(59, 130, 246, 0.7);
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(24px); filter: blur(8px); }
          to { opacity: 1; transform: translateY(0); filter: blur(0); }
        }
        .animate-slide-up {
          animation: slide-up 1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {/* Main Scrollable Container */}
      <div className="h-full overflow-y-auto hide-scrollbar pb-32">
        {/* Floating Futuristic Header - ADDED SLIDE UP ANIMATION */}
        <div className="pt-4 pb-2 px-6 z-30 animate-slide-up">
          <div className="flex justify-between items-center mb-1 relative min-h-[40px]">
            <div className={`flex items-center space-x-3 transition-all duration-500 ease-in-out overflow-hidden whitespace-nowrap ${isSearchExpanded ? 'w-0 opacity-0 pointer-events-none' : 'w-auto opacity-100'}`}>
              <h2 className="text-3xl font-black text-white tracking-tighter">
                {filterType === 'favorites' ? '我的' : filterType === 'shares' ? '我的' : '探索'}
                <span className="text-blue-500">{filterType === 'favorites' ? '收藏' : filterType === 'shares' ? '分享' : '空间'}</span>
              </h2>
              <div className="flex items-center space-x-1.5 opacity-70">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping"></div>
                <span className="text-[8px] font-black text-blue-400 uppercase tracking-[0.3em]">Signal Active</span>
              </div>
            </div>
            {filterType !== 'favorites' && filterType !== 'shares' && (
              <div className={`flex items-center transition-all duration-500 ease-in-out ${isSearchExpanded ? 'w-full' : 'w-auto'} justify-end`}>
                  <div className={`relative flex items-center transition-all duration-500 ease-in-out glass-card rounded-xl overflow-hidden ${isSearchExpanded ? 'w-full' : 'w-10 h-10'}`}>
                      
                      <input
                        ref={inputRef}
                        type="text"
                        value={searchInputValue}
                        onChange={(e) => setSearchInputValue(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                setActiveQuery(searchInputValue);
                                setSelectedTag(''); // Clear tag on search
                            } else if (e.key === 'Escape') {
                                setIsSearchExpanded(false);
                                setSearchInputValue("");
                                if (activeQuery) {
                                    setActiveQuery("");
                                }
                            }
                        }}
                        className={`bg-transparent border-none text-white text-sm placeholder-white/30 outline-none transition-all duration-500 ease-in-out ${isSearchExpanded ? 'w-full pl-4 pr-20 h-10 opacity-100' : 'w-0 h-10 opacity-0 p-0'}`}
                        placeholder="Search..."
                      />

                      {isSearchExpanded && (
                          <button 
                              className="absolute right-10 top-0 bottom-0 w-8 flex items-center justify-center text-white/30 hover:text-white transition-colors"
                              onClick={(e) => {
                                  e.stopPropagation();
                                  setIsSearchExpanded(false);
                                  setSearchInputValue("");
                                  if (activeQuery) {
                                      setActiveQuery("");
                                  }
                              }}
                          >
                             <i className="fas fa-times text-xs"></i>
                          </button>
                      )}

                      <button 
                        className={`absolute right-0 top-0 bottom-0 w-10 flex items-center justify-center text-white/80 transition-all duration-300 ${isSearchExpanded ? 'hover:text-white' : 'hover:text-blue-400'}`}
                        onClick={() => {
                            if (!isSearchExpanded) {
                                setIsSearchExpanded(true);
                            } else {
                                // Submit search
                                setActiveQuery(searchInputValue);
                                setSelectedTag('');
                            }
                        }}
                      >
                         <i className={`fas ${isSearchExpanded ? 'fa-arrow-right' : 'fa-search'} text-xs`}></i>
                      </button>
                  </div>
              </div>
            )}
          </div>

          {/* Main Category Selector - Orbital Style - Only show if not favorites or shares */}
          {filterType !== 'favorites' && filterType !== 'shares' && (
          <div className="flex space-x-8 overflow-x-auto hide-scrollbar py-1">
            {CATEGORIES.map(cat => {
              const isActive = selectedMainCat.id === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedMainCat(cat);
                    setSelectedTag('');
                  }}
                  className={`relative group whitespace-nowrap pb-1.5 ${isActive ? 'text-white' : 'text-white/30'}`}
                >
                  <span className={`text-lg font-black transition-all duration-300 tracking-tighter ${isActive ? 'scale-105 glow-text' : 'hover:text-white/60'}`}>
                    {cat.name}
                  </span>
                  {isActive && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div>
                  )}
                </button>
              );
            })}
          </div>
          )}
        </div>

        {/* Tags - Sticky Header - Hide for favorites and shares */}
        {filterType !== 'favorites' && filterType !== 'shares' && (
        <div className="sticky top-0 z-40 px-6 py-0.5 bg-[#02040a]/50 backdrop-blur-xl border-b border-white/5 overflow-x-auto hide-scrollbar animate-slide-up" style={{ animationDelay: '0.15s' }}>
          <div className="flex gap-2 w-max">
            <button
                onClick={() => setSelectedTag('')}
                className={`px-4 py-1 rounded-xl text-[12px] font-normal uppercase tracking-[0.2em] whitespace-nowrap transition-all duration-500 border ${
                selectedTag === '' 
                    ? 'bg-blue-600 text-white border-blue-400 shadow-[0_0_20px_rgba(37,99,235,0.4)] scale-105' 
                    : 'glass-card text-white/50 border-white/10 hover:border-white/30'
                }`}
            >
                全部
            </button>
            {tags.map(tag => (
                <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`px-4 py-1 rounded-xl text-[12px] font-normal uppercase tracking-[0.2em] whitespace-nowrap transition-all duration-500 border ${
                    selectedTag === tag 
                    ? 'bg-blue-600 text-white border-blue-400 shadow-[0_0_20px_rgba(37,99,235,0.4)] scale-105' 
                    : 'glass-card text-white/50 border-white/10 hover:border-white/30'
                }`}
                >
                {tag}
                </button>
            ))}
          </div>
        </div>
        )}

        {/* Articles Feed - Immersive Cards */}
        <div className="px-6 py-4 space-y-10">
          {loading && articles.length === 0 ? (
             <div className="flex justify-center pt-20">
               <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
             </div>
          ) : (
            <>
            {articles.map((article, idx) => (
            <div 
              key={article.id} 
              onClick={() => onArticleSelect(article, articles)}
              className="animate-slide-up group"
              style={{ animationDelay: `${0.1 + (idx * 0.05)}s` }}
            >
              <div className="relative glass-card rounded-[3rem] overflow-hidden transition-all duration-500 hover:scale-[1.02] active:scale-[0.98]">
                {/* Image with Dark Vignette */}
                <div className="relative h-72">
                  <img 
                    src={article.cover} 
                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 brightness-90" 
                    alt="" 
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=1965&auto=format&fit=crop';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#08090a] via-transparent to-transparent opacity-80"></div>
                  <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-[#08090a]"></div>
                  
                  {/* Meta Badge */}
                  <div className="absolute top-6 left-6 flex space-x-2">
                    <div className="px-4 py-2 glass-card rounded-full text-[9px] font-black text-white/90 uppercase tracking-widest flex items-center border-white/20">
                      <div className="w-1.5 h-1.5 bg-green-500 rounded-full mr-2 shadow-[0_0_5px_rgba(34,197,94,0.8)]"></div> 
                      {selectedMainCat.name}
                    </div>
                  </div>
                </div>

                {/* Floating Content */}
                <div className="p-8 pt-0 -mt-20 relative z-10">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="w-8 h-8 rounded-full border-2 border-blue-500/50 p-0.5 bg-black/40 backdrop-blur-md overflow-hidden">
                      <img 
                        src={article.authorAvatar || `/api/avatar/generator?name=${encodeURIComponent(article.author)}&v=1`} 
                        className="w-full h-full rounded-full object-cover" 
                        alt="" 
                        onError={(e) => {
                            // Fallback if image fails (though SVG shouldn't fail)
                            const target = e.currentTarget;
                            if (target.src !== `/api/avatar/generator?name=${encodeURIComponent(article.author)}&v=1`) {
                                target.src = `/api/avatar/generator?name=${encodeURIComponent(article.author)}&v=1`;
                            } else {
                                target.style.display = 'none';
                            }
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-black text-white/70 uppercase tracking-widest">{article.author}</span>
                  </div>

                  <h4 className="text-2xl font-black text-white leading-[1.1] mb-4 tracking-tighter group-hover:text-blue-400 transition-colors">
                    {article.title}
                  </h4>
                  
                  <p className="text-white/50 text-sm line-clamp-2 leading-relaxed mb-8 font-medium italic">
                    "{article.content.substring(0, 100).replace(/<[^>]*>?/gm, '')}..."
                  </p>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-6">
                      <div className="flex items-center text-[10px] font-black text-white/40 uppercase tracking-widest">
                         <i className="far fa-eye mr-2 text-blue-500"></i> {article.views.toLocaleString()}
                      </div>
                      {article.date && (
                        <div className="flex items-center text-[10px] font-black text-white/40 uppercase tracking-widest">
                          <i className="far fa-clock mr-2 text-purple-500"></i> {new Date(article.date).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                    
                    <button className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shadow-[0_10px_25px_rgba(255,255,255,0.3)] transition-transform hover:scale-110 active:scale-90">
                      <i className="fas fa-play ml-1"></i>
                    </button>
                  </div>
                </div>

                {/* Decorative Linear Accent */}
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
              </div>
            </div>
          ))}
          
            {/* Loader / Sentinel */}
            <div ref={loaderRef} className="py-8 flex justify-center w-full">
                {loading && (
                    <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                )}
                {!hasMore && articles.length > 0 && (
                    <div className="text-white/20 text-[10px] font-black uppercase tracking-[0.2em]">End of Content</div>
                )}
            </div>
          </>
          )}

          {/* Cinematic Empty State */}
          {!loading && articles.length === 0 && (
             <div className="flex flex-col items-center justify-center py-32 text-center animate-slide-up" style={{ animationDelay: '0.4s' }}>
               <div className="relative w-32 h-32 mb-8">
                 <div className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full animate-pulse"></div>
                 <div className="w-full h-full glass-card rounded-full flex items-center justify-center border-white/10">
                    <i className="fas fa-satellite text-4xl text-white/20 animate-bounce"></i>
                 </div>
               </div>
               <h5 className="text-xl font-black text-white mb-2 tracking-tighter glow-text">维度失联</h5>
               <p className="text-sm text-white/40 font-medium px-12 leading-relaxed">该频段目前没有活跃数据流，请尝试切换至其他探索维度。</p>
               <button 
                onClick={() => setRefreshKey(prev => prev + 1)}
                className="mt-10 px-10 py-4 glass-card text-white text-[10px] font-black uppercase tracking-[0.3em] rounded-full border-blue-500/30 hover:border-blue-500/60 transition-all active:scale-95 shadow-[0_0_20px_rgba(59,130,246,0.1)]"
              >
                重新扫描星域
              </button>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Articles;
