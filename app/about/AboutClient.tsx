'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, HelpCircle, Target, Eye, Cpu, ArrowRight } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import DOMPurify from 'isomorphic-dompurify';
import Link from 'next/link';

const IconComponent = ({ name }: { name?: string }) => {
  if (!name) return null;
  // @ts-expect-error Lucide's icon registry is intentionally indexed by CMS data.
  const Icon = LucideIcons[name];
  if (!Icon) return <HelpCircle size={20} />;
  return <Icon size={20} />;
};

type AboutSection = { title: string; bodyHtml: string };

/** Split mission/CMS HTML on <h2> so each block can render as a card. */
function parseAboutSections(rawHtml: string): AboutSection[] {
  const cleaned = (rawHtml || '')
    .replace(/<\/?section[^>]*>/gi, ' ')
    .trim();
  if (!cleaned) return [];

  const chunks = cleaned.split(/<h2\b[^>]*>/i).map((s) => s.trim()).filter(Boolean);
  const sections: AboutSection[] = [];

  for (const chunk of chunks) {
    const m = chunk.match(/^(.*?)<\/h2>([\s\S]*)$/i);
    if (m) {
      const title = m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
      const bodyHtml = m[2].trim();
      if (title || bodyHtml) sections.push({ title, bodyHtml });
    } else if (!chunk.match(/^<h[1-6]\b/i)) {
      sections.push({ title: '', bodyHtml: chunk });
    }
  }
  return sections;
}

function sectionAccent(title: string, idx: number) {
  if (/使命|介绍/.test(title)) {
    return {
      Icon: Target,
      bar: 'border-l-purple-500',
      iconWrap: 'bg-purple-500/15 text-purple-300 border-purple-500/25',
    };
  }
  if (/愿景/.test(title)) {
    return {
      Icon: Eye,
      bar: 'border-l-cyan-400',
      iconWrap: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
    };
  }
  if (/近期|升级|能力/.test(title)) {
    return {
      Icon: Sparkles,
      bar: 'border-l-emerald-400',
      iconWrap: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
    };
  }
  if (/系统|管理|智能网站/.test(title)) {
    return {
      Icon: Cpu,
      bar: 'border-l-blue-400',
      iconWrap: 'bg-blue-500/15 text-blue-300 border-blue-500/25',
    };
  }
  const fallback = [
    {
      Icon: Sparkles,
      bar: 'border-l-purple-500',
      iconWrap: 'bg-purple-500/15 text-purple-300 border-purple-500/25',
    },
    {
      Icon: Sparkles,
      bar: 'border-l-cyan-400',
      iconWrap: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
    },
    {
      Icon: Sparkles,
      bar: 'border-l-blue-400',
      iconWrap: 'bg-blue-500/15 text-blue-300 border-blue-500/25',
    },
  ];
  return fallback[idx % 3];
}

type AuthorEntry = { name: string; description: string; avatar: string };

export default function AboutClient({ initialPage, author }: { initialPage?: any; author?: AuthorEntry }) {
  const [page, setPage] = useState<any>(initialPage || null);
  const [loading, setLoading] = useState(!initialPage);

  useEffect(() => {
    if (initialPage) return;
    (async () => {
      try {
        const res = await fetch('/api/single-pages/about-platform');
        if (res.ok) {
          const data = await res.json();
          setPage(data);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [initialPage]);

  const sections = useMemo(
    () => parseAboutSections(page?.content || ''),
    [page?.content]
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }
  if (!page) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Page not found
      </div>
    );
  }

  // Document <title> / meta description come only from app/about/page.tsx metadata (single title).

  let features: any[] = [];
  try {
    features = page.features
      ? typeof page.features === 'string'
        ? JSON.parse(page.features)
        : page.features
      : [];
  } catch (e) {
    console.error('Error parsing features:', e);
  }

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  const cardGradients = [
    {
      bg: 'from-blue-600/20 to-purple-600/20',
      border: 'border-blue-500/30 hover:border-blue-400/60',
      icon: 'bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-blue-500/30',
      glow: 'group-hover:shadow-[0_0_40px_-10px_rgba(59,130,246,0.5)]',
    },
    {
      bg: 'from-emerald-600/20 to-teal-600/20',
      border: 'border-emerald-500/30 hover:border-emerald-400/60',
      icon: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/30',
      glow: 'group-hover:shadow-[0_0_40px_-10px_rgba(16,185,129,0.5)]',
    },
    {
      bg: 'from-orange-600/20 to-red-600/20',
      border: 'border-orange-500/30 hover:border-orange-400/60',
      icon: 'bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-orange-500/30',
      glow: 'group-hover:shadow-[0_0_40px_-10px_rgba(249,115,22,0.5)]',
    },
    {
      bg: 'from-pink-600/20 to-rose-600/20',
      border: 'border-pink-500/30 hover:border-pink-400/60',
      icon: 'bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-pink-500/30',
      glow: 'group-hover:shadow-[0_0_40px_-10px_rgba(236,72,153,0.5)]',
    },
    {
      bg: 'from-violet-600/20 to-fuchsia-600/20',
      border: 'border-violet-500/30 hover:border-violet-400/60',
      icon: 'bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-violet-500/30',
      glow: 'group-hover:shadow-[0_0_40px_-10px_rgba(139,92,246,0.5)]',
    },
    {
      bg: 'from-cyan-600/20 to-blue-600/20',
      border: 'border-cyan-500/30 hover:border-cyan-400/60',
      icon: 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-cyan-500/30',
      glow: 'group-hover:shadow-[0_0_40px_-10px_rgba(6,182,212,0.5)]',
    },
  ];

  return (
    <div className="min-h-screen text-white pt-10 pb-20 relative overflow-hidden bg-[#02103d]">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)]"></div>
        <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-indigo-900/20 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[70%] h-[70%] bg-blue-900/10 rounded-full blur-[120px]"></div>
        <div className="absolute top-[20%] right-[20%] w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[100px]"></div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="mb-8 md:mb-10"
        >
          <Link
            href="/about/author"
            className="group flex items-center gap-4 rounded-2xl border border-cyan-300/20 bg-[#0f1d4a]/80 p-4 shadow-lg backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-cyan-300/45 hover:bg-[#132558]/90 sm:gap-5 sm:p-5"
          >
            <img
              src={author?.avatar || '/images/author-profile-2026.png'}
              alt={`${author?.name || '豆宝平'}个人头像`}
              className="h-16 w-16 shrink-0 rounded-2xl border border-white/10 object-cover object-top sm:h-20 sm:w-20"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">About me</p>
              <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">{author?.name || '豆宝平AI'}</h2>
              <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-300 sm:text-base">
                {author?.description || 'AI 全栈开发者与 AIGC 创作者，专注人工智能应用开发与数字体验创新。'}
              </p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-cyan-300 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </motion.div>

        {/* Hero: badge + single page h1 only (SEO title stays in metadata) */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="mb-12 md:mb-14 text-left md:text-center"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 mb-5 backdrop-blur-sm">
            <Sparkles size={16} />
            <span className="text-sm font-medium tracking-wide uppercase">
              AI Powered Platform
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight drop-shadow-lg max-w-3xl md:mx-auto leading-tight">
            {page.title}
          </h1>
        </motion.div>

        {/* Mission / vision sections as readable cards — existing copy only */}
        {sections.length > 0 && (
          <motion.div
            initial="hidden"
            animate="show"
            variants={container}
            className="space-y-5 md:space-y-6 mb-16 md:mb-20"
          >
            {sections.map((section, idx) => {
              const accent = sectionAccent(section.title, idx);
              const SectionIcon = accent.Icon;
              const safeBody = DOMPurify.sanitize(section.bodyHtml || '');
              if (!section.title && !safeBody) return null;
              return (
                <motion.section
                  key={`${section.title}-${idx}`}
                  variants={item}
                  className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f1d4a]/75 backdrop-blur-md shadow-lg border-l-4 ${accent.bar}`}
                >
                  <div className="p-5 sm:p-6 md:p-8">
                    {section.title && (
                      <div className="flex items-start gap-3 mb-4">
                        <div
                          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accent.iconWrap}`}
                        >
                          <SectionIcon size={18} />
                        </div>
                        <h2 className="text-xl md:text-2xl font-bold text-white leading-snug m-0">
                          {section.title}
                        </h2>
                      </div>
                    )}
                    {safeBody && (
                      <div
                        className="about-prose prose prose-invert prose-base md:prose-lg max-w-none text-gray-300 leading-relaxed prose-p:my-3 prose-p:leading-relaxed prose-p:text-gray-300 prose-headings:text-white prose-a:text-cyan-300 prose-strong:text-white prose-li:my-1 prose-ul:my-3 prose-ol:my-3 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                        dangerouslySetInnerHTML={{ __html: safeBody }}
                      />
                    )}
                  </div>
                </motion.section>
              );
            })}
          </motion.div>
        )}

        {features.length > 0 && (
          <>
            <div className="mb-8 md:mb-10 text-left md:text-center">
              <h2 className="text-2xl md:text-3xl font-bold text-white">
                平台能力一览
              </h2>
              <p className="mt-2 text-gray-400 text-sm md:text-base">
                下方卡片按能力分类展示，避免在介绍段落中重复罗列。
              </p>
            </div>
            <motion.div
              variants={container}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8"
            >
              {features.map((feature: any, idx: number) => {
                const pendingKeywords = ['待开发', 'Coming Soon', '计划中'];
                const isPending =
                  pendingKeywords.some(
                    (k) =>
                      feature.title.includes(k) ||
                      feature.description.includes(k)
                  ) || feature.description.includes('后续开发');

                const style = isPending
                  ? {
                      bg: 'from-gray-800/80 to-gray-950/80',
                      border:
                        'border-gray-800 border-dashed hover:border-gray-700',
                      icon: 'bg-gradient-to-br from-gray-700 to-gray-900 text-white shadow-gray-500/30 border border-gray-700',
                      glow: '',
                    }
                  : cardGradients[idx % cardGradients.length];

                return (
                  <motion.div
                    key={idx}
                    variants={item}
                    whileHover={{ scale: 1.03 }}
                    className={`group relative bg-gradient-to-br ${style.bg} backdrop-blur-xl border ${
                      isPending
                        ? 'border-dashed border-gray-800'
                        : style.border
                    } p-7 md:p-8 rounded-3xl transition-all duration-500 hover:shadow-2xl ${style.glow} overflow-hidden`}
                  >
                    <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                    <div
                      className={`relative z-10 flex flex-col h-full items-center text-center ${
                        isPending ? 'grayscale' : ''
                      }`}
                    >
                      <div className="flex items-center justify-center mb-5 w-full relative">
                        <div
                          className={`h-14 w-14 rounded-2xl flex items-center justify-center transition-all duration-500 shadow-lg ${
                            style.icon
                          } ${!isPending && 'group-hover:scale-110'}`}
                        >
                          {feature.icon ? (
                            <IconComponent name={feature.icon} />
                          ) : (
                            <span className="font-mono font-bold text-sm">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                          )}
                        </div>
                        {isPending && (
                          <span className="absolute top-0 right-0 text-[10px] font-bold px-3 py-1 bg-black/50 text-gray-600 rounded-full border border-gray-800 shadow-inner translate-x-1/2 -translate-y-1/2 whitespace-nowrap z-20">
                            待开发
                          </span>
                        )}
                      </div>

                      <h3
                        className={`text-xl md:text-2xl font-bold mb-3 ${
                          !isPending
                            ? 'text-white group-hover:bg-clip-text group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-[#00FFCC] group-hover:via-[#00E5FF] group-hover:via-[#00B8FF] group-hover:via-[#0091FF] group-hover:to-[#E0FFFF] group-hover:animate-gradient group-hover:bg-[length:200%_auto]'
                            : 'text-white'
                        } transition-all duration-300 line-clamp-2`}
                      >
                        {feature.title.replace(
                          /（待开发）|\(待开发\)|待开发/,
                          ''
                        )}
                      </h3>

                      <p className="text-gray-400 leading-relaxed text-base group-hover:text-gray-300 transition-colors duration-300 flex-grow">
                        {feature.description.replace(
                          /（待开发）|\(待开发\)|待开发/,
                          ''
                        )}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          </>
        )}
      </div>
    </div>
  );
}
