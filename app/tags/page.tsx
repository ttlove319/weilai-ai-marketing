import { prisma } from '@/app/lib/prisma';
import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: '热门标签 - AI 行业热点',
  description: '探索 AI 行业的热门话题与技术趋势标签：大语言模型、AI Agent、具身智能、自动驾驶、AI 绘画、算力硬件等。按标签快速定位你关心领域的全部资讯、深度文章与产品动态。',
  keywords: 'AI标签, 热门标签, AI话题, 技术趋势, 大语言模型, AI Agent, 具身智能, 自动驾驶, AI绘画, 人工智能资讯',
  alternates: { canonical: 'https://www.weilai.wang/tags' },
  openGraph: {
    title: '热门标签 - AI 行业热点',
    description: '探索 AI 行业热门话题与技术趋势标签。',
    type: 'website',
    url: 'https://www.weilai.wang/tags',
    siteName: '未来已来',
    locale: 'zh_CN',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: '热门标签 - 未来已来 AI 门户' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '热门标签 - AI 行业热点',
    description: '探索 AI 行业热门话题与技术趋势标签。',
    images: ['https://www.weilai.wang/uploads/upload-1769093322120-723992915.png'],
  },
};

// SEO: use revalidate instead of force-dynamic
export const revalidate = 600; // Revalidate every 10 minutes

import ContentLayout from '@/app/components/ContentLayout';

export default async function TagsPage() {
  // Logic to fetch tags (adapted from app/api/tags/hot/route.ts)
  const hotArticles = await prisma.hotarticle.findMany({
    select: { tags: true },
    // 必须排除已下线文章，否则标签统计里会出现已删除内容的标签，点进去是死链
    where: { tags: { not: null }, status: 'published', deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 500 // Analyze recent 500 articles for better coverage
  });

  const tagCounts: Record<string, number> = {};
  
  hotArticles.forEach(article => {
    try {
      if (article.tags) {
        const parsed = JSON.parse(article.tags);
        if (Array.isArray(parsed)) {
          parsed.forEach((t: string) => {
            if (t && typeof t === 'string') {
              const trimmed = t.trim();
              if (trimmed) {
                tagCounts[trimmed] = (tagCounts[trimmed] || 0) + 1;
              }
            }
          });
        }
      }
    } catch (e) {
      // Ignore parse errors
    }
  });

  const sortedTags = Object.entries(tagCounts)
    .sort(([, countA], [, countB]) => countB - countA)
    .map(([tag]) => tag);

  const defaultTags = ["OpenAI", "ChatGPT", "DeepSeek", "Claude", "Gemini", "Nvidia", "LLM", "Agent", "机器人", "自动驾驶", "AI绘画", "Sora", "Apple", "Google", "Microsoft"];
  
  const uniqueTags = new Set(sortedTags);
  defaultTags.forEach(t => {
    if (!uniqueTags.has(t)) {
      uniqueTags.add(t);
      sortedTags.push(t);
    }
  });

  // Display top 100 tags
  const allTags = sortedTags.slice(0, 100);

  const PAGE_URL = 'https://www.weilai.wang/tags';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: '热门标签',
        description: '探索 AI 领域的关键话题与技术趋势',
        inLanguage: 'zh-CN',
        isPartOf: { '@id': 'https://www.weilai.wang/#website' },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
        mainEntity: { '@id': `${PAGE_URL}#taglist` },
      },
      {
        '@type': 'ItemList',
        '@id': `${PAGE_URL}#taglist`,
        name: 'AI 热门标签',
        numberOfItems: allTags.length,
        itemListElement: allTags.slice(0, 20).map((t, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: t,
          url: `${PAGE_URL}/${encodeURIComponent(t)}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
          { '@type': 'ListItem', position: 2, name: '热门标签', item: PAGE_URL },
        ],
      },
    ],
  };

  return (
    <ContentLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="min-h-screen pt-20 md:pt-32 px-4 pb-20 max-w-5xl mx-auto w-full">
        <div className="mb-12 text-center">
          <h1 className="text-3xl md:text-5xl font-bold text-white mb-6">热门标签</h1>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            探索 AI 领域的关键话题与技术趋势
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {allTags.map((tag, i) => (
            <Link 
              key={i} 
              href={`/tags/${encodeURIComponent(tag)}`}
              className="px-4 py-2 text-sm md:text-base rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all duration-200"
            >
              #{tag}
            </Link>
          ))}
        </div>
        
        {allTags.length === 0 && (
           <div className="text-center text-gray-500 mt-10">
              暂无热门标签
           </div>
        )}
      </div>
    </ContentLayout>
  );
}
