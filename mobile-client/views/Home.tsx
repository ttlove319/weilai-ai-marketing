import React, { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { ARTICLES, CATEGORIES } from '../constants';
import { Article, ViewType } from '../types';

interface HomeProps {
  onArticleSelect: (article: Article, articles?: Article[]) => void;
  siteLogo?: string;
  onNavigate?: (view: ViewType) => void;
}

const Home: React.FC<HomeProps> = ({ onArticleSelect, siteLogo: propLogo, onNavigate }) => {
  const [siteLogo, setSiteLogo] = useState(propLogo);
  const [siteTitle, setSiteTitle] = useState("Neural Sync");
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [searchInputValue, setSearchInputValue] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [heroTitle, setHeroTitle] = useState("你好未来");
  const [heroSubtitle, setHeroSubtitle] = useState("v4.2.0-STABLE");
  const [scrollY, setScrollY] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when search is expanded
  useEffect(() => {
    if (isSearchExpanded && inputRef.current) {
        // Small delay to allow transition to start/render
        setTimeout(() => {
            inputRef.current?.focus();
        }, 100);
    }
  }, [isSearchExpanded]);
  
  // Article List State
  const [articles, setArticles] = useState<Article[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  const [hasMore, setHasMore] = useState(true);
  const [isError, setIsError] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        // Fetch content (Hero data)
        const content = await api.getContent();
        if (content && content.hero) {
          if (content.hero.title) setHeroTitle(content.hero.title);
          if (content.hero.subtitle) setHeroSubtitle(content.hero.subtitle);
        }

        // Attempt to fetch settings
        const settings = await api.getSettings();
        if (settings) {
          if (settings.logo) {
            const logoUrl = settings.logo.startsWith('http') 
              ? settings.logo 
              : `${settings.logo.startsWith('/') ? '' : '/'}${settings.logo}`;
            setSiteLogo(logoUrl);
          }
          if (settings.siteName) {
            setSiteTitle(settings.siteName);
          }
        }
      } catch (e) {
        console.error("Metadata fetch error", e);
      }
    };
    fetchMetadata();
  }, []);

  const fetchArticles = useCallback(async (pageNum: number, signal?: AbortSignal) => {
    // Remove loadingRef check to allow strict mode re-mounting and rapid changes to work
    // if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setIsError(false);

    try {
      // Only fetch Hot Articles to match PC /hot content
      const hot = await api.getHotArticles(pageNum, 20, undefined, undefined, activeQuery, signal);
      
      if (signal?.aborted) return;

      const mappedHot: Article[] = hot.map((item: any) => ({
        id: (item.id ? `hot-${item.id}` : Math.random().toString()),
        title: item.title ?? '未命名',
        author: item.source || item.crawltask?.name || '热点',
        views: item.views ?? Math.floor(Math.random() * 50000 + 1000),
        content: item.content ?? item.summary ?? '',
        cover: item.coverImage || '/placeholder.svg',
        category: 'hot',
        date: item.publishedAt,
        isPinned: !!item.isSticky
      }));

      // Use only Hot Articles (API already returns sorted by sticky + date)
      const merged = mappedHot;

      if (merged.length === 0) {
        if (pageNum === 1) {
            // Only use fallback if initial load is empty and no error, AND no active query (don't fallback on search)
            if (!activeQuery) {
                setArticles(ARTICLES);
            } else {
                setArticles([]);
            }
        }
        setHasMore(false);
      } else {
        setArticles(prev => {
          // Filter duplicates
          const existingIds = new Set(prev.map(a => a.id));
          const uniqueNew = merged.filter(a => !existingIds.has(a.id));
          
          if (uniqueNew.length === 0 && prev.length > 0) {
             return prev;
          }
          // If pageNum is 1, replace. Else append.
          return pageNum === 1 ? uniqueNew : [...prev, ...uniqueNew];
        });
        
        // If we got fewer items than requested (20), assume end
        if (merged.length < 20) setHasMore(false);
      }
    } catch (e) {
      console.error("Failed to fetch data", e);
      setIsError(true);
      // Fallback on first load error
      if (pageNum === 1) {
         setArticles(prev => prev.length === 0 ? ARTICLES : prev);
      }
    } finally {
      loadingRef.current = false;
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [activeQuery]); // Dependencies reduced

  // Trigger load on page change
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
        fetchArticles(page, controller.signal);
    }, 50); // Small delay to avoid double-fetch in StrictMode
    
    return () => {
        clearTimeout(timer);
        controller.abort();
    };
  }, [page, activeQuery, fetchArticles]);

  // Intersection Observer for Infinite Scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        // Fix: Only trigger infinite scroll if we already have articles
        // This prevents race condition where observer triggers page 2 before page 1 loads,
        // cancelling page 1 fetch and resulting in empty list.
        if (entries[0].isIntersecting && hasMore && !loading && !isError && articles.length > 0) {
          // Throttle: Ensure we don't increment page too fast? 
          // React state update is async, but loading flag should guard.
          setPage(prev => prev + 1);
        }
      },
      { 
        threshold: 0.1,
        rootMargin: '100px' // Preload
      }
    );

    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, loading, isError]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollY(e.currentTarget.scrollTop);
  };

  // Parallax calculations
  const heroOpacity = Math.max(0, 1 - scrollY / 350);
  const heroScale = Math.max(0.85, 1 - scrollY / 2000);
  const heroTranslate = scrollY * 0.4; 

  return (
    <div 
      ref={containerRef}
      onScroll={handleScroll}
      className="h-full relative overflow-y-auto hide-scrollbar bg-[#02040a] flex flex-col"
    >
      <style>{`
        @keyframes nebula-pulse {
          0%, 100% { transform: scale(1) translate(0, 0); opacity: 0.4; }
          33% { transform: scale(1.1) translate(5%, -3%); opacity: 0.5; }
          66% { transform: scale(0.95) translate(-3%, 5%); opacity: 0.3; }
        }
        @keyframes text-shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }

        .nebula-bg {
          position: fixed;
          width: 150%;
          height: 150%;
          top: -25%;
          left: -25%;
          background: radial-gradient(circle at 30% 30%, #4338ca 0%, transparent 40%),
                      radial-gradient(circle at 70% 60%, #7e22ce 0%, transparent 40%),
                      radial-gradient(circle at 40% 80%, #1e40af 0%, transparent 40%);
          filter: blur(80px);
          animation: nebula-pulse 25s infinite alternate ease-in-out;
          z-index: 0;
          opacity: 0.5;
          pointer-events: none;
        }

        .greeting-text {
          background: linear-gradient(90deg, #fff, #a5b4fc, #fff);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: text-shimmer 6s linear infinite;
        }

        .glass-card-v4 {
          background: rgba(255, 255, 255, 0.04);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 8px 24px -8px rgba(0, 0, 0, 0.4);
          transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        .glass-card-v4:hover {
          background: rgba(255, 255, 255, 0.07);
          border-color: rgba(165, 180, 252, 0.3);
          transform: translateY(-2px);
          box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.6);
        }

        .list-panel {
          background: linear-gradient(to bottom, 
            rgba(15, 23, 42, 0.7) 0%, 
            rgba(2, 6, 23, 0.98) 100%
          );
          backdrop-filter: blur(40px);
          box-shadow: 0 -20px 80px -20px rgba(67, 56, 202, 0.2);
        }

        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .animate-gradient {
          background-size: 200%;
          animation: gradient 5s ease infinite;
        }
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        /* Loading Spinner */
        .loading-spinner {
            width: 20px;
            height: 20px;
            border: 2px solid rgba(255,255,255,0.1);
            border-left-color: #6366f1;
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      `}</style>
      
      {/* Fixed Background Layer */}
      <div className="nebula-bg"></div>
      <div className="fixed inset-0 bg-[url('data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/200/svg\'%3E%3Cfilter id=\'noiseFilter\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.65\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noiseFilter)\' opacity=\'1\' /%3E%3C/svg%3E')] opacity-[0.05] pointer-events-none mix-blend-overlay z-0"></div>

      {/* 1. UPPER CONTAINER: Parallax Hero & Header (Height Compressed) */}
      <div 
        className="relative z-10 w-full shrink-0"
        style={{ 
          opacity: heroOpacity,
          transform: `translateY(${heroTranslate}px) scale(${heroScale})`,
          transition: 'none'
        }}
      >
        <header className="pt-8 px-6 flex items-center justify-between relative min-h-[48px]">
          {/* Logo Section */}
          <div className={`flex items-center space-x-3 transition-all duration-500 ease-in-out overflow-hidden whitespace-nowrap ${isSearchExpanded ? 'w-0 opacity-0 pointer-events-none' : 'w-auto opacity-100'}`}>
            <div className="w-12 h-12 shrink-0 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center backdrop-blur-xl relative overflow-hidden">
               {siteLogo ? (
                   <img src={siteLogo} alt="Logo" className="w-full h-full object-cover" />
               ) : (
                   <>
                       <div className="absolute inset-0 border-t border-indigo-400 rounded-xl animate-[orbit_4s_linear_infinite]"></div>
                       <div className="w-3 h-3 bg-indigo-500 rounded-full shadow-[0_0_15px_rgba(99,102,241,0.8)]"></div>
                   </>
               )}
            </div>
            <div className="flex flex-col justify-center">
              {siteTitle && <span className="text-lg font-black text-white/90 tracking-[0.1em] uppercase">{siteTitle}</span>}
            </div>
          </div>

          {/* Search Section */}
          <div className={`flex items-center transition-all duration-500 ease-in-out ${isSearchExpanded ? 'w-full' : 'w-auto'} justify-end`}>
              <div className={`relative flex items-center transition-all duration-500 ease-in-out bg-white/5 border border-white/10 rounded-xl overflow-hidden ${isSearchExpanded ? 'w-full' : 'w-9 h-9'}`}>
                  
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchInputValue}
                    onChange={(e) => setSearchInputValue(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            setActiveQuery(searchInputValue);
                            setPage(1);
                            setArticles([]);
                            setHasMore(true);
                        } else if (e.key === 'Escape') {
                            setIsSearchExpanded(false);
                            setSearchInputValue("");
                            if (activeQuery) {
                                setActiveQuery("");
                                setPage(1);
                                setArticles([]);
                                setHasMore(true);
                            }
                        }
                    }}
                    className={`bg-transparent border-none text-white text-sm placeholder-white/30 outline-none transition-all duration-500 ease-in-out ${isSearchExpanded ? 'w-full pl-4 pr-20 h-12 opacity-100' : 'w-0 h-9 opacity-0 p-0'}`}
                    placeholder="Search articles..."
                  />

                  {isSearchExpanded && (
                      <button 
                          className="absolute right-9 top-0 bottom-0 w-8 flex items-center justify-center text-white/30 hover:text-white transition-colors"
                          onClick={(e) => {
                              e.stopPropagation();
                              setIsSearchExpanded(false);
                              setSearchInputValue("");
                              if (activeQuery) {
                                  setActiveQuery("");
                                  setPage(1);
                                  setArticles([]);
                                  setHasMore(true);
                              }
                          }}
                      >
                         <i className="fas fa-times text-xs"></i>
                      </button>
                  )}

                  <button 
                    className={`absolute right-0 top-0 bottom-0 w-9 flex items-center justify-center text-white/50 transition-all duration-300 ${isSearchExpanded ? 'hover:text-white' : ''}`}
                    onClick={() => {
                        if (!isSearchExpanded) {
                            setIsSearchExpanded(true);
                        } else {
                            // Submit search
                            setActiveQuery(searchInputValue);
                            setPage(1);
                            setArticles([]);
                            setHasMore(true);
                        }
                    }}
                  >
                     <i className={`fas ${isSearchExpanded ? 'fa-arrow-right' : 'fa-search'} text-xs`}></i>
                  </button>
              </div>
          </div>
        </header>

        <section className="pt-6 pb-8 flex flex-col items-center text-center">
          <h1 className="text-5xl font-black tracking-[0.05em] relative mb-4 flex items-center justify-center gap-1 transition-all duration-300 ease-in-out transform hover:scale-110 hover:text-transparent hover:bg-clip-text hover:bg-gradient-to-r hover:from-[#00FFCC] hover:via-[#00E5FF] hover:via-[#00B8FF] hover:via-[#0091FF] hover:to-[#E0FFFF] hover:animate-gradient hover:bg-[length:200%_auto] text-transparent bg-clip-text bg-gradient-to-r from-[#00FFCC] via-[#00E5FF] via-[#00B8FF] via-[#0091FF] to-[#E0FFFF] animate-gradient bg-[length:200%_auto]">
            {heroTitle}
          </h1>
          <div className="px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 backdrop-blur-md animate-float text-left">
             <span className="text-base font-normal text-white uppercase tracking-[0.3em]">{heroSubtitle}</span>
          </div>
          <div className="mt-6 flex flex-col items-center opacity-40">
             <div className="w-20 h-[1px] bg-gradient-to-r from-transparent via-indigo-400/50 to-transparent"></div>
          </div>
        </section>
      </div>

      {/* 2. LOWER CONTAINER: Article List (Moved up and Card spacing optimized) */}
      <div className="relative z-20 flex flex-col min-h-full -mt-2">
        <section 
          className="list-panel rounded-t-[3.5rem] border-t border-white/15 flex-1"
        >
          {/* Top Handle */}
          <div className="flex justify-center mb-2">
          </div>

          <div className="px-8 mb-5 flex items-end justify-between">
            <div>
               <h3 className="text-[18px] font-black text-white/80 uppercase tracking-[0.3em] mb-1">热门文章</h3>
               <div className="flex items-center space-x-2">
                  <div className="w-3 h-[1px] bg-indigo-400"></div>
                  <span className="text-[10px] font-bold text-indigo-300/50 uppercase tracking-widest">Selected Insights</span>
               </div>
            </div>
            <button 
              className="text-[12px] font-black text-indigo-400/70 uppercase tracking-[0.15em]"
              onClick={() => onNavigate?.(ViewType.ARTICLES)}
            >
              更多内容
            </button>
          </div>

          <div className="px-5 space-y-3 pb-36">
            {articles.map((article, idx) => {
              const categoryName = CATEGORIES.find(c => c.id === article.category)?.name || article.category;
              return (
              <div 
                key={`${article.id}-${idx}`}
                onClick={() => onArticleSelect(article, articles)}
                className={`glass-card-v4 rounded-[1.8rem] p-2.5 flex items-center space-x-3.5 cursor-pointer group active:scale-[0.98] ${article.isPinned ? 'border-indigo-500/30 bg-indigo-500/5' : ''}`}
                style={{ 
                  animation: `fade-in-up 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) forwards`,
                  opacity: 0,
                  animationDelay: `${(idx % 10) * 0.08}s` // Optimized delay for long lists
                }}
              >
                <style>{`
                  @keyframes fade-in-up {
                    from { opacity: 0; transform: translateY(20px); filter: blur(5px); }
                    to { opacity: 1; transform: translateY(0); filter: blur(0); }
                  }
                `}</style>

                {/* Compact Thumbnail */}
                <div className="relative shrink-0">
                  <div className={`w-12 h-12 rounded-xl overflow-hidden border ${article.isPinned ? 'border-indigo-400/50' : 'border-white/10'} group-hover:border-indigo-400/50 transition-all duration-700`}>
                    <img 
                      src={article.cover} 
                      className="w-full h-full object-cover group-hover:scale-110 transition-all duration-1000" 
                      alt="" 
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = '/placeholder.svg';
                      }}
                    />
                  </div>
                  {article.isPinned && (
                    <div className="absolute -top-1.5 -left-1.5 z-10">
                        <div className="px-1.5 py-0.5 rounded-[4px] bg-indigo-600 border border-indigo-400 shadow-[0_2px_8px_rgba(79,70,229,0.4)] flex items-center justify-center">
                            <span className="text-[8px] font-black text-white uppercase tracking-wider scale-90">TOP</span>
                        </div>
                    </div>
                  )}
                  <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-indigo-600 rounded-full flex items-center justify-center border-2 border-[#0f172a] scale-0 group-hover:scale-100 transition-transform">
                     <div className="w-1 h-1 bg-white rounded-full"></div>
                  </div>
                </div>

                {/* Content Info (Tightened) */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-1.5 mb-0.5">
                     <span className={`text-[9px] font-black ${article.isPinned ? 'text-indigo-200' : 'text-indigo-300'} uppercase tracking-widest truncate`}>
                        {categoryName}
                     </span>
                     <div className="w-0.5 h-0.5 bg-white/10 rounded-full shrink-0"></div>
                     <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest truncate">{article.author}</span>
                     {article.date && (
                        <>
                            <div className="w-0.5 h-0.5 bg-white/10 rounded-full shrink-0"></div>
                            <span className="text-[9px] font-bold text-white/20 uppercase tracking-widest truncate">{article.date}</span>
                        </>
                     )}
                  </div>
                  
                  <h4 className="text-white/90 font-bold text-base leading-tight tracking-tight line-clamp-1 group-hover:text-indigo-100 transition-colors">
                    {article.title}
                  </h4>

                  <div className="flex items-center space-x-3 mt-1.5">
                     <div className="flex items-center text-[10px] font-bold text-white/20">
                       <i className="far fa-play-circle mr-1 text-indigo-400"></i> {article.views.toLocaleString()}
                     </div>
                  </div>
                </div>

                {/* Compact Action Button */}
                <div className="w-8 h-8 shrink-0 rounded-lg bg-indigo-500/10 border border-white/10 flex items-center justify-center text-white/20 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                  <i className="fas fa-play text-[9px] ml-0.5"></i>
                </div>
              </div>
            )})}

            {/* Loading / Error / End Status */}
            <div ref={loaderRef} className="py-6 flex flex-col items-center justify-center min-h-[60px]">
               {loading && (
                 <div className="flex items-center space-x-2 animate-pulse">
                   <div className="loading-spinner"></div>
                   <span className="text-[10px] text-white/40 uppercase tracking-widest">Loading...</span>
                 </div>
               )}
               
               {isError && !loading && (
                 <button 
                   onClick={() => fetchArticles(page)}
                   className="px-4 py-2 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold uppercase tracking-wider hover:bg-red-500/20 transition-all active:scale-95"
                 >
                   <i className="fas fa-redo-alt mr-2"></i> Retry
                 </button>
               )}

               {!hasMore && !loading && articles.length > 0 && (
                 <div className="flex flex-col items-center opacity-60">
                    <div className="w-12 h-[1px] bg-gradient-to-r from-transparent via-indigo-500/20 to-transparent mb-3"></div>
                    <p className="text-[8px] font-black text-white/10 uppercase tracking-[1em] text-center ml-[1em]">End of Contents</p>
                 </div>
               )}

               {!loading && !isError && articles.length === 0 && activeQuery && (
                  <div className="flex flex-col items-center justify-center py-10 opacity-60">
                     <i className="fas fa-search text-4xl text-white/10 mb-4"></i>
                     <p className="text-xs text-white/30 font-bold uppercase tracking-widest">No Results Found</p>
                     <p className="text-[10px] text-white/20 mt-2">Try a different keyword</p>
                  </div>
               )}
            </div>
          </div>
        </section>
      </div>

      {/* Persistent Bottom Blur Overlay */}
      <div className="fixed bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-[#020617] via-[#020617]/80 to-transparent pointer-events-none z-30"></div>
    </div>
  );
};

export default Home;
