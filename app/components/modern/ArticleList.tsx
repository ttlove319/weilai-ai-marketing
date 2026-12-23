
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import ArticleCard from './ArticleCard';
import { Article } from './types';
import { Icon } from './Icon';
import { PublicSettingsData } from '../../types';
import { formatPublishDateYmd } from '../../lib/is-published-today';
import { BarChart3, Crown, Flame, RefreshCw, Rocket, Zap } from 'lucide-react';

interface ArticleListProps {
  searchQuery?: string;
  settings?: PublicSettingsData;
  initialArticles?: any[];
  initialRecommendations?: any[];
  initialTrending?: any[];
}

const ArticleList: React.FC<ArticleListProps> = ({ 
  searchQuery = '', 
  settings, 
  initialArticles = [], 
  initialRecommendations = [], 
  initialTrending = [] 
}) => {
  const [articles, setArticles] = useState<Article[]>(initialArticles.map((item: any) => ({
    ...item,
    publishDateRaw: item.publishDate,
    publishDate: new Date(item.publishDate).toISOString().slice(0, 10)
  })));
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialArticles.length >= 5);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(2);
  const [recommendations, setRecommendations] = useState<any[]>(initialRecommendations);
  const [trending, setTrending] = useState<any[]>(initialTrending);
  const observerTarget = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isLoadingRef = useRef(false);
  const [, setShanghaiDayRevision] = useState(0);

  // Keep an already-open homepage correct when Shanghai reaches the next calendar day.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const scheduleNextShanghaiMidnight = () => {
      const dayMs = 24 * 60 * 60 * 1000;
      const shanghaiNow = Date.now() + 8 * 60 * 60 * 1000;
      const delay = dayMs - (shanghaiNow % dayMs) + 250;
      timer = setTimeout(() => {
        setShanghaiDayRevision(value => value + 1);
        scheduleNextShanghaiMidnight();
      }, delay);
    };
    scheduleNextShanghaiMidnight();
    return () => clearTimeout(timer);
  }, []);

  // Use initial data directly, no need to fetch from API
  useEffect(() => {
    if (initialRecommendations.length > 0) {
      setRecommendations(initialRecommendations);
    }
    if (initialTrending.length > 0) {
      setTrending(initialTrending);
    }
  }, [initialRecommendations, initialTrending]);

  // Cleanup active request on unmount
  useEffect(() => {
    return () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
    };
  }, []);

  const loadMoreArticles = useCallback(async (isReset = false) => {
    // If resetting (search changed), we abort previous and proceed.
    // If not resetting (scrolling), we respect isLoading (using ref for immediate check).
    if (!isReset && (isLoadingRef.current || !hasMore)) {
      console.log('Skipping loadMoreArticles because isLoading or !hasMore');
      return;
    }

    if (abortControllerRef.current) {
        abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const signal = controller.signal;

    setIsLoading(true);
    isLoadingRef.current = true;

    const currentPage = isReset ? 1 : page;

    try {
      const res = await fetch(`/api/feed?page=${currentPage}&limit=5&q=${encodeURIComponent(searchQuery)}`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      
      const data = await res.json();
      setLoadError(false);

      if (data.data && data.data.length > 0) {
        const newArticles: Article[] = data.data.map((item: any) => ({
          ...item,
          publishDateRaw: item.publishDate,
          publishDate: new Date(item.publishDate).toISOString().slice(0, 10)
        }));

        setArticles(prev => {
          if (isReset) return newArticles;
          
          // Filter out duplicates based on ID
          const existingIds = new Set(prev.map(a => a.id));
          const uniqueNewArticles = newArticles.filter(a => !existingIds.has(a.id));
          
          // Only update state if there are actually new unique articles
          if (uniqueNewArticles.length === 0) return prev;
          
          return [...prev, ...uniqueNewArticles];
        });
        
        // Always increment page if we got data, to attempt fetching next batch
        setPage(prev => (isReset ? 2 : prev + 1));
        
        if (!data.hasMore) {
          setHasMore(false);
        } else {
           setHasMore(true);
        }
      } else {
        if (isReset) setArticles([]);
        setHasMore(false);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') return;
      console.error('Failed to load articles:', error);
      // stop auto-retry loop; show a retry button instead of '已经到底了'
      setLoadError(true);
      setHasMore(false);
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
        isLoadingRef.current = false;
        abortControllerRef.current = null;
      }
    }
  }, [hasMore, page, searchQuery]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !isLoadingRef.current) {
          loadMoreArticles();
        }
      },
      { threshold: 0.1, rootMargin: '200px' }
    );
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [loadMoreArticles, hasMore]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4 items-start relative">
      
      {/* 主内容列 */}
      <div className="min-w-0 flex flex-col gap-8 md:gap-10">
        <div className="section-signal flex items-center justify-between border-b border-white/10 pb-6">
          <div className="flex items-center gap-4">
            {!searchQuery && (
              <Zap className="article-list-title-icon hidden h-7 w-7 shrink-0 fill-sky-500 text-sky-500" aria-hidden="true" />
            )}
            <h2 className="text-2xl font-black text-white tracking-tighter">
              {searchQuery ? (
                <>
                  搜索结果：<span className="text-cyan-400">{searchQuery}</span>
                </>
              ) : (
                '最新洞察'
              )}
            </h2>
            <div className="article-list-title-accent h-2 w-10 bg-indigo-600 rounded-full"></div>
          </div>
          <span className="article-list-sort-label text-xs font-bold tracking-wide text-slate-400">按发布时间排序</span>
        </div>

        {/* 文章列表 */}
        <div className="flex flex-col gap-3 md:gap-4">
          {articles.length > 0 ? (
            articles.map((article) => (
              <div key={article.id} className="w-full">
                <ArticleCard article={article} highlight={searchQuery} fallbackAvatar={settings?.logo} showTodayTag />
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-20">
              <p className="text-xl text-slate-300">未找到相关文章</p>
              <p className="text-slate-500 mt-2">试试更简短或不同的关键词</p>
            </div>
          )}
        </div>

        {/* 加载点 */}
        <div ref={observerTarget} className="py-20 flex flex-col items-center justify-center gap-4">
          {isLoading ? (
            <div className="flex flex-col items-center gap-4">
              <div className="flex gap-2">
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              </div>
              <p className="text-[10px] font-black tracking-[0.3em] text-slate-400">正在加载更多内容</p>
            </div>
          ) : loadError ? (
             <div className="flex flex-col items-center gap-3">
               <p className="text-xs text-slate-400">加载失败，请检查网络后重试</p>
               <button
                 type="button"
                 onClick={() => { setLoadError(false); setHasMore(true); }}
                 className="px-4 py-1.5 rounded-full border border-white/20 text-xs text-slate-200 hover:bg-white/10 transition"
               >
                 重新加载
               </button>
             </div>
          ) : !hasMore && (
             <p className="text-[10px] font-black tracking-[0.3em] text-slate-400">已经到底了</p>
          )}
        </div>
      </div>

      {/* 侧边栏：吸顶、迷你、精致 */}
      <aside className="hidden lg:flex lg:sticky lg:top-4 w-[390px] flex-col gap-4 self-start z-30">
        
        {/* 容器 1：Pick of Day */}
        <section className="intel-panel recommendations-panel bg-[#0f1d4a] backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden">
          <div className="recommendations-header px-6 pt-4 pb-2">
            <h3 className="text-2xl font-bold text-white flex items-center gap-2">
              <Icon name="Compass" className="right-rail-dark-icon w-[18px] h-[18px] text-purple-400" />
              <Rocket className="right-rail-light-icon hidden h-5 w-5" aria-hidden="true" />
              推荐动态
            </h3>
          </div>

          <div className="recommendations-body">
            <div className="recommendations-list flex flex-col max-h-[400px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-gradient-to-b [&::-webkit-scrollbar-thumb]:from-purple-500 [&::-webkit-scrollbar-thumb]:to-blue-500 [&::-webkit-scrollbar-thumb]:rounded-full">
              {recommendations.slice(0, 2).map((item) => {
                const rawPublishDate = item.publishDate || item.publishedAt || item.date;
                const displayPublishDate = formatPublishDateYmd(rawPublishDate);
                return (
                <Link href={item.link || '#'} key={item.id} prefetch={false} title={item.title} className="recommendation-item block group relative px-6 py-4 hover:bg-gradient-to-r hover:from-purple-500/10 hover:to-blue-500/10 transition-all border-t border-white/5 first:border-t-0">
                  {item.imageUrl && (
                    <img src={item.imageUrl} alt="" loading="lazy" className="recommendation-thumb hidden shrink-0 rounded-xl object-cover" />
                  )}
                  <div className="recommendation-copy min-w-0 flex-1">
                    <div className="mb-2 flex items-start gap-2">
                      <h4 className="min-w-0 flex-1 text-gray-300 group-hover:text-purple-400 transition-colors font-medium line-clamp-2 text-lg">
                        {item.title}
                      </h4>
                    </div>
                    {displayPublishDate && <span className="text-sm text-gray-500 block">{displayPublishDate}</span>}
                  </div>
                </Link>
                );
              })}
            </div>

            <Link href="/hot" prefetch={false} className="recommendations-footer block text-center w-full px-6 py-3 border-t border-white/10 text-sm font-medium text-gray-400 hover:text-purple-400 hover:bg-white/5 transition-all">
              浏览全部热点 <span className="right-rail-light-icon hidden" aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        {/* 容器 2：Trending - 背景颜色已淡化 (bg-white + border) */}
        <section className="intel-panel trending-panel bg-[#0f1d4a] backdrop-blur-md rounded-2xl p-4 xl:p-5 border border-white/10 shadow-xl shadow-black/20 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/15 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl opacity-40 group-hover:opacity-80 transition-opacity"></div>
          
          <div className="trending-header flex items-center justify-between mb-3.5 relative z-10">
            <BarChart3 className="right-rail-light-icon hidden h-6 w-6 text-violet-600" aria-hidden="true" />
            <h3 className="text-sm font-black tracking-[0.16em] text-slate-200">热门文章</h3>
            <div className="right-rail-dark-icon text-indigo-500">
              <Icon name="TrendingUp" className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="space-y-1.5 relative z-10">
            {trending.slice(0, 2).map((item) => {
              const rawPublishDate = item.publishDate || item.publishedAt || item.date;
              const displayPublishDate = formatPublishDateYmd(rawPublishDate);
              return (
              <Link href={item.link || '#'} key={item.id} prefetch={false} title={item.title} className="trending-item flex items-start gap-3 group/trend cursor-pointer rounded-xl p-2 -mx-2 hover:bg-white/[0.035] transition-colors">
                {Number(item.rank) === 1 && <Crown className="trending-crown hidden h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />}
                <span className={`trending-rank trending-rank-${item.rank} text-lg font-black tabular-nums text-slate-600 group-hover/trend:text-cyan-300 transition-colors min-w-[22px] leading-6`}>
                  {String(item.rank).padStart(2, '0')}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2">
                    <h4 className="min-w-0 flex-1 text-[14px] xl:text-[15px] font-semibold text-slate-200 line-clamp-2 leading-[1.4] group-hover/trend:text-cyan-200 transition-colors">
                      {item.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    {displayPublishDate && (
                      <>
                        <p className="text-[10px] font-bold text-slate-500 tracking-wide">{displayPublishDate}</p>
                        <span className="trending-old-separator text-[10px] text-slate-600">·</span>
                      </>
                    )}
                    <p className="trending-old-views text-[10px] font-bold text-slate-500 tracking-wide">{item.displayViews || item.views} 次阅读</p>
                  </div>
                </div>
                <span className="trending-light-heat hidden shrink-0 items-center gap-1 text-[10px] font-bold text-slate-500">
                  <Flame className="h-3.5 w-3.5 fill-red-500 text-red-500" aria-hidden="true" />
                  热度 {item.displayViews || item.views || 0}
                </span>
              </Link>
              );
            })}
          </div>

          <div className="mt-3 pt-3 border-t border-white/10 relative z-10 flex items-center justify-between">
            <Link href="/hot" prefetch={false} className="text-[10px] font-bold text-slate-500 tracking-[0.14em]">
              <span className="right-rail-dark-icon">全站热度</span>
              <span className="trending-footer-light hidden">全部热度榜 ›</span>
            </Link>
            <span className="flex items-center gap-1 text-[10px] font-bold tracking-[0.14em] text-cyan-300">
              <RefreshCw className="right-rail-light-icon hidden h-3.5 w-3.5" aria-hidden="true" />
              持续更新
            </span>
          </div>
        </section>
      </aside>
    </div>
  );
};

export default ArticleList;
