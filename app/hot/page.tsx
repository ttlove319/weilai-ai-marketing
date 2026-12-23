import { prisma } from '@/app/lib/prisma'
import HotArticleList from './HotArticleList'
import PopularList from '../components/PopularList';
import { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import Link from 'next/link';
import { getPublicSettings } from '../lib/settings';
import { getNavigation } from '../lib/navigation';
import { getHotTags } from '../actions/get-hot-tags';
import PageBanner from '../components/PageBanner';

// SEO: use revalidate instead of force-dynamic to allow caching
export const revalidate = 300; // Revalidate every 5 minutes

export const metadata: Metadata = {
  title: 'AI 行业热点 - 全球人工智能资讯与技术突破',
  description: '汇聚全球最新的人工智能资讯、技术突破与行业动态。实时追踪 OpenAI, DeepSeek, Claude, Gemini 等前沿大模型动态，深度解析 AI Agent, 自动驾驶, 具身智能等热门领域。',
  keywords: 'AI热点, 人工智能资讯, 技术突破, 行业动态, OpenAI, ChatGPT, DeepSeek, Claude, Gemini, LLM, Agent, 自动驾驶',
  alternates: { canonical: 'https://www.weilai.wang/hot' },
  openGraph: {
    title: 'AI 行业热点 - 把握时代脉搏',
    description: '汇聚全球最新的人工智能资讯、技术突破与行业动态。实时追踪 OpenAI, DeepSeek, Claude, Gemini 等前沿大模型动态，深度解析 AI Agent, 自动驾驶, 具身智能等热门领域。',
    type: 'website',
    url: 'https://www.weilai.wang/hot',
    siteName: '未来已来',
    locale: 'zh_CN',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: 'AI 行业热点 - 未来已来 AI 门户' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI 行业热点 - 全球人工智能资讯与技术突破',
    description: '汇聚全球最新的人工智能资讯、技术突破与行业动态。',
    images: ['https://www.weilai.wang/uploads/upload-1769093322120-723992915.png'],
  },
};

const getCachedTags = unstable_cache(
  async () => {
    const allTags = await prisma.hotarticle.findMany({
      select: { tags: true },
      where: { tags: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: 50 // Limit to recent 50 articles for tags
    });

    const uniqueTags = new Set<string>();
    allTags.forEach(article => {
      try {
          if (article.tags) {
              const parsed = JSON.parse(article.tags);
              if (Array.isArray(parsed)) {
                  parsed.forEach(t => uniqueTags.add(t));
              }
          }
      } catch (e) {}
    });
    return Array.from(uniqueTags);
  },
  ['hot-tags'],
  { revalidate: 300 } // Cache for 5 minutes
);

import { Suspense } from 'react';

import ModernLayout from '../components/modern/ModernLayout';

export default async function HotPage({ searchParams }: { searchParams: Promise<{ tag?: string; search?: string }> }) {
  const { tag, search } = await searchParams;

  let settings: any, navigation: any[] = [], sidebarTags: any[] = [];
  try {
      [settings, navigation, sidebarTags] = await Promise.all([
        getPublicSettings(),
        getNavigation(),
        getHotTags(8)
      ]);
  } catch (e) {
      // console.error('[HotPage] Failed to load layout data:', e);
      // Provide fallbacks to avoid crash
      settings = await getPublicSettings().catch(() => ({ siteName: 'AI Portal' } as any));
      navigation = [];
      sidebarTags = [];
  }

  const where: any = {
      status: 'published'
  };

  const currentNav = navigation.find(n => n.href === '/hot');
  const banner = currentNav?.banner;

  if (tag) {
      where.tags = {
          contains: `"${tag}"`
      }
  }
  if (search) {
      where.OR = [
          { title: { contains: search } },
          { summary: { contains: search } }
      ]
  }

  let rawArticles: any[] = [], userPosts: any[] = [], visitorCounts: any[] = [];
  try {
    [rawArticles, userPosts, visitorCounts] = await Promise.all([
        prisma.hotarticle.findMany({
        where,
        select: {
            id: true,
            title: true,
            source: true,
            sourceUrl: true,
            summary: true,
            coverImage: true,
            publishedAt: true,
            createdAt: true,
            tags: true,
            isSticky: true,
            crawltask: {
                select: {
                    name: true
                }
            }
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 10
        }),
        prisma.userpost.findMany({
            where: { 
                status: 'published',
                ...(tag ? { content: { contains: tag } } : {}),
                ...(search ? { 
                    OR: [
                        { title: { contains: search } },
                        { content: { contains: search } }
                    ]
                } : {})
            },
            select: {
                id: true,
                title: true,
                content: true, // Needed for summary extraction
                coverImage: true,
                createdAt: true,
                updatedAt: true,
                isTop: true,
                user: {
                    select: {
                        id: true,
                        nickname: true,
                        username: true,
                        avatar: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' },
            take: 10
        }),
        prisma.visitor.groupBy({
            by: ['path'],
            where: { path: { startsWith: '/hot/' } },
            _count: { _all: true }
        })
    ]);
  } catch (e) {
      // console.error('[HotPage] Failed to fetch content:', e);
  }

  const viewCountByPath = new Map(visitorCounts.map(item => [item.path, item._count._all]));

  const mappedUserPosts = userPosts.map(p => ({
    id: 100000 + p.id,
    title: p.title,
    source: 'User Post',
    taskName: null,
    sourceUrl: null,
    summary: p.content.substring(0, 100),
    coverImage: p.coverImage || null,
    publishedAt: p.createdAt.toISOString(),
    createdAt: p.createdAt.toISOString(),
    tags: null,
    author: p.user?.nickname || p.user?.username || '社区用户',
    authorAvatar: p.user?.avatar || null,
    isSticky: p.isTop,
    views: viewCountByPath.get(`/hot/${100000 + p.id}`) || 0
  }));

  const mappedArticles = rawArticles.map(a => ({
    id: a.id,
    title: a.title,
    source: a.source,
    taskName: a.crawltask?.name,
    sourceUrl: a.sourceUrl,
    summary: a.summary,
    coverImage: a.coverImage,
    publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
    createdAt: a.createdAt.toISOString(),
    tags: a.tags,
    author: a.crawltask?.name || a.source || 'AI 动态速报',
    authorAvatar: null,
    isSticky: a.isSticky,
    views: viewCountByPath.get(`/hot/${a.id}`) || 0
  }));

  const articles = [...mappedArticles, ...mappedUserPosts].sort((a, b) => {
      return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
  }).slice(0, 10);

  let tagsList: any[] = [];
  try {
      tagsList = await getCachedTags();
  } catch (e) {
      // console.error('[HotPage] Failed to fetch cached tags:', e);
  }
  
  // Fallback: If we don't have enough dynamic tags, add some static popular AI tags
  const defaultTags = ["OpenAI", "ChatGPT", "DeepSeek", "Claude", "Gemini", "Nvidia", "马斯克", "Sam Altman", "LLM", "Agent", "机器人", "自动驾驶", "AI绘画", "Sora"];
  const uniqueTagsSet = new Set(tagsList);
  defaultTags.forEach(t => {
      if (!uniqueTagsSet.has(t)) {
          uniqueTagsSet.add(t);
      }
  });
  const displayTags = Array.from(uniqueTagsSet);

  const PAGE_URL = 'https://www.weilai.wang/hot';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: 'AI 行业热点',
        description: '汇聚全球最新的人工智能资讯、技术突破与行业动态。',
        inLanguage: 'zh-CN',
        isPartOf: { '@id': 'https://www.weilai.wang/#website' },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
          { '@type': 'ListItem', position: 2, name: 'AI 行业热点', item: PAGE_URL },
        ],
      },
    ],
  };

  return (
    <ModernLayout 
       navigation={navigation} 
       settings={settings} 
       tags={sidebarTags}
       className="bg-[#02103d] text-white"
       topContent={<PageBanner title="AI 行业热点" description="汇聚全球最新的人工智能资讯、技术突破与行业动态" banner={banner} />}
    >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
        <div className="px-4 pb-20 pt-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4" suppressHydrationWarning>
          <div className="min-w-0" suppressHydrationWarning>
              {search && (
                  <div className="flex items-center gap-2 mb-6 px-4 py-2 rounded-full bg-purple-500/20 border border-purple-500/50 text-purple-200 w-fit">
                      <span>搜索: "{search}"</span>
                      <Link href="/hot" prefetch={false} className="hover:text-white transition-colors">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                      </Link>
                  </div>
              )}
              <Suspense fallback={<div className="h-40 bg-white/5 rounded-2xl animate-pulse" />}>
                  <HotArticleList articles={articles} />
              </Suspense>
          </div>

          <aside 
              className="lg:w-[390px]"
              suppressHydrationWarning
          >
              <div className="lg:sticky lg:top-4" suppressHydrationWarning>
                  <Suspense fallback={<div className="h-40 bg-white/5 rounded-2xl mb-6 animate-pulse" />}>
                      <PopularList type="hot" />
                  </Suspense>
                  <div 
                      className="bg-[#0f1d4a] backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden"
                      suppressHydrationWarning
                  >
                      <div className="px-6 pt-4 pb-2" suppressHydrationWarning>
                          <h3 
                              className="text-2xl font-bold text-white flex items-center gap-2"
                              suppressHydrationWarning
                          >
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-400"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>
                              热门标签
                          </h3>
                      </div>
                      <div className="p-6 pt-0 flex flex-wrap gap-2" suppressHydrationWarning>
                          {displayTags.map(t => (
                              <Link 
                                  key={t}
                                  href={`/tags/${encodeURIComponent(t)}`}
                                  prefetch={false}
                                  className={`px-3 py-1 border rounded-full text-base transition-all hover:bg-purple-500/20 hover:text-purple-400 hover:border-purple-500/50 ${
                                      tag === t 
                                      ? 'bg-purple-500/20 text-purple-400 border-purple-500/50' 
                                      : 'bg-white/5 border-white/10 text-gray-300'
                                  }`}
                                  suppressHydrationWarning
                              >
                                  {t}
                              </Link>
                          ))}
                      </div>
                  </div>
              </div>
          </aside>
        </div>
    </ModernLayout>
  )
}
