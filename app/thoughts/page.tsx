import { prisma } from '@/app/lib/prisma';
import ThoughtsList from '../components/ThoughtsList';
// Refactored imports to ensure stability
import PopularList from '../components/PopularList';
import PageBanner from '../components/PageBanner';
import { Metadata } from 'next';
import Link from 'next/link';
import { getPublicSettings } from '../lib/settings';
import { getNavigation } from '../lib/navigation';
import { getHotTags } from '../actions/get-hot-tags';
import ModernLayout from '../components/modern/ModernLayout';

export const metadata: Metadata = {
  title: '畅想AI · 遇见未来 - 深度思考与技术洞见',
  description: '探索 AI、技术与人文的交汇点。这里记录了关于人工智能发展趋势、大模型应用实践、Web 开发技术以及对未来科技社会的深度思考和独到见解。',
  keywords: 'AI思考, 技术洞见, 深度解析, 未来展望, 人工智能伦理, AGI, 奇点, Web3, 元宇宙',
  alternates: { canonical: 'https://www.weilai.wang/thoughts' },
  openGraph: {
    title: '畅想AI · 遇见未来 - 深度思考与技术洞见',
    description: '探索 AI、技术与人文的交汇点。这里记录了关于人工智能发展趋势、大模型应用实践、Web 开发技术以及对未来科技社会的深度思考和独到见解。',
    type: 'website',
    url: 'https://www.weilai.wang/thoughts',
    siteName: '未来已来',
    locale: 'zh_CN',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: '畅想AI · 遇见未来' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '畅想AI · 遇见未来 - 深度思考与技术洞见',
    description: '探索 AI、技术与人文的交汇点，记录关于人工智能发展趋势与未来科技社会的深度思考。',
    images: ['https://www.weilai.wang/uploads/upload-1769093322120-723992915.png'],
  },
};

export default async function ThoughtsPage({ searchParams }: { searchParams: Promise<{ tag?: string; search?: string }> }) {
  const { tag, search } = await searchParams;

  const [settings, navigation, sidebarTags] = await Promise.all([
    getPublicSettings(),
    getNavigation(),
    getHotTags(8)
  ]);
  
  const where: Record<string, unknown> = { redirectTo: null };
  if (tag) {
      where.tags = {
          contains: `"${tag}"`
      };
  }
  if (search) {
      // Align with API: search by title for consistency
      // If needed, can expand to summary/content
      // Keeping simple to avoid duplicates
      (where as any).title = { contains: search };
  }

  const [thoughts, allTags] = await Promise.all([
    prisma.thought.findMany({
      where,
      orderBy: [{ isSticky: 'desc' }, { date: 'desc' }, { id: 'desc' }],
      take: 10,
    }).catch(() => []),
    prisma.thought.findMany({
      select: { tags: true },
      where: { tags: { not: null }, redirectTo: null },
      orderBy: { date: 'desc' },
      take: 100
    }).catch(() => [])
  ]);

  const uniqueTags = new Set<string>();
  allTags.forEach(thought => {
    try {
        if (thought.tags) {
            const parsed = JSON.parse(thought.tags);
            if (Array.isArray(parsed)) {
                parsed.forEach(t => uniqueTags.add(t));
            }
        }
    } catch {}
  });

  // Fallback: If we don't have enough dynamic tags, add some static popular AI tags
  const defaultTags = ["OpenAI", "ChatGPT", "DeepSeek", "Claude", "Gemini", "Nvidia", "马斯克", "Sam Altman", "LLM", "Agent", "机器人", "自动驾驶", "AI绘画", "Sora"];
  defaultTags.forEach(t => {
      if (!uniqueTags.has(t)) {
          uniqueTags.add(t);
      }
  });

  const currentNav = navigation.find(n => n.href === '/thoughts');
  const banner = currentNav?.banner;

  const PAGE_URL = 'https://www.weilai.wang/thoughts';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: '畅想AI · 遇见未来',
        description: '探索 AI、技术与创意的交汇点。记录关于人工智能、Web 开发以及未来科技的思考。',
        inLanguage: 'zh-CN',
        isPartOf: { '@id': 'https://www.weilai.wang/#website' },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
          { '@type': 'ListItem', position: 2, name: '畅想AI · 遇见未来', item: PAGE_URL },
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
       topContent={<PageBanner title="畅想AI · 遇见未来" description="探索 AI、技术与创意的交汇点。这里记录了关于人工智能、Web 开发以及未来科技的思考。" banner={banner || undefined} />}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="px-4 pb-20 pt-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4">
        <div className="min-w-0">
              {search && (
                  <div className="flex items-center gap-2 mb-6 px-4 py-2 rounded-full bg-purple-500/20 border border-purple-500/50 text-purple-200 w-fit">
                      <span>搜索: "{search}"</span>
                      <Link href="/thoughts" prefetch={false} className="hover:text-white transition-colors">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                      </Link>
                  </div>
              )}
              <ThoughtsList thoughts={thoughts} />
          </div>

          <aside className="lg:w-[390px]">
              <div className="lg:sticky lg:top-4">
                  <PopularList type="thought" />
                  <div className="bg-[#0f1d4a] backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden">
                      <div className="px-6 pt-4 pb-2">
                          <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-400"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>
                              热门标签
                          </h3>
                      </div>
                      <div className="p-6 pt-0 flex flex-wrap gap-2">
                          {Array.from(uniqueTags).map(t => (
                              <a 
                                  key={t}
                                  href={tag === t ? '/thoughts' : `/thoughts?tag=${encodeURIComponent(t)}`}
                                  className={`px-3 py-1 border rounded-full text-base transition-all hover:bg-purple-500/20 hover:text-purple-400 hover:border-purple-500/50 ${
                                      tag === t 
                                      ? 'bg-purple-500/20 text-purple-400 border-purple-500/50' 
                                      : 'bg-white/5 border-white/10 text-gray-300'
                                  }`}
                              >
                                  {t}
                              </a>
                          ))}
                      </div>
                  </div>
              </div>
          </aside>
        </div>
    </ModernLayout>
  );
}
