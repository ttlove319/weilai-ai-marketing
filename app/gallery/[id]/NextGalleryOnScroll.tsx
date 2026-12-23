'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Calendar, ChevronDown, Loader2, RotateCcw, Tag } from 'lucide-react';
import ArticleContent from '@/app/components/ArticleContent';
import ReadAloudButton from '@/app/components/modern/ReadAloudButton';
import type { GalleryStoryRecord } from '@/app/lib/gallery-stories';
import styles from './NextGalleryOnScroll.module.css';
import GalleryConsultCta from './GalleryConsultCta';

type StoryPreview = Pick<GalleryStoryRecord, 'id' | 'title'>;

type Props = {
  initialId: number;
  initialTitle: string;
  siteName: string;
  stories: StoryPreview[];
};

function ContinuedStory({ story }: { story: GalleryStoryRecord }) {
  const storyId = `gallery-story-${story.id}`;
  const formattedDate = new Date(story.createdAt).toISOString().slice(0, 10);

  return (
    <article
      id={storyId}
      data-gallery-story-id={story.id}
      data-gallery-story-title={story.title}
      aria-labelledby={`${storyId}-title`}
      className={styles.story}
    >
      <div className={styles.divider} aria-hidden="true">
        <span>继续阅读</span>
      </div>
      <div className="article-glass bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
        <div className="relative w-full aspect-video overflow-hidden bg-white/5 border-b border-white/10 shadow-2xl shadow-purple-500/10">
          <Image
            src={story.image}
            alt={story.altText || story.title}
            fill
            className="object-cover hover:scale-105 transition-transform duration-700"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 60vw"
          />
        </div>
        <div className="p-4 md:p-8">
          <h2
            id={`${storyId}-title`}
            className="article-title detail-page-title-gradient w-full max-w-none text-left text-2xl md:text-3xl lg:text-4xl font-bold leading-tight mb-6"
          >
            {story.title}
          </h2>
          <div className="mb-6 md:mb-10">
            <div className="flex flex-wrap items-center gap-6 text-sm text-gray-400 mb-8">
              <div className="flex items-center gap-2">
                <Calendar size={16} />
                <time dateTime={story.createdAt}>{formattedDate}</time>
              </div>
              <div className="flex items-center gap-2"><span className="text-gray-500">作者</span><span>未来已来编辑部</span></div>
              <Link href="/#product-gallery-title" className="inline-flex items-center text-gray-400 hover:text-white transition-colors group text-sm md:text-base">
                <ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" />返回图文动态
              </Link>
            </div>
            {story.content && (
              <div className="mb-8">
                <ReadAloudButton articleId={`gallery-${story.id}`} contentSelector={`#${storyId} .article-content`} />
              </div>
            )}
            {story.highlights.length > 0 && (
              <div className="article-tags flex flex-wrap gap-2 mb-8">
                {story.highlights.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 text-sm border border-purple-500/20">
                    <Tag size={14} />{tag}
                  </span>
                ))}
              </div>
            )}
            <div className="article-summary px-4 py-3 bg-blue-500/10 border-l-4 border-blue-500 rounded-r-lg mb-8">
              <p className="text-blue-200 italic leading-relaxed">{story.description}</p>
            </div>
            <ArticleContent content={story.content} className="prose prose-invert prose-lg max-w-none" />
            <GalleryConsultCta storyId={story.id} title={story.title} />
          </div>
        </div>
      </div>
    </article>
  );
}

export default function NextGalleryOnScroll({ initialId, initialTitle, siteName, stories }: Props) {
  const markerRef = useRef<HTMLAnchorElement>(null);
  const loadingRef = useRef(false);
  const [loadedStories, setLoadedStories] = useState<GalleryStoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const nextStory = stories[loadedStories.length];

  const loadNext = useCallback(async () => {
    if (loadingRef.current) return;
    const preview = stories[loadedStories.length];
    if (!preview) return;

    loadingRef.current = true;
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/gallery-stories?id=${preview.id}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const story = await response.json() as GalleryStoryRecord;
      if (story.id !== preview.id || !story.title || !story.image) throw new Error('Invalid gallery story');

      setLoadedStories((current) => current.some((item) => item.id === story.id) ? current : [...current, story]);
    } catch {
      setError('下一篇加载失败，请重试');
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, [loadedStories.length, stories]);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker || !nextStory || error) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadNext();
      },
      { rootMargin: '0px 0px 280px', threshold: 0.15 },
    );

    observer.observe(marker);
    return () => observer.disconnect();
  }, [error, loadNext, nextStory]);

  useEffect(() => {
    let frame = 0;
    let activeId = Number(window.location.pathname.split('/').pop()) || initialId;

    const syncActiveStory = () => {
      frame = 0;
      const readingLine = Math.min(240, window.innerHeight * 0.28);
      const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-gallery-story-id]'));
      let active = sections[0];

      for (const section of sections) {
        if (section.getBoundingClientRect().top <= readingLine) active = section;
        else break;
      }

      if (!active) return;
      const id = Number(active.dataset.galleryStoryId);
      const title = active.dataset.galleryStoryTitle || initialTitle;
      if (!id || id === activeId) return;

      activeId = id;
      window.history.replaceState(window.history.state, '', `/gallery/${id}`);
      document.title = `${title} | ${siteName}`;
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(syncActiveStory);
    };

    syncActiveStory();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [initialId, initialTitle, loadedStories.length, siteName]);

  return (
    <div className={styles.reader}>
      {loadedStories.map((story) => <ContinuedStory key={story.id} story={story} />)}

      {nextStory ? (
        <Link
          ref={markerRef}
          href={`/gallery/${nextStory.id}`}
          className={styles.prompt}
          aria-busy={isLoading}
          onClick={(event) => {
            event.preventDefault();
            void loadNext();
          }}
        >
          <span className={styles.icon} aria-hidden="true">
            {isLoading ? <Loader2 size={24} className={styles.spinner} /> : error ? <RotateCcw size={22} /> : <ChevronDown size={26} strokeWidth={2.2} />}
          </span>
          <span className={styles.copy}>
            <strong>{error || (isLoading ? '正在载入下一篇…' : '继续下滑，无缝阅读下一篇')}</strong>
            <small>下一篇 · {nextStory.title}</small>
          </span>
        </Link>
      ) : (
        <div className={styles.end}>
          <span>已读完全部图文动态</span>
          <Link href="/#product-gallery-title">返回图文动态</Link>
        </div>
      )}
    </div>
  );
}
