'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import ArticleCard from '../../components/modern/ArticleCard';
import { extractFirstArticleImage } from '@/app/lib/article-image';

type ThoughtItem = {
  id: number;
  slug: string;
  title: string;
  summary?: string | null;
  content?: string | null;
  coverImage?: string | null;
  date: string;
  isSticky?: boolean;
};

const PAGE_SIZE = 10;
const plainText = (value: string | null | undefined) => (value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export default function ThoughtsColumnMoreOnScroll({ currentId }: { currentId: number }) {
  const [unlocked, setUnlocked] = useState(false);
  const [items, setItems] = useState<ThoughtItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const seenIds = useRef(new Set<number>([currentId]));
  const loadingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const unlockedRef = useRef(false);
  const { ref: unlockRef, inView: unlockInView } = useInView({ rootMargin: '0px 0px 120px', threshold: 0.05, triggerOnce: true });
  const { ref: moreRef, inView: moreInView } = useInView({ rootMargin: '200px', threshold: 0 });

  const loadPage = useCallback(async (pageToLoad: number) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setIsLoading(true);
    setError('');
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch(`/api/thoughts?page=${pageToLoad}&limit=${PAGE_SIZE}&column=1`, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const rows: ThoughtItem[] = Array.isArray(payload) ? payload : [];
      const unique = rows.filter((item) => {
        const id = Number(item.id);
        if (!Number.isFinite(id) || !item.slug || seenIds.current.has(id)) return false;
        seenIds.current.add(id);
        return true;
      });
      if (unique.length) setItems((current) => [...current, ...unique]);
      if (rows.length < PAGE_SIZE) setHasMore(false);
      else setPage(pageToLoad + 1);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError('加载失败，请重试');
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!unlockInView || unlockedRef.current) return;
    unlockedRef.current = true;
    setUnlocked(true);
    void loadPage(1);
  }, [unlockInView, loadPage]);

  useEffect(() => {
    if (!unlocked || !moreInView || !hasMore || isLoading || error) return;
    if (page <= 1 && items.length === 0) return;
    void loadPage(page);
  }, [unlocked, moreInView, hasMore, isLoading, error, page, items.length, loadPage]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return <section className="mt-8 md:mt-10" data-thoughts-column-more="1" aria-labelledby="thoughts-column-more-heading">
    <div ref={unlockRef} className="h-1 w-full" aria-hidden="true" />
    {!unlocked ? <div className="py-6 text-center text-sm text-slate-500">继续下滑查看更多畅想未来</div> :
      <div className="rounded-none md:rounded-2xl border-y md:border border-white/10 bg-[#0f1d4a]/60 backdrop-blur-md p-4 md:p-6">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div><h2 id="thoughts-column-more-heading" className="text-xl md:text-2xl font-bold text-white">更多畅想未来</h2><p className="mt-1 text-sm text-slate-400">同栏目其他文章，下滑可继续加载</p></div>
          <Link href="/thoughts" className="shrink-0 text-sm text-cyan-300/90 hover:text-cyan-200">查看全部</Link>
        </div>
        {items.length > 0 && <div className="flex flex-col gap-4">{items.map((item) => {
          const image = item.coverImage || extractFirstArticleImage(item.content);
          return <ArticleCard key={item.id} article={{
            id: `thoughts-more-${item.id}`, title: item.title, excerpt: plainText(item.summary || item.content).slice(0, 180),
            author: { name: '畅想未来', avatar: '/avatar.svg' }, category: '畅想未来', publishDate: item.date,
            imageUrl: image || undefined, readTime: '', views: 0, link: `/thoughts/${item.slug}`, isSticky: item.isSticky,
          }} />;
        })}</div>}
        {error && <button type="button" onClick={() => void loadPage(items.length ? page : 1)} className="mt-4 w-full rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-300">{error}，点击重试</button>}
        {hasMore && !error && <div ref={moreRef} onClick={() => void loadPage(items.length ? page : 1)} className="group flex min-h-[88px] cursor-pointer justify-center py-6"><div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-6 py-3 text-sm text-slate-400">{isLoading ? <><Loader2 className="h-4 w-4 animate-spin text-indigo-400" />加载中...</> : '加载更多内容'}</div></div>}
        {!hasMore && items.length > 0 && <div className="py-6 text-center text-sm text-slate-600">— 已经到底啦 —</div>}
        {!isLoading && !error && items.length === 0 && !hasMore && <div className="py-10 text-center text-slate-500">暂无其他文章</div>}
      </div>}
  </section>;
}
