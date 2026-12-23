'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './ProductGallery.module.css';

type Story = { id: number; title: string; description: string; altText: string; image: string };

export default function ProductGallery({ initialItems = [] }: { initialItems?: Story[] }) {
  // Keep the gallery's full footprint in the server-rendered page. Previously
  // it appeared only after hydration and shifted the article list by hundreds
  // of pixels on mobile.
  const [stories, setStories] = useState<Story[]>(initialItems);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [transition, setTransition] = useState<{ from: number; direction: 1 | -1; serial: number } | null>(null);
  const activeRef = useRef(0);
  const serialRef = useRef(0);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    if (initialItems.length > 0) return;
    const controller = new AbortController();
    fetch('/api/gallery-stories', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : [])
      .then((items) => { if (Array.isArray(items)) setStories(items); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [initialItems]);

  const selectStory = useCallback((next: number, direction?: 1 | -1) => {
    if (stories.length < 2 || next === activeRef.current) return;
    const from = activeRef.current;
    activeRef.current = next;
    setActive(next);
    setTransition({ from, direction: direction || (next > from ? 1 : -1), serial: ++serialRef.current });
    if (transitionTimer.current) clearTimeout(transitionTimer.current);
    transitionTimer.current = setTimeout(() => setTransition(null), 780);
  }, [stories.length]);

  useEffect(() => {
    if (stories.length < 2 || paused) return;
    const timer = window.setInterval(() => selectStory((activeRef.current + 1) % stories.length, 1), 6000);
    return () => window.clearInterval(timer);
  }, [stories.length, paused, selectStory]);

  useEffect(() => () => { if (transitionTimer.current) clearTimeout(transitionTimer.current); }, []);

  useEffect(() => {
    const list = listRef.current;
    const item = itemRefs.current[active];
    if (!list || !item) return;
    const listRect = list.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const breathingRoom = Math.min(itemRect.height * .8, listRect.height * .3);
    let delta = 0;
    if (itemRect.bottom > listRect.bottom - breathingRoom) {
      delta = itemRect.bottom - listRect.bottom + breathingRoom;
    } else if (itemRect.top < listRect.top + breathingRoom) {
      delta = itemRect.top - listRect.top - breathingRoom;
    }
    if (Math.abs(delta) > 1) {
      list.scrollTo({
        top: list.scrollTop + delta,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  }, [active, stories]);

  const story = stories[active];
  const previousStory = transition ? stories[transition.from] : null;
  const go = (step: 1 | -1) => selectStory((activeRef.current + step + stories.length) % stories.length, step);

  return (
    <section id="product-gallery-title" className={styles.module} aria-label="服务与案例">
      {story && <div className={styles.layout}>
        <div className={styles.hero} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
          <div className={styles.media}>
            {previousStory && <a key={`out-${transition?.serial}`} className={`${styles.slide} ${styles.outgoing} ${transition?.direction === -1 ? styles.reverse : ''}`} href={`/gallery/${previousStory.id}`} tabIndex={-1} aria-hidden="true"><img src={previousStory.image} alt="" /></a>}
            <a key={`in-${story.id}-${transition?.serial || 0}`} className={`${styles.slide} ${transition ? styles.incoming : ''} ${transition?.direction === -1 ? styles.reverse : ''}`} href={`/gallery/${story.id}`} aria-label={`阅读${story.title}详情`}><img src={story.image} alt={story.altText || story.title} loading="lazy" fetchPriority="auto" decoding="async" /></a>
            {transition && <span key={`sweep-${transition.serial}`} className={`${styles.lightSweep} ${transition.direction === -1 ? styles.reverse : ''}`} aria-hidden="true" />}
          </div>
          <div className={styles.shade} />
          <button type="button" className={`${styles.arrow} ${styles.previous}`} onClick={() => go(-1)} aria-label="上一张"><ChevronLeft size={28} strokeWidth={2.2} /></button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={() => go(1)} aria-label="下一张"><ChevronRight size={28} strokeWidth={2.2} /></button>
          <div className={styles.dots} aria-label="选择图文">
            {stories.map((item, index) => <button key={item.id} type="button" className={index === active ? styles.currentDot : ''} onClick={() => selectStory(index)} aria-label={`第 ${index + 1} 张：${item.title}`} aria-current={index === active ? 'true' : undefined} />)}
          </div>
        </div>
        <div ref={listRef} className={styles.list} aria-label="图文目录">
          {stories.map((item, index) => (
            <a
              key={item.id}
              ref={(node) => { itemRefs.current[index] = node; }}
              href={`/gallery/${item.id}`}
              className={`${styles.listItem} ${index === active ? styles.selected : ''}`}
              onClick={(event) => {
                // Keep in-page carousel select for users; real href remains for Baidu/Google crawlers.
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
                  event.preventDefault();
                  selectStory(index);
                }
              }}
              aria-current={index === active ? 'true' : undefined}
            >
              <span className={styles.number}>{String(index + 1).padStart(2, '0')}</span>
              <span className={styles.listText}><strong>{item.title}</strong><small>{item.description}</small></span>
            </a>
          ))}
        </div>
      </div>}
    </section>
  );
}
