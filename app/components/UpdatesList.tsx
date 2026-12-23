'use client';

import { motion } from 'framer-motion';
import { Calendar, ArrowRight, Loader2, AlertCircle, RefreshCw, Play, X } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useInView } from 'react-intersection-observer';

interface UpdateItem {
  id?: number;
  date: string;
  title?: string | null;
  content: string;
  body?: string | null;
  type: string;
  tags?: string | null;
  videoUrl?: string | null;
  coverImage?: string | null;
  isSticky?: boolean;
  views?: number;
}

interface UpdatesListProps {
  updates: UpdateItem[];
  initialHasMore?: boolean;
}

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 }
};

import { useSearchParams, useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { useGlobalSidebar } from '../context/GlobalSidebarContext';
import ArticleCard from './modern/ArticleCard';
import { canonicalUpdatePath } from '@/app/lib/update-redirects';

export default function UpdatesList({ updates: initialUpdates, initialHasMore }: UpdatesListProps) {
  const router = useRouter();
  const [updates, setUpdates] = useState<UpdateItem[]>(initialUpdates);
  const [page, setPage] = useState(2);
  const [hasMore, setHasMore] = useState(initialHasMore ?? (initialUpdates.length >= 10));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);
  const searchParams = useSearchParams();
  const currentTag = searchParams.get('tag');
  const currentSearch = searchParams.get('search');
  const { ref, inView } = useInView({ 
    rootMargin: '100px', 
    threshold: 0
  });
  const isLoadingRef = useRef(false);
  const isMountedRef = useRef(true);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  
  const { isSidebarCollapsed } = useGlobalSidebar();
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  // Track IDs using useRef. Note: updates might lack IDs, using index or content hash would be safer but ID is best effort
  const seenIds = useRef(new Set(initialUpdates.map(u => u.id).filter(Boolean)));

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Reset list when initialUpdates changes (e.g. tag filter changes)
  useEffect(() => {
    setUpdates(initialUpdates);
    setPage(2);
    setHasMore(initialHasMore ?? (initialUpdates.length >= 10));
    setError(false);
    seenIds.current = new Set(initialUpdates.map(u => u.id).filter(Boolean));
    isLoadingRef.current = false;
    setIsLoading(false); // Reset loading state
  }, [initialUpdates, initialHasMore]);

  useEffect(() => {
    // If we have items and they are few, but hasMore is true, we should try to load more immediately
    // or rely on the intersection observer. 
    // Sometimes intersection observer doesn't trigger if the content is too short to scroll.
    if (hasMore && !isLoading && !error && updates.length < 15 && isMountedRef.current) {
        // Debounce slightly to allow rendering to settle
        const timer = setTimeout(() => {
             if (isMountedRef.current && !isLoadingRef.current) {
                 console.log('[UpdatesList] List short, forcing load...');
                 loadMoreUpdates();
             }
        }, 500);
        return () => clearTimeout(timer);
    }
  }, [hasMore, isLoading, error, updates.length]);

  useEffect(() => {
    if (inView && hasMore && !isLoading && !isLoadingRef.current && !error) {
       loadMoreUpdates();
    }
  }, [inView, hasMore, isLoading, error]);

  const loadMoreUpdates = async () => {
    if (isLoading || isLoadingRef.current) return;
    setIsLoading(true);
    isLoadingRef.current = true;
    setError(false);
    
    // Capture current page to fetch
    const currentPage = page;

    try {
      // Use ref value for page to avoid closure staleness if any
      // But state 'page' should be fresh in this closure.
      const limit = 10;
      let url = `/api/updates?page=${currentPage}&limit=${limit}`;
      if (currentTag) {
          url += `&tag=${encodeURIComponent(currentTag)}`;
      }
      if (currentSearch) {
          url += `&search=${encodeURIComponent(currentSearch)}`;
      }
      
      console.log(`[UpdatesList] Loading page ${currentPage}...`);
      const res = await fetch(url, { 
          cache: 'no-store', // Disable cache
          headers: {
            'Pragma': 'no-cache',
            'Cache-Control': 'no-cache'
          }
      });
      if (!res.ok) throw new Error('Failed to fetch');
      const newUpdates = await res.json();
      
      if (!isMountedRef.current) return;

      console.log(`[UpdatesList] Fetched ${newUpdates.length} items.`);
      
      if (newUpdates.length < limit) {
        setHasMore(false);
      }
      
      if (newUpdates.length > 0) {
        const uniqueNew = newUpdates.filter((u: UpdateItem) => {
            if (u.id && seenIds.current.has(u.id)) {
                // Only warn if it's not the same page being re-fetched (which shouldn't happen with page++)
                // But actually duplicates can happen if new items were added at the top.
                console.warn(`[UpdatesList] Duplicate ID filtered: ${u.id}`);
                return false;
            }
            if (u.id) seenIds.current.add(u.id);
            return true;
        });
        
        console.log(`[UpdatesList] Unique new items: ${uniqueNew.length}`);

        if (uniqueNew.length > 0) {
            setUpdates(prev => [...prev, ...uniqueNew]);
            setPage(prev => prev + 1);
        } else {
             // If all items were duplicates, we still need to increment page to try next chunk
             console.log('[UpdatesList] All items were duplicates. Fetching next page...');
             setPage(prev => prev + 1);
             // We should try to load more immediately if we filtered everything out, 
             // otherwise the user is stuck with "Load More" button but no new content appeared.
             // But we can't call loadMoreUpdates() recursively easily without risk of infinite loop.
             // Best to just let the user scroll or let inView trigger again (it won't because content didn't grow).
             // So we should trigger a re-check.
             
             // Release lock before recursive call (simulated recursion via effect or manual call)
             setIsLoading(false);
             isLoadingRef.current = false;
             
             // Force trigger next load if we are still mounted and not loading
             setTimeout(() => {
                 if (isMountedRef.current) {
                     loadMoreUpdates();
                 }
             }, 100);
             return; 
        }
      } else {
        setHasMore(false);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      console.error('Failed to load updates:', error);
      setError(true);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
        isLoadingRef.current = false;
      }
    }
  };

  // Helper to proxy video URLs if needed (e.g. Douyin)
  const getVideoSrc = (url: string | null | undefined) => {
    if (!url) return '';
    // If it's a Douyin URL, proxy it to handle redirects and Referer
    if (url.includes('douyin.com')) {
        return `/api/video-proxy?url=${encodeURIComponent(url)}`;
    }
    return url;
  };

  if (updates.length === 0) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center text-gray-500 py-20 bg-[#0f1d4a] rounded-2xl border border-white/10 backdrop-blur-sm"
      >
        <p className="text-xl font-light">暂无更新</p>
        <p className="text-sm mt-2">Coming soon...</p>
      </motion.div>
    );
  }

  return (
    <>
      <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-4">
        {updates.map((update, i) => (
          <motion.div key={update.id || i} variants={item}>
            <ArticleCard
              article={{
                id: `update-${update.id || i}`,
                title: update.title || '系统更新',
                excerpt: update.content || update.body || '',
                author: { name: '最新动态', avatar: '/avatar.svg' },
                category: update.type === 'purple' ? '动态' : '更新',
                publishDate: update.date,
                imageUrl: update.coverImage || undefined,
                videoUrl: update.videoUrl || undefined,
                readTime: '',
                views: update.views || 0,
                link: canonicalUpdatePath(update.id) || `/updates/${update.id}`,
                isSticky: update.isSticky,
              }}
            />
          </motion.div>
        ))}
      </motion.div>

      {false && (
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid gap-4 md:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-2"
      >

        {updates.map((update, i) => (
          <motion.div key={update.id || i} variants={item}>
              <div 
                onClick={(e) => {
                  if (update.videoUrl) {
                    e.preventDefault();
                    setSelectedVideo(update.videoUrl);
                  } else {
                    // Prevent navigation if user is selecting text
                    if (window.getSelection()?.toString()) return;
                    router.push(`/updates/${update.id}`);
                  }
                }}
                className="group block h-full cursor-pointer"
              >
                <div 
                  className="relative h-full bg-[#0f1d4a] backdrop-blur-sm border border-white/10 rounded-2xl overflow-hidden transition-all duration-300 hover:bg-white/10 hover:border-purple-500/30 hover:shadow-2xl hover:shadow-purple-500/10 hover:-translate-y-1 flex flex-col"
                  style={(update.coverImage && update.videoUrl) ? { backgroundImage: `url(${update.coverImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
                >
                  {(update.coverImage && update.videoUrl) && <div className="absolute inset-0 bg-black/40 pointer-events-none" />}
                  
                  {/* Video Play Button - Centered in the whole card */}
                  {update.videoUrl && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                      <div className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition-transform border border-white/20 shadow-xl">
                        <Play className="w-6 h-6 text-white fill-white ml-1" />
                      </div>
                    </div>
                  )}

                  {/* Video Metadata - Top Left */}
                  {update.videoUrl && (
                    <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20 pointer-events-none">
                      <div className="flex items-center gap-2 text-base text-gray-200 overflow-hidden">
                        <span className="flex items-center gap-1 bg-black/60 backdrop-blur-md px-2 py-1 rounded-full border border-white/10 whitespace-nowrap text-xs">
                          <Calendar size={12} className="text-purple-400" />
                          {update.date}
                        </span>
                        <span className={`px-2 py-1 rounded-full border whitespace-nowrap text-xs backdrop-blur-md ${update.type === 'purple' ? 'bg-purple-500/20 text-purple-200 border-purple-500/30' : 'bg-blue-500/20 text-blue-200 border-blue-500/30'}`}>
                          {update.type === 'purple' ? 'FEATURE' : 'UPDATE'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Article Thumbnail - Top */}
                  {!update.videoUrl && update.coverImage && (
                    <div className="w-full h-48 md:h-40 relative overflow-hidden bg-gray-900 border-b border-white/5 shrink-0 pointer-events-none">
                       <img 
                         src={update.coverImage}
                         alt={update.title || 'cover'}
                         className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                       />
                    </div>
                  )}

                  <div className={`p-3 md:p-4 flex flex-col flex-1 relative ${update.videoUrl ? 'justify-end min-h-[340px] p-4 md:p-6' : ''}`}>
                    
                    {/* Non-video metadata */}
                    {!update.videoUrl && (
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 text-base text-gray-400 overflow-hidden">
                          <span className="flex items-center gap-1 bg-black/80 px-2 py-1 rounded-full border border-white/5 whitespace-nowrap">
                            <Calendar size={12} className="text-purple-400" />
                            {update.date}
                          </span>
                          <span className={`px-2 py-1 rounded-full border whitespace-nowrap ${update.type === 'purple' ? 'bg-purple-500/10 text-purple-400 border-purple-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
                            {update.type === 'purple' ? 'FEATURE' : 'UPDATE'}
                          </span>
                          {update.tags && (() => {
                            try {
                              const tags = JSON.parse(update.tags);
                              if (Array.isArray(tags) && tags.length > 0) {
                                  return (
                                      <>
                                          {tags.slice(0, 2).map((tag, i) => (
                                              <Link 
                                                key={i} 
                                                href={`/tags/${encodeURIComponent(tag)}`}
                                                onClick={(e) => e.stopPropagation()}
                                                className="px-2 py-1 bg-white/5 border border-white/10 rounded-full text-sm text-gray-400 whitespace-nowrap hover:bg-white/10 hover:text-white transition-colors"
                                              >
                                                  {tag}
                                              </Link>
                                          ))}
                                          {tags.length > 2 && <span className="text-sm text-gray-500">+{tags.length - 2}</span>}
                                      </>
                                  )
                              }
                          } catch (e) { return null }
                      })()}
                      </div>
                    </div>
                  )}

                  <h3 className="text-2xl font-bold text-gray-100 mb-2 leading-tight group-hover:text-purple-400 transition-colors line-clamp-2">
                    {update.title || "系统更新"}
                  </h3>

                    {/* Video tags */}
                    {update.videoUrl && update.tags && (() => {
                        try {
                            const tags = JSON.parse(update.tags);
                            if (Array.isArray(tags) && tags.length > 0) {
                                return (
                                    <div className="flex flex-wrap gap-2 mb-3">
                                        {tags.slice(0, 3).map((tag, i) => (
                                            <span 
                                              key={i} 
                                              className="px-2 py-1 bg-black/40 backdrop-blur-md border border-white/10 rounded-full text-xs text-gray-300 whitespace-nowrap"
                                            >
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                )
                            }
                        } catch (e) { return null }
                    })()}
                    
                    {!update.videoUrl && (
                      <p className="text-gray-400 text-lg leading-relaxed line-clamp-2 mb-3 flex-grow">
                        {update.content}
                      </p>
                    )}

                    {!update.videoUrl && (
                      <div className="flex items-center justify-end text-lg font-medium text-purple-400 opacity-0 transform translate-x-[-10px] transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0 mt-auto">
                        阅读详情 <ArrowRight size={16} className="ml-1" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
          </motion.div>
        ))}
      </motion.div>
      )}

      <div className="flex flex-col items-center gap-4 py-8">
        <div className="text-sm text-gray-500">
             <span>已显示 {updates.length} 条内容</span>
        </div>

        {hasMore ? (
          <div ref={ref} onClick={() => { console.log('Manual click load'); loadMoreUpdates(); }} className="flex justify-center min-h-[50px] cursor-pointer group w-full">
            <div className="flex items-center gap-2 px-6 py-3 rounded-full bg-white/5 border border-white/10 text-gray-400 text-sm transition-all group-hover:bg-white/10 group-hover:border-purple-500/30 group-hover:shadow-lg group-hover:shadow-purple-500/10">
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                  <span>加载中...</span>
                </>
              ) : error ? (
                <>
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  <span className="text-red-400 group-hover:text-red-300">加载失败，点击重试</span>
                </>
              ) : (
                <span className="group-hover:text-purple-400 transition-colors">加载更多内容</span>
              )}
            </div>
          </div>
        ) : (
          <div className="text-gray-600 text-sm">
            已加载全部内容
          </div>
        )}
      </div>

      {/* Video Modal */}
      {selectedVideo && mounted && createPortal(
        <div 
          className={`fixed top-0 bottom-0 right-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl p-4 animate-in fade-in duration-300 ${isSidebarCollapsed ? 'left-20' : 'left-72'}`}
          onClick={() => setSelectedVideo(null)}
        >
          <button 
            className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all z-50"
            onClick={(e) => {
                e.stopPropagation();
                setSelectedVideo(null);
            }}
          >
            <X size={24} />
          </button>
          
          <div 
            className="w-full max-w-5xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl relative border border-white/10"
            onClick={e => e.stopPropagation()}
          >
             <video 
               src={getVideoSrc(selectedVideo)} 
               className="w-full h-full object-contain" 
               controls 
               autoPlay 
               playsInline
             />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
