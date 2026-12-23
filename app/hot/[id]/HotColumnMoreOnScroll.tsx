'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import ArticleCard from '../../components/modern/ArticleCard';
import { richTextToPlainText } from '../../utils/textUtils';
import type { HotArticle } from '../HotArticleList';

type Props = {
  currentId: number;
};

const PAGE_SIZE = 10;

export default function HotColumnMoreOnScroll({ currentId }: Props) {
  const [unlocked, setUnlocked] = useState(false);
  const [articles, setArticles] = useState<HotArticle[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const seenIds = useRef(new Set<number>([currentId]));
  const isLoadingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const unlockOnce = useRef(false);

  const { ref: unlockRef, inView: unlockInView } = useInView({
    rootMargin: '0px 0px 120px',
    threshold: 0.05,
    triggerOnce: true,
  });

  const { ref: moreRef, inView: moreInView } = useInView({
    rootMargin: '200px',
    threshold: 0,
  });

  const loadPage = useCallback(async (pageToLoad: number) => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    setIsLoading(true);
    setError('');
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const url = `/api/hot-articles?page=${pageToLoad}&limit=${PAGE_SIZE}`;
      const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const nextArticles: HotArticle[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
          ? payload.items
          : [];

      const unique = nextArticles.filter((article) => {
        const id = Number(article.id);
        if (!Number.isFinite(id) || seenIds.current.has(id)) return false;
        seenIds.current.add(id);
        return true;
      });

      if (unique.length) {
        setArticles((current) => [...current, ...unique]);
      }

      if (nextArticles.length < PAGE_SIZE) {
        setHasMore(false);
      } else {
        setPage(pageToLoad + 1);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError('加载失败，请重试');
    } finally {
      setIsLoading(false);
      isLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!unlockInView || unlockOnce.current) return;
    unlockOnce.current = true;
    setUnlocked(true);
    void loadPage(1);
  }, [unlockInView, loadPage]);

  useEffect(() => {
    if (!unlocked || !moreInView || !hasMore || isLoading || error) return;
    if (page <= 1 && articles.length === 0) return;
    void loadPage(page);
  }, [unlocked, moreInView, hasMore, isLoading, error, page, articles.length, loadPage]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return (
    <section
      className="mt-8 md:mt-10"
      data-hot-column-more="1"
      aria-labelledby="hot-column-more-heading"
    >
      <div ref={unlockRef} className="h-1 w-full" aria-hidden="true" />

      {!unlocked ? (
        <div className="py-6 text-center text-sm text-slate-500">继续下滑查看更多行业热点</div>
      ) : (
        <div className="rounded-none md:rounded-2xl border-y md:border border-white/10 bg-[#0f1d4a]/60 backdrop-blur-md p-4 md:p-6">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <h2 id="hot-column-more-heading" className="text-xl md:text-2xl font-bold text-white">
                更多行业热点
              </h2>
              <p className="mt-1 text-sm text-slate-400">同栏目其他文章，下滑可继续加载</p>
            </div>
            <Link
              href="/hot"
              className="shrink-0 text-sm text-cyan-300/90 hover:text-cyan-200 transition-colors"
            >
              查看全部
            </Link>
          </div>

          {articles.length > 0 && (
            <div className="flex flex-col gap-4">
              {articles.map((article) => {
                const published = new Date(article.publishedAt || article.createdAt);
                const publishDate = Number.isNaN(published.getTime())
                  ? ''
                  : published
                      .toLocaleDateString('zh-CN', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                      })
                      .replaceAll('/', '-');
                return (
                  <div key={article.id}>
                    <h3 className="sr-only">{article.title}</h3>
                    <ArticleCard
                      article={{
                        id: `hot-more-${article.id}`,
                        title: article.title,
                        excerpt: richTextToPlainText(article.summary || ''),
                        author: {
                          name:
                            article.author ||
                            article.taskName ||
                            article.source ||
                            'AI 动态速报',
                          avatar: article.authorAvatar || '/avatar.svg',
                        },
                        category: '热点',
                        publishDate,
                        imageUrl: article.coverImage || undefined,
                        readTime: '',
                        views: article.views || 0,
                        link: `/hot/${article.id}`,
                        isSticky: article.isSticky,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <button
              type="button"
              onClick={() => void loadPage(articles.length ? page : 1)}
              className="mt-4 w-full rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-300 hover:border-indigo-500/30"
            >
              {error}，点击重试
            </button>
          )}

          {hasMore && !error && (
            <div
              ref={moreRef}
              className="group flex min-h-[88px] cursor-pointer justify-center py-6"
              onClick={() => void loadPage(articles.length ? page : 1)}
            >
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-6 py-3 text-sm text-slate-400 transition-all group-hover:border-indigo-500/30 group-hover:bg-white/10">
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                    <span>加载中...</span>
                  </>
                ) : (
                  <span>加载更多内容</span>
                )}
              </div>
            </div>
          )}

          {!hasMore && articles.length > 0 && (
            <div className="py-6 text-center text-sm text-slate-600">— 已经到底啦 —</div>
          )}

          {!isLoading && !error && unlocked && articles.length === 0 && !hasMore && (
            <div className="py-10 text-center text-slate-500">暂无其他文章</div>
          )}
        </div>
      )}
    </section>
  );
}
