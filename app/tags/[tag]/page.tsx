import { prisma } from '@/app/lib/prisma'
import HotArticleList from '../../hot/HotArticleList'
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

// SEO: use revalidate instead of force-dynamic
export const revalidate = 600; // Revalidate every 10 minutes

export async function generateMetadata({ params }: { params: Promise<{ tag: string }> }): Promise<Metadata> {
  const { tag } = await params;
  const decodedTag = decodeURIComponent(tag);
  const canonical = `https://www.weilai.wang/tags/${encodeURIComponent(decodedTag)}`;
  const ogImage = 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png';
  const title = `${decodedTag} - AI 行业热点`;
  const description = `汇总未来已来 AI 门户中与「${decodedTag}」相关的全部内容：最新资讯、技术突破、产品动态与行业分析。持续更新，帮助你快速掌握 ${decodedTag} 领域的关键进展与代表性事件。`;

  return {
    title,
    description,
    keywords: `${decodedTag}, ${decodedTag}资讯, ${decodedTag}新闻, AI热点, 人工智能, 技术动态`,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type: 'website',
      url: canonical,
      siteName: '未来已来',
      locale: 'zh_CN',
      images: [{ url: ogImage, alt: `${decodedTag} - 未来已来 AI 门户` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

import ContentLayout from '@/app/components/ContentLayout';

export default async function TagPage({ params }: { params: Promise<{ tag: string }> }) {
  const { tag } = await params;
  const decodedTag = decodeURIComponent(tag);

  // Fetch popular tags for the "Other Tags" section
  const tagArticles = await prisma.hotarticle.findMany({
    where: {
        tags: { not: null },
        status: 'published'
    },
    select: { tags: true },
    orderBy: { createdAt: 'desc' },
    take: 50 // Check last 50 articles for fresh tags
  });

  const uniqueTags = new Set<string>();
  tagArticles.forEach(article => {
    try {
        if (article.tags) {
            const parsed = JSON.parse(article.tags);
            if (Array.isArray(parsed)) {
                parsed.forEach(t => {
                    if (t !== decodedTag) { // Exclude current tag
                        uniqueTags.add(t);
                    }
                });
            }
        }
    } catch (e) {}
  });

  const tagsToShow = Array.from(uniqueTags).slice(0, 20); // Show top 20

  // 标签页优先匹配真实标签，同时兼容标题中出现该关键词的旧内容。
  const where: any = {
      status: 'published',
      OR: [
        { tags: { contains: `"${decodedTag}"` } },
        { title: { contains: decodedTag } }
      ]
  };

  const [rawArticles, userPosts, relatedUpdates, relatedThoughts] = await Promise.all([
    prisma.hotarticle.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 10,
        include: {
            crawltask: {
                select: {
                    name: true
                }
            }
        }
    }),
    prisma.userpost.findMany({
        where: {
            status: 'published',
            title: { contains: decodedTag }
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { user: true }
    }),
    prisma.update.findMany({
        where: {
            redirectTo: null,
            NOT: { id: { in: [3991, 4081, 4082, 4083] } },
            OR: [
                { tags: { contains: `"${decodedTag}"` } },
                { title: { contains: decodedTag } }
            ]
        },
        orderBy: { date: 'desc' },
        take: 10,
        select: {
            id: true,
            title: true,
            content: true,
            body: true,
            coverImage: true,
            date: true,
            tags: true
        }
    }),
    prisma.thought.findMany({
        where: {
            redirectTo: null,
            OR: [
                { tags: { contains: `"${decodedTag}"` } },
                { title: { contains: decodedTag } }
            ]
        },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        take: 10,
        select: {
            id: true,
            slug: true,
            title: true,
            summary: true,
            content: true,
            coverImage: true,
            date: true,
            tags: true
        }
    })
  ]);

  const mappedUserPosts = userPosts.map(p => ({
    id: 100000 + p.id,
    title: p.title,
    source: 'User Post',
    taskName: null,
    sourceUrl: null,
    summary: p.content ? p.content.substring(0, 100) : '',
    coverImage: p.coverImage || null,
    publishedAt: p.createdAt.toISOString(),
    createdAt: p.createdAt.toISOString(),
    tags: null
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
    tags: a.tags
  }))

  const mappedUpdates = relatedUpdates.map(item => ({
    id: item.id,
    title: item.title || '站内动态',
    source: '站内动态',
    taskName: null,
    sourceUrl: null,
    summary: (item.content || item.body || '').substring(0, 100),
    coverImage: item.coverImage || null,
    publishedAt: item.date,
    createdAt: item.date,
    tags: item.tags,
    href: `/updates/${item.id}`
  }));

  const mappedThoughts = relatedThoughts.map(item => ({
    id: item.id + 200000,
    title: item.title,
    source: '思考',
    taskName: null,
    sourceUrl: null,
    summary: item.summary || item.content.substring(0, 100),
    coverImage: item.coverImage || null,
    publishedAt: item.date,
    createdAt: item.date,
    tags: item.tags,
    href: `/thoughts/${item.slug}`
  }));

  const articles = [...mappedArticles, ...mappedUserPosts, ...mappedUpdates, ...mappedThoughts].sort((a, b) => {
      const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : new Date(a.createdAt).getTime();
      const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : new Date(b.createdAt).getTime();
      return dateB - dateA;
  }).slice(0, 10);

  // 无任何相关内容的标签页直接 404：
  // 否则任意 /tags/xxx 都能拿到 200 的空列表页，会被搜索引擎大量收录为薄内容（软 404）
  if (articles.length === 0) {
    notFound();
  }

  const PAGE_URL = `https://www.weilai.wang/tags/${encodeURIComponent(decodedTag)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: `${decodedTag} - AI 行业热点`,
        description: `关于 ${decodedTag} 的最新相关报道与行业动态。`,
        inLanguage: 'zh-CN',
        isPartOf: { '@id': 'https://www.weilai.wang/#website' },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
          { '@type': 'ListItem', position: 2, name: '热门标签', item: 'https://www.weilai.wang/tags' },
          { '@type': 'ListItem', position: 3, name: decodedTag, item: PAGE_URL },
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
      <div className="min-h-screen pt-20 md:pt-32 px-4 pb-20 max-w-5xl mx-auto w-full overflow-x-hidden">
        <div className="mb-6 md:mb-12 text-center relative overflow-hidden">
          <h1 className="relative text-3xl md:text-6xl font-bold text-white mb-4 md:mb-6 tracking-tight drop-shadow-sm">
            {decodedTag}
          </h1>
          <p className="relative text-gray-400 text-base md:text-xl max-w-2xl mx-auto leading-relaxed">
            关于 "{decodedTag}" 的最新相关报道
          </p>

              {tagsToShow.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 mt-6 max-w-3xl mx-auto">
                  {tagsToShow.map((t, i) => (
                    <Link
                      key={i}
                      href={`/tags/${encodeURIComponent(t)}`}
                      prefetch={false}
                      className="px-3 py-1 text-sm rounded-full bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all"
                    >
                      #{t}
                    </Link>
                  ))}
                </div>
              )}
        </div>

        <div className="mb-8">
            <Link href="/hot" prefetch={false} className="flex items-center justify-center gap-2 text-gray-400 hover:text-white transition-colors group">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-hover:-translate-x-1 transition-transform"><path d="m15 18-6-6 6-6"/></svg>
              <span>返回全部热点</span>
            </Link>
        </div>

        <HotArticleList articles={articles} initialSearch={decodedTag} />
      </div>
    </ContentLayout>
  )
}
