
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { Icon } from './Icon';
import {
  DEFAULT_BANNER_ANIMATION_DURATION_SECONDS,
  MAX_BANNER_ANIMATION_DURATION_SECONDS,
  MIN_BANNER_ANIMATION_DURATION_SECONDS,
  type HomeBannerItem,
} from '../../types/banner';

const getAnimationDurationMs = (item?: HomeBannerItem) => {
  const duration = Number(item?.animationDuration ?? DEFAULT_BANNER_ANIMATION_DURATION_SECONDS);
  const safeDuration = Number.isFinite(duration)
    ? Math.min(MAX_BANNER_ANIMATION_DURATION_SECONDS, Math.max(MIN_BANNER_ANIMATION_DURATION_SECONDS, duration))
    : DEFAULT_BANNER_ANIMATION_DURATION_SECONDS;
  return safeDuration * 1000;
};

// High-contrast status badges based on requested screenshot style
const BADGES = ['热门', '新品', '推荐', '精选', '好礼'];

type SlideTagGroup = { heading: string; tags: string[]; tagLink: string | null };

const DEFAULT_SLIDE_TAG_GROUPS: Record<string, SlideTagGroup> = {
  '你好，未来！': {
    heading: '本站主要探索',
    tags: ['AI', '大模型', 'AI Coding', '具身智能', '智能体', 'Claude Code', 'Anthropic', 'GEO'],
    tagLink: null,
  },
  '我是豆宝平': {
    heading: '我最擅长',
    tags: ['ChatGPT', 'Codex', 'Grok Bot', 'Google AI Studio', 'Suno AI', '即梦', 'AI音乐', 'Trae等各AI编程工具'],
    tagLink: '/about/author',
  },
};

const getSlideTagGroup = (item: HomeBannerItem): SlideTagGroup | null => {
  const savedTags = Array.isArray(item.tags)
    ? Array.from(new Set(item.tags.map(tag => String(tag).trim()).filter(Boolean)))
    : [];

  if (savedTags.length > 0) {
    return {
      heading: item.tagHeading?.trim() || '',
      tags: savedTags,
      tagLink: item.tagLink?.trim() || null,
    };
  }

  return DEFAULT_SLIDE_TAG_GROUPS[item.title.trim()] || null;
};

interface BannerProps {
  isSidebarCollapsed: boolean;
  initialItems?: HomeBannerItem[];
  showGalleryTitle?: boolean;
}

const Banner: React.FC<BannerProps> = ({ isSidebarCollapsed, initialItems = [], showGalleryTitle = false }) => {
  // Server-provided items make the hero content and media discoverable in the
  // initial HTML, instead of waiting for hydration plus another API round trip.
  const [bannerItems, setBannerItems] = useState<HomeBannerItem[]>(initialItems);
  
  // Default banner items for fallback
  const DEFAULT_BANNER_ITEMS = [
    {
      id: 'default-1',
      image: 'https://picsum.photos/id/1015/1600/600',
      title: '探索 AI 的无限可能',
      subtitle: '人工智能正在重塑我们的工作与生活方式，为您带来前所未有的效率提升。',
      link: '/hot'
    },
    {
      id: 'default-2',
      image: 'https://picsum.photos/id/1016/1600/600',
      title: '智能创作助手',
      subtitle: '释放创意潜能，让灵感触手可及。从文字到图像，AI 助您一臂之力。',
      link: '/thoughts'
    },
    {
      id: 'default-3',
      image: 'https://picsum.photos/id/1018/1600/600',
      title: '前沿技术资讯',
      subtitle: '实时掌握全球科技动态与行业趋势，洞察未来发展方向。',
      link: '/updates'
    }
  ];

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const [lastIndex, setLastIndex] = useState<number | null>(null);
  const [failedIds, setFailedIds] = useState<any>(new Set());
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const scrollingOverlayRef = useRef<HTMLDivElement | null>(null);
  const [isPageActive, setIsPageActive] = useState(true);

  // Reset refs when banner items change
  useEffect(() => {
    videoRefs.current = videoRefs.current.slice(0, bannerItems.length);
  }, [bannerItems]);

  useEffect(() => {
    const updatePageActivity = () => {
      setIsPageActive(document.visibilityState === 'visible' && document.hasFocus());
    };
    const deactivate = () => setIsPageActive(false);

    updatePageActivity();
    document.addEventListener('visibilitychange', updatePageActivity);
    window.addEventListener('focus', updatePageActivity);
    window.addEventListener('blur', deactivate);
    window.addEventListener('pagehide', deactivate);
    return () => {
      document.removeEventListener('visibilitychange', updatePageActivity);
      window.removeEventListener('focus', updatePageActivity);
      window.removeEventListener('blur', deactivate);
      window.removeEventListener('pagehide', deactivate);
    };
  }, []);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 768px)');
    let animationFrame: number | null = null;
    const updateHeroPosition = () => {
      animationFrame = null;
      const overlay = scrollingOverlayRef.current;
      if (!overlay) return;
      overlay.style.transform = desktopQuery.matches ? `translate3d(0, ${-window.scrollY}px, 0)` : '';
    };
    const requestHeroPosition = () => {
      if (animationFrame == null) animationFrame = window.requestAnimationFrame(updateHeroPosition);
    };

    updateHeroPosition();
    window.addEventListener('scroll', requestHeroPosition, { passive: true });
    desktopQuery.addEventListener('change', requestHeroPosition);
    return () => {
      window.removeEventListener('scroll', requestHeroPosition);
      desktopQuery.removeEventListener('change', requestHeroPosition);
      if (animationFrame != null) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  // Only the active desktop slide may play sound. If unmuted autoplay is
  // blocked, immediately retry muted so the animation still plays.
  useEffect(() => {
    const prefersMutedPlayback = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    videoRefs.current.forEach((video, index) => {
      if (!video) return;

      if (index !== currentIndex || !isPageActive) {
        video.pause();
        video.currentTime = 0;
        video.muted = true;
        return;
      }

      video.muted = prefersMutedPlayback || !Boolean(bannerItems[index]?.playSound);
      void video.play().catch(() => {
        video.muted = true;
        void video.play().catch(() => {});
      });
    });
  }, [currentIndex, bannerItems, isPageActive]);

  useEffect(() => () => {
    videoRefs.current.forEach(video => {
      if (!video) return;
      video.pause();
      video.muted = true;
      video.removeAttribute('src');
      video.load();
    });
  }, []);

  useEffect(() => {
    if (initialItems.length > 0) {
      try {
        sessionStorage.setItem('home_banner_items', JSON.stringify(initialItems));
        const idx = parseInt(sessionStorage.getItem('home_banner_index') || '0', 10);
        if (!Number.isNaN(idx) && idx >= 0 && idx < initialItems.length) setCurrentIndex(idx);
      } catch {}
      return;
    }

    const fetchBanners = async () => {
      try {
        const res = await fetch('/api/home/banner');
        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            setBannerItems(data);
            try {
              sessionStorage.setItem('home_banner_items', JSON.stringify(data));
            } catch {}
          } else {
            setBannerItems(DEFAULT_BANNER_ITEMS);
          }
        } else {
          setBannerItems(DEFAULT_BANNER_ITEMS);
        }
      } catch (error) {
        setBannerItems(DEFAULT_BANNER_ITEMS);
      }
    };

    try {
      const cached = sessionStorage.getItem('home_banner_items');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setBannerItems(parsed);
          const idxStr = sessionStorage.getItem('home_banner_index') || '0';
          const idx = parseInt(idxStr, 10);
          if (!Number.isNaN(idx) && idx >= 0 && idx < parsed.length) {
            setCurrentIndex(idx);
          }
        }
      }
    } catch {}

    // Exactly one request: cached content paints immediately, then refreshes silently.
    // Without cache, the branded visual shell remains visible until data arrives.
    void fetchBanners();
  }, [initialItems]);


  const handleNext = useCallback(() => {
    if (isTransitioning) return;
    if (bannerItems.length === 0) return;
    setIsTransitioning(true);
    setLastIndex(currentIndex);
    setCurrentIndex((prev) => (prev + 1) % bannerItems.length);
    setProgress(0);
    startTimeRef.current = Date.now();
    setTimeout(() => setIsTransitioning(false), 600);
  }, [isTransitioning, bannerItems.length, currentIndex]);

  useEffect(() => {
    if (!isPageActive) return;
    startTimeRef.current = Date.now();
    setProgress(0);
    const tick = () => {
      if (bannerItems.length === 0) return;
      const elapsed = Date.now() - startTimeRef.current;
      const duration = getAnimationDurationMs(bannerItems[currentIndex]);
      const newProgress = Math.min((elapsed / duration) * 100, 100);
      setProgress(newProgress);
      if (newProgress >= 100) {
        handleNext();
      }
    };
    timerRef.current = window.setInterval(tick, 120);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [handleNext, currentIndex, bannerItems, isPageActive]);

  useEffect(() => {
    try {
      sessionStorage.setItem('home_banner_index', String(currentIndex));
    } catch {}
  }, [currentIndex]);

  const selectSlide = (index: number) => {
    if (index === currentIndex || isTransitioning) return;
    setIsTransitioning(true);
    setLastIndex(currentIndex);
    setCurrentIndex(index);
    setProgress(0);
    startTimeRef.current = Date.now();
    setTimeout(() => setIsTransitioning(false), 600);
  };

  const isVideo = (url: string) => {
    if (!url) return false;
    // Remove query params if any
    const cleanUrl = url.split('?')[0];
    const ext = cleanUrl.split('.').pop()?.toLowerCase();
    return ['mp4', 'webm', 'mov'].includes(ext || '');
  };

  const getSecureUrl = (url: string) => {
    if (!url) return '';
    
    // Special handling for Qiniu HTTP domain to use proxy
    if (url.includes('tasxeofyu.hd-bkt.clouddn.com') && url.startsWith('http://')) {
      return `/api/video-proxy?url=${encodeURIComponent(url)}`;
    }
    
    // Force HTTPS for known CDN domains or all URLs if preferred
    if (url.startsWith('http://')) {
      return url.replace('http://', 'https://');
    }
    return url;
  };

  return (
    <div className="site-home-banner relative w-full h-[360px] md:h-[510px] overflow-hidden md:overflow-visible bg-[#02103d] transition-all duration-500">
      <div className="hero-tech-grid" aria-hidden="true" />
      <div className="hero-orbit hero-orbit-one" aria-hidden="true" />
      <div className="hero-orbit hero-orbit-two" aria-hidden="true" />
      {bannerItems.length === 0 && (
        <div className="banner-loading-shell absolute inset-0" aria-hidden="true">
          <div className="banner-loading-glow" />
        </div>
      )}
      {/* Background Slides */}
      <div className="absolute inset-0 w-full h-full">
        {bannerItems.map((item, index) => {
          // Keep only the visible slide (and the outgoing slide during a
          // transition) mounted. Mounting adjacent autoplay videos caused all
          // of them to compete with critical CSS and JavaScript on first load.
          const isCurrent = index === currentIndex;
          const shouldRender = isCurrent || (isTransitioning && index === lastIndex);

          if (!shouldRender) return null;

          return (
            <div
              key={item.id}
              className={`absolute inset-0 transition-all duration-1000 ease-out ${
                index === currentIndex ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-105 z-0'
              }`}
            >
              {failedIds.has(item.id) ? (
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(6,182,212,0.18),transparent_38%),linear-gradient(135deg,#020617,#0f172a)] z-0" />
              ) : null}
              
              {isVideo(item.image) ? (
                  <video
                      key={item.image} // Re-mount if URL changes
                      ref={el => {
                        videoRefs.current[index] = el;
                      }}
                      src={getSecureUrl(item.image)}
                      className="w-full h-full object-cover"
                      autoPlay={isCurrent && isPageActive}
                      muted
                      loop
                      playsInline
                      preload={isCurrent ? "metadata" : "none"}
                      onError={() => {
                        try {
                          setFailedIds((prev: Set<any>) => new Set(prev).add(item.id));
                        } catch {}
                      }}
                  />
              ) : (
                  <img 
                    src={getSecureUrl(item.image)} 
                    alt={item.title} 
                    className="w-full h-full object-cover"
                    loading={isCurrent ? "eager" : "lazy"}
                    fetchPriority={isCurrent ? "high" : "auto"}
                    decoding="async"
                    onError={() => {
                      try {
                        setFailedIds((prev: Set<any>) => new Set(prev).add(item.id));
                      } catch {}
                    }}
                  />
              )}
              <div className="site-banner-overlay-full absolute inset-0 bg-[#02103d]/55 md:bg-transparent z-10" />
              <div className="site-banner-overlay-gradient absolute inset-y-0 left-0 w-full md:w-[62%] bg-gradient-to-r from-[#02103d] via-[#02103d]/80 to-transparent z-10" />
            </div>
          );
        })}
      </div>

      {/* Main copy and the 76px footer move together over the fixed media. */}
      <div ref={scrollingOverlayRef} className="absolute inset-0 z-20 md:will-change-transform">
      <div className={`relative h-full flex items-center justify-center md:justify-start transition-all duration-500 px-5 pt-4 md:pt-0 md:pb-[76px] ${isSidebarCollapsed ? 'md:pl-28' : 'md:pl-80'} md:pr-12`}>
        <div className="container mx-auto">
          <div className="max-w-3xl flex flex-col items-center md:items-start text-center md:text-left mx-auto md:mx-0">
            {bannerItems.map((item, index) => {
              const tagGroup = getSlideTagGroup(item);
              return (
              <div
                key={item.id}
                className={`transition-all duration-700 delay-100 ${
                  index === currentIndex 
                    ? 'opacity-100 translate-x-0' 
                    : 'opacity-0 -translate-x-12 absolute inset-0 pointer-events-none'
                }`}
              >
                {index === currentIndex && (
                  <>
                    <div className="mb-2 flex items-center justify-center gap-2.5 md:mb-4 md:justify-start">
                      <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full shadow-[0_0_14px_rgba(34,211,238,0.9)]"></div>
                      <span className="text-[10px] text-cyan-300 font-black tracking-[0.28em] bg-cyan-950/45 px-3 py-1 rounded-full border border-cyan-400/20">
                        AI 洞察 · 企业实践
                      </span>
                    </div>
                    
                    {item.title.trim() === '你好，未来！' ? (
                      <div className="mb-2 text-center text-[32px] font-black leading-[1.05] tracking-tighter text-white drop-shadow-2xl line-clamp-2 md:mb-4 md:text-left md:text-6xl md:leading-[1.08]">{item.title}</div>
                    ) : (
                      <h1 className="mb-2 text-center text-[32px] font-black leading-[1.05] tracking-tighter text-white drop-shadow-2xl line-clamp-2 md:mb-4 md:text-left md:text-6xl md:leading-[1.08]">{item.title}</h1>
                    )}
                    
                    <p className="mx-auto mb-2 max-w-2xl text-center text-xs font-medium leading-snug text-slate-200/90 drop-shadow-lg line-clamp-2 md:mx-0 md:mb-3 md:text-left md:text-lg md:leading-relaxed">
                      {item.subtitle || '聚合人工智能前沿动态，持续发现技术与产业的新可能。'}
                    </p>

                    {tagGroup && (
                      <div className="mx-auto mb-3 max-w-3xl md:mx-0 md:mb-4">
                        {tagGroup.heading && (
                          <div className="mb-1.5 inline-block rounded-sm bg-red-600 px-2 py-1 text-[9px] font-bold leading-tight text-white md:text-xs">
                            {tagGroup.heading}
                          </div>
                        )}
                        <div className="flex flex-wrap justify-center gap-1 md:justify-start md:gap-1.5">
                          {tagGroup.tags.map((tag) => (
                            <a
                              key={tag}
                              href={tagGroup.tagLink || `/tags/${encodeURIComponent(tag)}`}
                              className="rounded-full border border-white/40 bg-transparent px-2 py-0.5 text-[9px] font-semibold leading-tight text-slate-100 transition-colors hover:border-white/70 hover:text-white md:px-2.5 md:py-1 md:text-[11px]"
                            >
                              {tag}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start md:gap-3">
                      <a 
                        href="/contact"
                        className="hero-cta group/btn relative z-0 flex items-center gap-2 overflow-hidden rounded-full bg-slate-950/30 px-5 py-2 text-xs font-bold text-white transition-all hover:bg-white/5 md:px-7 md:py-3 md:text-base"
                      >
                        <div 
                          className="absolute inset-0 z-[-1] rounded-full pointer-events-none" 
                          style={{
                            padding: '2px',
                            background: 'linear-gradient(to bottom, #00FFCC, #00E5FF, #00B8FF, #0091FF, #E0FFFF)',
                            backgroundSize: '100% 200%',
                            animation: 'gestureGradientFlow 3s linear infinite',
                            mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                            maskComposite: 'exclude',
                            WebkitMaskComposite: 'xor',
                          }}
                        />
                        合作咨询
                        <Icon name="ChevronRight" className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
                      </a>
                      <a
                        href={item.link && item.link !== '#' ? item.link : '/hot'}
                        className="rounded-full border border-white/35 px-5 py-2 text-xs font-bold text-white transition-colors hover:border-white hover:bg-white/10 md:px-6 md:py-3 md:text-base"
                      >
                        浏览内容
                      </a>
                    </div>
                  </>
                )}
              </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Shared 76px desktop footer: gallery heading left, signal controls right. */}
      <div className={`absolute bottom-0 right-0 z-[40] hidden h-[76px] items-center overflow-hidden bg-slate-950/5 px-4 backdrop-blur-md md:flex transition-all duration-500 ${isSidebarCollapsed ? 'left-20' : 'left-72'}`}>
        {showGalleryTitle && (
          <div className="shrink-0 pr-6">
            <p className="mb-0.5 text-xs font-black uppercase tracking-[0.24em] text-cyan-300">从洞察到实践</p>
            <h2 id="service-gallery-title-desktop" className="text-2xl font-black leading-tight tracking-tight text-white">服务与案例</h2>
          </div>
        )}
        <div className="signal-tabs ml-auto hidden h-full min-w-0 flex-row items-center justify-end gap-4 py-2 pl-6 pr-8 lg:flex">
          {bannerItems.map((item, index) => (
            <button
              key={item.id}
              onClick={() => selectSlide(index)}
              className={`group relative w-64 px-3 py-2 flex flex-col items-start text-left transition-all duration-500 rounded-lg ${
                index === currentIndex ? 'scale-100 bg-white/5' : 'hover:bg-white/5 opacity-60 hover:opacity-100'
              }`}
            >
              {index === currentIndex && (
                <motion.div
                  layoutId="active-nav-bg"
                  className="absolute inset-0 bg-white/10 backdrop-blur-sm rounded-lg border border-white/10"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
              <div className="relative z-10 flex items-center gap-3.5 mb-1.5 w-full">
                <span className={`shrink-0 w-10 h-5 flex items-center justify-center rounded text-[12px] font-black text-white transition-all duration-500 ${
                  index === currentIndex ? 'bg-red-600 shadow-[0_4px_10px_rgba(220,38,38,0.4)]' : 'bg-slate-700'
                }`}>
                  {BADGES[index % BADGES.length]}
                </span>
                <p className={`text-[13px] font-bold tracking-tight transition-all truncate flex-1 ${
                  index === currentIndex ? 'text-white' : 'text-slate-300 group-hover:text-white'
                }`}>
                  {item.title}
                </p>
              </div>
              <div className="relative w-full h-[2px] bg-white/20 rounded-full overflow-hidden">
                {index === currentIndex && (
                  <div className="absolute left-0 top-0 h-full bg-white transition-none shadow-[0_0_8px_rgba(255,255,255,0.8)]" style={{ width: `${progress}%` }} />
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
};

export default Banner;
