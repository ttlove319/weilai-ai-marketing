import { prisma } from '@/app/lib/prisma';
import UpdatesList from '../components/UpdatesList';
import PopularList from '../components/PopularList';
import PageBanner from '../components/PageBanner';
import { Metadata } from 'next';
import Link from 'next/link';
import { getPublicSettings } from '../lib/settings';
import { getNavigation } from '../lib/navigation';
import { getHotTags } from '../actions/get-hot-tags';
import ModernLayout from '../components/modern/ModernLayout';

export const metadata: Metadata = {
  title: '最新动态 - 产品更新与生活点滴',
  description: '追踪未来已来 AI 门户的最新功能更新、产品迭代以及开发者的生活点滴。了解我们如何一步步构建这个沉浸式的 AI 体验平台。',
  keywords: '产品更新, 最新动态, 功能迭代, 开发者日志, Changelog, Devlog, 独立开发',
  alternates: { canonical: 'https://www.weilai.wang/updates' },
  openGraph: {
    title: '最新动态 - 产品更新与生活点滴',
    description: '追踪未来已来 AI 门户的最新功能更新、产品迭代以及开发者的生活点滴。了解我们如何一步步构建这个沉浸式的 AI 体验平台。',
    type: 'website',
    url: 'https://www.weilai.wang/updates',
    siteName: '未来已来',
    locale: 'zh_CN',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: '最新动态 - 未来已来 AI 门户' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '最新动态 - 产品更新与生活点滴',
    description: '追踪未来已来 AI 门户的最新功能更新、产品迭代以及开发者的生活点滴。',
    images: ['https://www.weilai.wang/uploads/upload-1769093322120-723992915.png'],
  },
};

import { getUpdatesPage } from '../lib/get-updates-page';

import { Suspense } from 'react';

export default async function UpdatesPage({ searchParams }: { searchParams: Promise<{ tag?: string; search?: string }> }) {
  const { tag, search } = await searchParams;

  console.log('[UpdatesPage] Rendering started', { tag, search });

  let settings: any, navigation: any[] = [], sidebarTags: any[] = [];
  try {
      [settings, navigation, sidebarTags] = await Promise.all([
        getPublicSettings(),
        getNavigation(),
        getHotTags(8)
      ]);
  } catch (e) {
      console.error('[UpdatesPage] Failed to load layout data:', e);
      settings = await getPublicSettings().catch(() => ({ siteName: 'AI Portal' } as any));
      navigation = [];
      sidebarTags = [];
  }
  
  const [updatesData, allTags] = await Promise.all([
    getUpdatesPage({ 
      page: 1, 
      perPage: 10, 
      tag, 
      search 
    }).catch(() => ({ items: [], hasMore: false })),
    prisma.update.findMany({
      select: { tags: true },
      where: { tags: { not: null }, redirectTo: null },
      orderBy: { date: 'desc' },
      take: 50
    }).catch(() => [])
  ]);

  const updates = updatesData.items;

  const uniqueTags = new Set<string>();
  allTags.forEach(update => {
    try {
        if (update.tags) {
            const parsed = JSON.parse(update.tags);
            if (Array.isArray(parsed)) {
                parsed.forEach(t => uniqueTags.add(t));
            }
        }
    } catch (e) {}
  });

  // Fallback: If we don't have enough dynamic tags, add some static popular AI tags
  const defaultTags = ["OpenAI", "ChatGPT", "DeepSeek", "Claude", "Gemini", "Nvidia", "马斯克", "Sam Altman", "LLM", "Agent", "机器人", "自动驾驶", "AI绘画", "Sora"];
  defaultTags.forEach(t => {
      if (!uniqueTags.has(t)) {
          uniqueTags.add(t);
      }
  });

  const currentNav = navigation.find(n => n.href === '/updates');
  const banner = currentNav?.banner;

  const PAGE_URL = 'https://www.weilai.wang/updates';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: '最新动态',
        description: '最新动态、项目更新与生活点滴。',
        inLanguage: 'zh-CN',
        isPartOf: { '@id': 'https://www.weilai.wang/#website' },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
          { '@type': 'ListItem', position: 2, name: '最新动态', item: PAGE_URL },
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
       topContent={<PageBanner title="最新动态" description="最新动态、项目更新与生活点滴。" banner={banner} />}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="px-4 pb-20 pt-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4">
        <div className="min-w-0">
              {search && (
                  <div className="flex items-center gap-2 mb-6 px-4 py-2 rounded-full bg-blue-500/20 border border-blue-500/50 text-blue-200 w-fit">
                      <span>搜索: "{search}"</span>
                      <Link href="/updates" prefetch={false} className="hover:text-white transition-colors">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                      </Link>
                  </div>
              )}
              <UpdatesList updates={updates} initialHasMore={updatesData.hasMore} />
          </div>

          <aside className="lg:w-[390px]">
              <div className="lg:sticky lg:top-4">
                  <Suspense fallback={<div className="h-40 bg-white/5 rounded-2xl mb-6 animate-pulse" />}>
                      <PopularList type="update" />
                  </Suspense>
                  <div className="bg-[#0f1d4a] backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden">
                      <div className="px-6 pt-4 pb-2">
                          <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-400"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>
                              热门标签
                          </h3>
                      </div>
                      <div className="p-6 pt-0 flex flex-wrap gap-2">
                          {Array.from(uniqueTags).map(t => (
                              <Link 
                                  key={t}
                                  href={tag === t ? '/updates' : `/updates?tag=${encodeURIComponent(t)}`}
                                  prefetch={false}
                                  className={`px-3 py-1 border rounded-full text-base transition-all hover:bg-blue-500/20 hover:text-blue-400 hover:border-blue-500/50 ${
                                      tag === t 
                                      ? 'bg-blue-500/20 text-blue-400 border-blue-500/50' 
                                      : 'bg-white/5 border-white/10 text-gray-300'
                                  }`}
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
  );
}
