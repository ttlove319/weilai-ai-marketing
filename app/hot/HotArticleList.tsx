'use client';

import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import ArticleCard from '../components/modern/ArticleCard';
import { richTextToPlainText } from '../utils/textUtils';

export type HotArticle = {
  id: number;
  title: string;
  source: string | null;
  taskName?: string | null;
  sourceUrl: string | null;
  summary: string | null;
  coverImage: string | null;
  publishedAt: string | null;
  createdAt: string;
  tags?: string | null;
  author?: string | null;
  authorAvatar?: string | null;
  href?: string;
  isSticky?: boolean;
  views?: number;
};

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

export default function HotArticleList({
  articles: initialArticles = [],
  initialTag,
  initialSearch,
}: {
  articles: HotArticle[];
  initialTag?: string;
  initialSearch?: string;
}) {
  const [articles, setArticles] = useState<HotArticle[]>(initialArticles);
  const [page, setPage] = useState(2);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const searchParams = useSearchParams();
  const currentTag = initialTag || searchParams.get('tag');
  const currentSearch = initialSearch || searchParams.get('search');
  const { ref, inView } = useInView({ rootMargin: '200px', threshold: 0 });
  const isLoadingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const seenIds = useRef(new Set(initialArticles.map((article) => article.id)));

  useEffect(() => {
    setArticles(initialArticles);
    setPage(2);
    setHasMore(true);
    seenIds.current = new Set(initialArticles.map((article) => article.id));
  }, [initialArticles]);

  const loadMoreArticles = useCallback(async () => {
    if (isLoadingRef.current) return;
    setIsLoading(true);
    isLoadingRef.current = true;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const limit = 10;
      let url = `/api/hot-articles?page=${page}&limit=${limit}`;
      if (currentTag) url += `&tag=${encodeURIComponent(currentTag)}`;
      if (currentSearch) url += `&search=${encodeURIComponent(currentSearch)}`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error('Failed to fetch');
      const nextArticles: HotArticle[] = await response.json();
      if (nextArticles.length < limit) setHasMore(false);
      const uniqueArticles = nextArticles.filter((article) => {
        if (seenIds.current.has(article.id)) return false;
        seenIds.current.add(article.id);
        return true;
      });
      if (uniqueArticles.length) setArticles((current) => [...current, ...uniqueArticles]);
      setPage((current) => current + 1);
      if (!nextArticles.length) setHasMore(false);
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setHasMore(false);
    } finally {
      setIsLoading(false);
      isLoadingRef.current = false;
    }
  }, [currentSearch, currentTag, page]);

  useEffect(() => {
    if (inView && hasMore && !isLoading) loadMoreArticles();
  }, [hasMore, inView, isLoading, loadMoreArticles]);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  if (!articles.length) {
    return <div className="rounded-[2rem] border border-white/10 bg-[#0f1d4a] py-20 text-center text-slate-400">暂无文章</div>;
  }

  return (
    <>
      <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-4">
        {articles.map((article) => {
          const published = new Date(article.publishedAt || article.createdAt);
          const publishDate = Number.isNaN(published.getTime())
            ? ''
            : published.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).replaceAll('/', '-');
          return (
            <motion.div key={article.id} variants={item}>
              <ArticleCard article={{
                id: `hot-${article.id}`,
                title: article.title,
                excerpt: richTextToPlainText(article.summary || ''),
                author: {
                  name: article.author || article.taskName || article.source || 'AI 动态速报',
                  avatar: article.authorAvatar || '/avatar.svg',
                },
                category: '热点',
                publishDate,
                imageUrl: article.coverImage || undefined,
                readTime: '',
                views: article.views || 0,
                link: article.href || `/hot/${article.id}`,
                isSticky: article.isSticky,
              }} />
            </motion.div>
          );
        })}
      </motion.div>

      {hasMore && (
        <div ref={ref} onClick={loadMoreArticles} className="group flex min-h-[100px] cursor-pointer justify-center py-8">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-6 py-3 text-sm text-slate-400 transition-all group-hover:border-indigo-500/30 group-hover:bg-white/10">
            {isLoading ? <><Loader2 className="h-4 w-4 animate-spin text-indigo-400" /><span>加载中...</span></> : <span>加载更多内容</span>}
          </div>
        </div>
      )}
      {!hasMore && <div className="py-8 text-center text-sm text-slate-600">— 已经到底啦 —</div>}
    </>
  );
}
