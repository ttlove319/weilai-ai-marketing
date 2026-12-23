'use client';

import Link from 'next/link';
import { Calendar, ArrowRight, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { useInView } from 'react-intersection-observer';

export interface ThoughtItem {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  coverImage: string | null;
  date: string;
  tags?: string | null;
}

interface ThoughtsListProps {
  thoughts: ThoughtItem[];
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

export default function ThoughtsList({ thoughts: initialThoughts }: ThoughtsListProps) {
  const router = useRouter();
  const [thoughts, setThoughts] = useState<ThoughtItem[]>(initialThoughts);
  const [page, setPage] = useState(2);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const searchParams = useSearchParams();
  const currentTag = searchParams.get('tag');
  const currentSearch = searchParams.get('search');
  const { ref, inView } = useInView({ rootMargin: '200px', threshold: 0 });
  
  const seenIds = useRef(new Set(initialThoughts.map(t => t.id)));

  // Reset list when initialThoughts changes (e.g. tag filter changes)
  useEffect(() => {
    setThoughts(initialThoughts);
    setPage(2);
    setHasMore(true);
    seenIds.current = new Set(initialThoughts.map(t => t.id));
  }, [initialThoughts]);

  useEffect(() => {
    if (inView && hasMore && !isLoading) {
      loadMoreThoughts();
    }
  }, [inView, hasMore, isLoading]);

  const loadMoreThoughts = async () => {
    if (isLoading) return;
    setIsLoading(true);

    const controller = new AbortController();
    const signal = controller.signal;

    try {
      const limit = 10;
      let url = `/api/thoughts?page=${page}&limit=${limit}`;
      if (currentTag) {
          url += `&tag=${encodeURIComponent(currentTag)}`;
      }
      if (currentSearch) {
          url += `&search=${encodeURIComponent(currentSearch)}`;
      }
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error('Failed to fetch');
      const newThoughts = await res.json();
      
      if (newThoughts.length < limit) {
        setHasMore(false);
      }
      
      if (newThoughts.length > 0) {
        const uniqueNew = newThoughts.filter((t: ThoughtItem) => {
            if (seenIds.current.has(t.id)) return false;
            seenIds.current.add(t.id);
            return true;
        });

        if (uniqueNew.length > 0) {
            setThoughts(prev => [...prev, ...uniqueNew]);
            setPage(prev => prev + 1);
        } else {
             setPage(prev => prev + 1);
        }
      } else {
        setHasMore(false);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setHasMore(false); // Stop loading on error
    } finally {
      setIsLoading(false);
    }
  };

  const getDisplayImage = (thought: ThoughtItem) => {
    if (thought.coverImage) return thought.coverImage;
    const match = thought.content.match(/<img[^>]+src=["']([^"']+)["']/);
    return match ? match[1] : null;
  };

  if (thoughts.length === 0) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center text-gray-500 py-20 bg-[#0f1d4a] rounded-2xl border border-white/10 backdrop-blur-sm"
      >
        <p className="text-xl font-light">暂无文章</p>
        <p className="text-sm mt-2">Coming soon...</p>
      </motion.div>
    );
  }

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <>
      <div 
        className="grid gap-4 md:grid-cols-2 lg:grid-cols-2"
      >
        {thoughts.map((thought) => {
          const displayImage = getDisplayImage(thought);
          return (
          <div 
            key={thought.id} 
            className="block h-full cursor-pointer"
            onClick={() => router.push(`/thoughts/${thought.slug || thought.id}`)}
          >
            <div className="group block h-full">
              <div className="relative h-full bg-[#0f1d4a] backdrop-blur-sm border border-white/10 rounded-2xl overflow-hidden transition-all duration-300 hover:bg-white/10 hover:border-purple-500/30 hover:shadow-2xl hover:shadow-purple-500/10 md:hover:-translate-y-1">
                  
                  {/* Image Section */}
                  <div className="relative h-40 w-full overflow-hidden bg-[#0f1d4a] pointer-events-none">
                    {displayImage ? (
                      <Image
                        src={displayImage}
                        alt={thought.title}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-purple-900/20 to-blue-900/20 group-hover:from-purple-900/40 group-hover:to-blue-900/40 transition-colors" />
                    )}
                    
                    {/* Date Badge */}
                    <div className="thought-date-badge absolute top-4 left-4 flex items-center gap-1.5 bg-black/80 backdrop-blur-md text-base text-gray-300 px-3 py-1.5 rounded-full border border-white/10">
                      <Calendar size={12} className="text-purple-400" />
                      <span>{thought.date}</span>
                    </div>
                  </div>

                  {/* Content Section */}
                    <div className="p-4 flex flex-col h-[calc(100%-10rem)]">
                      <div className="flex items-center gap-2 mb-2 overflow-hidden">
                        {thought.tags && (() => {
                            try {
                                const tags = JSON.parse(thought.tags);
                                if (Array.isArray(tags) && tags.length > 0) {
                                    return (
                                        <>
                                            {tags.slice(0, 2).map((tag, i) => (
                                                <span key={i} className="px-2 py-0.5 bg-white/5 border border-white/10 rounded text-sm text-gray-400 whitespace-nowrap">
                                                    {tag}
                                                </span>
                                            ))}
                                            {tags.length > 2 && <span className="text-sm text-gray-500">+{tags.length - 2}</span>}
                                        </>
                                    )
                                }
                            } catch (e) { return null }
                        })()}
                      </div>

                      <h3 className="text-2xl font-bold text-gray-100 mb-2 leading-tight group-hover:text-purple-400 transition-colors line-clamp-2">
                        {thought.title}
                      </h3>
                    
                    {thought.summary && (
                      <p className="text-gray-400 text-lg leading-relaxed line-clamp-2 mb-4 flex-grow">
                        {thought.summary}
                      </p>
                    )}

                    <div className="flex items-center text-lg font-medium text-purple-400 opacity-100 translate-x-0 mt-auto">
                      阅读全文 <ArrowRight size={16} className="ml-1" />
                    </div>
                  </div>
                </div>
              </div>
          </div>
          );
        })}
      </div>
      
      {hasMore && (
        <div ref={ref} onClick={() => loadMoreThoughts()} className="flex justify-center py-8 min-h-[100px] cursor-pointer group">
          <div className="flex items-center gap-2 px-6 py-3 rounded-full bg-white/5 border border-white/10 text-gray-400 text-sm transition-all group-hover:bg-white/10 group-hover:border-purple-500/30 group-hover:shadow-lg group-hover:shadow-purple-500/10">
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                <span>加载中...</span>
              </>
            ) : (
              <span className="group-hover:text-purple-400 transition-colors">加载更多内容</span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
