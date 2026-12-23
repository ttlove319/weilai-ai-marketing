import { prisma } from '@/app/lib/prisma';
import { notFound, permanentRedirect } from 'next/navigation';
import { Calendar, ArrowLeft, ExternalLink, Globe, Tag } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import { getPublicSettings } from '@/app/lib/settings';
import { getNavigation } from '@/app/lib/navigation';
import { getHotTags } from '@/app/actions/get-hot-tags';
import ModernLayout from '@/app/components/modern/ModernLayout';
import ModernSearch from '@/app/components/modern/ModernSearch';
import ReadAloudButton from '@/app/components/modern/ReadAloudButton';
import HotColumnMoreOnScroll from './HotColumnMoreOnScroll';
import { buildBreadcrumbList } from '@/app/lib/breadcrumb-jsonld';
import ArticleContent from '@/app/components/ArticleContent';
import { articleContentToPlainText, articleMetaDescription } from '@/app/lib/article-content';
import { absoluteSiteImage, extractFirstArticleImage } from '@/app/lib/article-image';
import ViewCount from '@/app/components/ViewCount';
import { cache, Suspense } from 'react';
import type { ComponentType } from 'react';

// The project currently uses React type definitions that do not yet model
// async Server Components, although Next renders them correctly in Suspense.
const DeferredViewCount = ViewCount as unknown as ComponentType<{ slug: string; type?: 'thought' | 'article' | 'update' }>;

/**
 * 把可能存在 HTML 标记的摘要统一转成纯文本，并做长度截断。
 * 数据层部分历史文章把「正文截断」直接存进了 summary 字段，含 <h1>/<a> 等标签；
 * 若原样渲染，页面上会字面显示这些标签，同时也会污染 SEO description 与 JSON-LD。
 */
function toPlainSummary(input: string | null | undefined, maxLength = 160): string {
  return articleMetaDescription(input, maxLength);
}

// Metadata and the page render run in the same request. React cache keeps the
// article/redirect lookup to one database query instead of repeating it.
const getHotDetail = cache(async (numId: number) => {
  if (numId > 100000) {
    const userPost = await prisma.userpost.findUnique({
      where: { id: numId - 100000 },
      select: { id: true, title: true, content: true, coverImage: true, createdAt: true },
    });
    return { article: null, userPost };
  }

  const article = await prisma.hotarticle.findUnique({
    where: { id: numId },
    select: {
      id: true, title: true, content: true, coverImage: true, source: true,
      sourceUrl: true, author: true, createdAt: true, publishedAt: true,
      updatedAt: true, summary: true, tags: true, redirectTo: true,
      status: true, deletedAt: true,
    },
  });
  if (article?.redirectTo) permanentRedirect(article.redirectTo);
  if (!article || article.status !== 'published' || article.deletedAt) return { article: null, userPost: null };
  return { article, userPost: null };
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const numId = parseInt(id);
  if (!Number.isFinite(numId)) notFound();
  const canonical = `https://www.weilai.wang/hot/${id}`;
  // og:image 兜底：文章无封面图时使用站点默认图，避免分享卡片缺图
  const [detail, settingsForMeta] = await Promise.all([
    getHotDetail(numId),
    getPublicSettings().catch(() => null),
  ]);
  const ogImageFallback = settingsForMeta?.ogImage
    ? (String(settingsForMeta.ogImage).startsWith('http') ? String(settingsForMeta.ogImage) : `https://www.weilai.wang${settingsForMeta.ogImage}`)
    : 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png';

  if (numId > 100000) {
      const userPost = detail.userPost;
      if (!userPost) notFound();
      
      const summary = toPlainSummary(userPost.content, 150);
      return {
          title: userPost.title,
          description: summary,
          alternates: { canonical },
          openGraph: {
              title: userPost.title,
              description: summary,
              type: 'article',
              publishedTime: userPost.createdAt.toISOString(),
              url: canonical,
              siteName: '未来已来',
              locale: 'zh_CN',
              images: [{ url: absoluteSiteImage(userPost.coverImage || extractFirstArticleImage(userPost.content)) || ogImageFallback, alt: userPost.title }],
          },
          twitter: {
              card: 'summary_large_image',
              title: userPost.title,
              description: summary,
              images: [absoluteSiteImage(userPost.coverImage || extractFirstArticleImage(userPost.content)) || ogImageFallback],
          }
      };
  }

  // 注意：必须过滤 status/deletedAt。此前用 findUnique 只按 id 查，
  // 导致后台「删除」的文章（status='deleted'）在线上仍可正常访问，长期污染索引。
  const article = detail.article;

  if (!article) {
    // 关键：必须在 generateMetadata 阶段就 notFound()。
    // 只在页面组件里 notFound() 时，流式渲染已提前发出 200 响应头，
    // 结果变成「200 + 文章未找到」的软 404 —— 搜索引擎会把这些空页当成有效内容收录。
    notFound();
  }

  // 解析标签 - 支持 JSON 数组或逗号分隔字符串
  function parseTagsMetadata(tagsInput: string | null | undefined): string[] {
    if (!tagsInput) return [];
    try {
      const parsed = JSON.parse(tagsInput);
      if (Array.isArray(parsed)) return parsed.filter(t => typeof t === 'string');
      return [];
    } catch (e) {
      return tagsInput.split(',').map(t => t.trim()).filter(Boolean);
    }
  }
  
  const keywords = parseTagsMetadata(article.tags);
  // 摘要统一转纯文本（历史数据里 summary 可能存了带标签的正文截断）
  const metaDescription = toPlainSummary(article.summary || article.content, 160);
  const metaImage = absoluteSiteImage(article.coverImage || extractFirstArticleImage(article.content)) || ogImageFallback;

  return {
    title: article.title,
    description: metaDescription || undefined,
    keywords: keywords,
    alternates: { canonical },
    openGraph: {
      title: article.title,
      description: metaDescription || undefined,
      type: 'article',
      publishedTime: article.publishedAt?.toISOString() || article.createdAt.toISOString(),
      modifiedTime: article.updatedAt?.toISOString(),
      url: canonical,
      siteName: '未来已来',
      locale: 'zh_CN',
      images: [{ url: metaImage, alt: article.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: metaDescription || undefined,
      images: [metaImage],
    },
  };
}

export default async function HotArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = parseInt(id);
  if (!Number.isFinite(numId)) notFound();

  const [layoutData, detail] = await Promise.all([
    Promise.all([getPublicSettings(), getNavigation(), getHotTags(30)]),
    getHotDetail(numId),
  ]);
  const [settings, navigation, hotTags] = layoutData;
  const sidebarTags = hotTags.slice(0, 8);
  
  const article = detail.article;
  const userPost = detail.userPost;

  if (!article && !userPost) {
    notFound();
  }

  // 转换 Date 对象为字符串，确保可序列化
  const displayArticle = article ? {
    ...article,
    id: article.id,
    title: article.title,
    content: article.content,
    coverImage: article.coverImage,
    source: article.source,
    sourceUrl: article.sourceUrl,
    author: article.author,
    summary: article.summary,
    tags: article.tags,
    createdAt: article.createdAt.toISOString(),
    publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
    updatedAt: article.updatedAt.toISOString(),
  } : {
    id: 100000 + userPost!.id,
    title: userPost!.title,
    content: userPost!.content,
    coverImage: userPost!.coverImage,
    source: null,
    sourceUrl: null,
    author: null,
    summary: null,
    tags: null,
    createdAt: userPost!.createdAt.toISOString(),
    publishedAt: userPost!.createdAt.toISOString(),
    updatedAt: userPost!.createdAt.toISOString(),
  };

  let relatedPosts: any[] = [];
  try {
    const [hotArticles, userPosts] = await Promise.all([
      prisma.hotarticle.findMany({
        where: { id: { not: article?.id || 0 }, status: 'published' },
        select: { id: true, title: true, publishedAt: true, createdAt: true },
        orderBy: { publishedAt: 'desc' },
        take: 5,
      }),
      prisma.userpost.findMany({
        where: { id: { not: userPost?.id ? userPost.id - 100000 : 0 } },
        select: { id: true, title: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    relatedPosts = [
      ...hotArticles.map(p => ({ 
        id: p.id,
        title: p.title,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString()
      })),
      ...userPosts.map(p => ({ 
        id: 100000 + p.id,
        title: p.title,
        publishedAt: p.createdAt.toISOString(),
        createdAt: p.createdAt.toISOString()
      }))
    ].sort((a, b) => {
      const dateA = a.publishedAt || a.createdAt;
      const dateB = b.publishedAt || b.createdAt;
      return new Date(dateB).getTime() - new Date(dateA).getTime();
    }).slice(0, 5);
  } catch (e) {
    console.error('获取相关文章失败:', e);
  }

  const formattedDate = displayArticle.publishedAt 
    ? new Date(displayArticle.publishedAt).toLocaleString('zh-CN', { dateStyle: 'long', timeStyle: 'short' })
    : new Date(displayArticle.createdAt).toLocaleString('zh-CN', { dateStyle: 'long', timeStyle: 'short' });

  // 解析标签 - 支持 JSON 数组或逗号分隔字符串
  function parseTags(tagsInput: string | null): string[] {
    if (!tagsInput) return [];
    try {
      // 尝试解析为 JSON 数组
      const parsed = JSON.parse(tagsInput);
      if (Array.isArray(parsed)) return parsed.filter(t => typeof t === 'string');
      return [];
    } catch (e) {
      // 如果不是 JSON，则按逗号分隔处理
      return tagsInput.split(',').map(t => t.trim()).filter(Boolean);
    }
  }

  const tags = parseTags(displayArticle.tags);

  // Reuse the existing five-minute tag cache instead of scanning 200 hot
  // articles again for every detail request.
  const uniqueTags = new Set(hotTags.slice(0, 30));

  // No need to manually serialize if we render on server, but for React components that might be client side
  // or if we pass data to Client Components (like ModernLayout), ensure no Date objects are passed directly if not handled.
  // ModernLayout takes navigation (which we fixed in getNavigation to not include dates).
  // The rest of the page is Server Component, so rendering dates is fine.
  // BUT, we are passing data to client components potentially? 
  // Ah, the error "Server Components render" usually happens when passing non-serializable props from Server to Client.
  // Let's check where we pass data.
  // ModernLayout: navigation, settings, tags.
  // AnimationWrapper: children.
  // ReadAloudButton: articleId.
  // ViewCount: slug.
  // Link: href.
  // 
  // Wait, relatedPosts.map rendering Links.
  // The error message "A digest property is included on this error instance" often points to a specific component failure.
  // 
  // Let's look at getNavigation again. I modified it to exclude dates.
  // Let's look at getSettings. It returns simple types.
  // Let's look at getHotTags. Returns string array.
  //
  // Maybe the issue is in how we are using the data in the JSX?
  //
  // Re-reading the code...
  //
  // Ah, I see:
  // <ModernLayout ... tags={sidebarTags} ...>
  // sidebarTags comes from getHotTags(8), which returns string[]. That is fine.
  // navigation comes from getNavigation(), which I fixed to select specific fields.
  // Only the public settings projection may cross into the client layout.
  //
  // What about `displayArticle`? It has Date objects (publishedAt, createdAt).
  // It is used in JSX:
  // <time>{formattedDate}</time> -> formattedDate is string.
  //
  // What about `relatedPosts`?
  // It has Date objects.
  // Used in map:
  // const date = post.publishedAt ... -> converted to string.
  //
  // Wait, is AnimationWrapper a Client Component?
  // Yes, 'use client'.
  // It wraps:
  // <div className="grid ..."> ... </div>
  //
  // The children of AnimationWrapper are passed as props.
  // If the children contain Server Components that render fine, it's okay.
  // But if the children contain data that is passed to OTHER Client Components...
  //
  // The children are rendered on the Server and passed as "slots" (ReactNodes) to the Client Component.
  // This is generally fine, UNLESS one of the props passed to a Client Component *inside* the children
  // is non-serializable.
  //
  // Let's check `ReadAloudButton`. Props: articleId (string|number), contentSelector (string). Safe.
  // `ViewCount`. Props: slug (string), type (string). Safe.
  // `Link`. Props: href (string). Safe.
  // `ModernSearch`. Safe.
  //
  // Is it possible `navigation` still has dates?
  // I updated `app/lib/navigation.ts` to use `select`.
  //
  // Let's verify `app/lib/navigation.ts` content.
  //
  // Maybe `settings` has Date objects?
  // `getSettings` returns `SettingsData`.
  // Let's check `SettingsData` definition.
  // It's mostly strings/booleans/numbers.
  //
  // Wait, `AnimationWrapper` is a Client Component.
  // We are passing `children` to it.
  // `children` is a `ReactNode`.
  // In Next.js, passing Server Component output as children to a Client Component is valid.
  // The serialization happens for the props of the Client Component.
  // `children` is a prop.
  //
  // If `displayArticle` or `relatedPosts` are used *directly* as props to a Client Component, that would be an issue.
  // But they are used to render HTML (divs, spans, etc).
  //
  // Let's look closely at `relatedPosts` mapping.
  // We are doing `const date = post.publishedAt ? ... : ...`.
  // We are NOT passing `post` object to any component.
  //
  // What if `article` or `userPost` has `Date` fields that are somehow leaking?
  //
  // Let's try to ensure `relatedPosts` calculation is robust.
  //
  // One possibility: `getHotTags` might return something unexpected?
  // No, it returns `string[]`.
  //
  // Let's verify `getNavigation` again.
  // I saw the file read of `app/lib/navigation.ts` earlier, it seemed correct.
  //
  // Let's double check the error message again.
  // "An error occurred in the Server Components render."
  // This usually means a runtime error *during* server rendering, NOT necessarily a serialization error (that would be "passed to Client Component").
  //
  // If it's a runtime error, maybe something is null/undefined?
  //
  // `displayArticle.content` could be null?
  // I use `displayArticle.content || ''`.
  //
  // `DOMPurify.sanitize(displayArticle.content || '')`
  // `DOMPurify` import: `import DOMPurify from 'isomorphic-dompurify';`
  //
  // Is `isomorphic-dompurify` working correctly?
  // In the previous version (before I optimized), I had a try-catch block around DOMPurify because it was fragile.
  // In the optimized version, I removed the try-catch block and just imported it.
  //
  // Maybe `isomorphic-dompurify` is failing or needs to be configured?
  //
  // Let's restore the safe HTML sanitization function.
  
  const headerContent = (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
        <div className="hidden md:block w-full max-w-[320px] ml-auto lg:w-auto lg:max-w-none lg:ml-0 lg:col-start-10 lg:col-span-3 pointer-events-auto">
            <ModernSearch placeholder="Search..." />
        </div>
    </div>
  );

  const articleUrl = `https://www.weilai.wang/hot/${displayArticle.id}`;
  // 摘要纯文本化：历史数据（及部分外部导入内容）把带 HTML 的正文截断存进了 summary
  const summaryPlain = toPlainSummary(displayArticle.summary, 300);
  const ogFallback = settings?.ogImage
    ? (String(settings.ogImage).startsWith('http') ? String(settings.ogImage) : `https://www.weilai.wang${settings.ogImage}`)
    : 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png';
  const detailImage = displayArticle.coverImage || extractFirstArticleImage(displayArticle.content);
  const structuredImage = absoluteSiteImage(detailImage) || ogFallback;
  const automatedNames = ['未来AI助手', 'AI助手', 'OpenClaw', 'AI新闻助手', '未来已来编辑部'];
  const isAutomated = automatedNames.some((name) => String(displayArticle.author || '').includes(name)) || /早报|日报|周报|速报|汇编/.test(displayArticle.title);
  const articleAuthor = isAutomated
    ? { '@type': 'Organization', '@id': 'https://www.weilai.wang/#organization', name: '未来已来 AI 门户' }
    : { '@type': 'Person', '@id': 'https://www.weilai.wang/about/author#person', name: '豆宝平', url: 'https://www.weilai.wang/about/author' };
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'NewsArticle',
        headline: displayArticle.title,
        mainEntityOfPage: articleUrl,
        url: articleUrl,
        inLanguage: 'zh-CN',
        image: [structuredImage],
        datePublished: displayArticle.publishedAt || displayArticle.createdAt,
        dateModified: displayArticle.updatedAt || displayArticle.publishedAt || displayArticle.createdAt,
        author: [articleAuthor],
        ...(isAutomated ? { editor: { '@type': 'Person', '@id': 'https://www.weilai.wang/about/author#person', name: '豆宝平' } } : {}),
        publisher: {
          '@type': 'Organization',
          '@id': 'https://www.weilai.wang/#organization',
          name: settings?.siteName || '未来已来 AI 门户',
          url: 'https://www.weilai.wang/',
          logo: { '@type': 'ImageObject', url: ogFallback }
        },
        description: summaryPlain || undefined,
        articleBody: articleContentToPlainText(displayArticle.content) || undefined,
        articleSection: tags,
        keywords: tags.join(', '),
        citation: displayArticle.sourceUrl || undefined,
        isAccessibleForFree: true,
        breadcrumb: { '@id': `${articleUrl}#breadcrumb` },
      },
      buildBreadcrumbList({
        pageUrl: articleUrl,
        columnName: 'AI 行业热点',
        columnUrl: 'https://www.weilai.wang/hot',
        title: displayArticle.title,
      }),
    ],
  };

  return (
    <ModernLayout 
       navigation={navigation}
       settings={settings}
       tags={sidebarTags}
       headerContent={headerContent}
       hideHeaderOnScroll
       className="bg-[#02103d] text-white"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="min-h-screen md:pt-24 px-0 md:px-4 pb-20 w-full mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4">
            {/* Main Content */}
            <article className="article-shell min-w-0">
              <div className="article-glass bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
                {detailImage && (
                  <div className="relative w-full aspect-video overflow-hidden bg-white/5 border-b border-white/10 shadow-2xl shadow-purple-500/10">
                    <Image 
                      src={detailImage}
                      alt={displayArticle.title}
                      fill
                      className="object-cover hover:scale-105 transition-transform duration-700"
                      priority
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 60vw"
                    />
                  </div>
                )}

                <div className="p-4 md:p-8">
                  <h1 className="article-title detail-page-title-gradient w-full max-w-none text-left text-2xl md:text-3xl lg:text-4xl font-bold leading-tight mb-6">
                  {displayArticle.title}
                </h1>

                <div className="mb-6 md:mb-10">
                  <div className="flex flex-wrap items-center gap-6 text-sm text-gray-400 mb-8">
                    <div className="flex items-center gap-2">
                      <Calendar size={16} />
                      <time>{formattedDate}</time>
                    </div>
                    
                    {displayArticle.source && (
                      <div className="flex items-center gap-2">
                        <Globe size={16} />
                        {displayArticle.sourceUrl ? (
                          <a 
                            href={displayArticle.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-blue-400 hover:text-blue-300 transition-colors"
                          >
                            {displayArticle.source}
                            <ExternalLink size={14} />
                          </a>
                        ) : (
                          <span>{displayArticle.source}</span>
                        )}
                      </div>
                    )}

                    {displayArticle.author && (
                      <div className="flex items-center gap-2">
                        <span className="text-gray-500">作者:</span>
                        <span>{displayArticle.author}</span>
                      </div>
                    )}

                    <Suspense fallback={<div className="flex items-center gap-1.5 text-gray-400 text-sm" aria-label="阅读量加载中">—</div>}>
                      <DeferredViewCount slug={String(displayArticle.id)} type="article" />
                    </Suspense>

                    <div className="w-px h-4 bg-gray-700 mx-2 hidden md:block"></div>

                    <Link 
                      href="/hot"
                      className="inline-flex items-center text-gray-400 hover:text-white transition-colors group text-sm md:text-base"
                    >
                      <ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" />
                      返回热点列表
                    </Link>
                  </div>

                  {/* Read Aloud Button */}
                  <div className="mb-8">
                    <ReadAloudButton 
                      articleId={displayArticle.id}
                      contentSelector=".article-content"
                    />
                  </div>

                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="article-tags flex flex-wrap gap-2 mb-8">
                      {tags.map((tag, i) => (
                        <Link
                          key={i}
                          href={`/tags/${encodeURIComponent(tag)}`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 text-sm border border-purple-500/20 hover:bg-purple-500/20 transition-colors"
                        >
                          <Tag size={14} />
                          {tag}
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Summary */}
                  {summaryPlain && (
                    <div className="article-summary px-4 py-3 bg-blue-500/10 border-l-4 border-blue-500 rounded-r-lg mb-8">
                      <p className="text-blue-200 italic leading-relaxed">
                        {summaryPlain}
                      </p>
                    </div>
                  )}

                  {/* Article Content - Optimized Styling */}
                  <ArticleContent content={displayArticle.content} className="prose prose-invert prose-lg max-w-none" />
                  <section className="mt-10 rounded-2xl border border-cyan-400/20 bg-cyan-400/[.06] p-6" aria-labelledby="related-services">
                    <h2 id="related-services" className="text-2xl font-bold text-white">相关 AI 服务</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-300">将资讯与趋势转化为可落地的品牌内容、知识资产和业务应用。</p>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <Link href="/gallery/7" className="rounded-xl border border-white/10 p-4 hover:border-cyan-300"><strong>GEO 生成式引擎优化</strong><span className="mt-1 block text-sm text-slate-400">提升品牌在 AI 答案中的可见度</span></Link>
                      <Link href="/gallery/10" className="rounded-xl border border-white/10 p-4 hover:border-cyan-300"><strong>企业 AI 知识库</strong><span className="mt-1 block text-sm text-slate-400">沉淀可检索、可问答的企业知识</span></Link>
                    </div>
                  </section>
                </div>
                </div>
              </div>
              <HotColumnMoreOnScroll currentId={Number(displayArticle.id)} />
            </article>

            {/* Sidebar */}
            <aside className="lg:w-[390px]">
              <div className="space-y-6 lg:sticky lg:top-4">
                {/* Related Articles */}
                <div className="intel-panel bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
                  <div className="px-6 pt-4 pb-2">
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                      <ExternalLink size={18} className="text-purple-400" />
                      相关文章
                    </h3>
                  </div>
                  <div className="flex flex-col max-h-[400px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-gradient-to-b [&::-webkit-scrollbar-thumb]:from-purple-500 [&::-webkit-scrollbar-thumb]:to-blue-500 [&::-webkit-scrollbar-thumb]:rounded-full">
                    {relatedPosts.length > 0 ? (
                      relatedPosts.map((post: any) => {
                        const date = post.publishedAt 
                          ? new Date(post.publishedAt).toISOString().slice(0,10)
                          : new Date(post.createdAt).toISOString().slice(0,10);
                        return (
                          <Link
                            key={post.id}
                            href={`/hot/${post.id}`}
                            className="block group relative px-6 py-4 hover:bg-gradient-to-r hover:from-purple-500/10 hover:to-blue-500/10 transition-all border-t border-white/5 first:border-t-0"
                          >
                            <h4 className="text-gray-300 group-hover:text-purple-400 transition-colors font-medium mb-2 line-clamp-2 text-lg">
                              {post.title}
                            </h4>
                            <time className="text-sm text-gray-500 block">
                              {date}
                            </time>
                          </Link>
                        );
                      })
                    ) : (
                      <p className="px-6 py-4 text-gray-500">暂无相关文章</p>
                    )}
                  </div>
                </div>

                {/* Tags Cloud */}
                {uniqueTags.size > 0 && (
                  <div className="intel-panel bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
                    <div className="px-6 py-4 border-b border-white/10">
                      <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Tag size={18} className="text-blue-400" />
                        热门标签
                      </h3>
                    </div>
                    <div className="p-6 flex flex-wrap gap-2">
                      {Array.from(uniqueTags).map((tag, i) => (
                        <Link 
                          key={i} 
                          href={`/tags/${encodeURIComponent(tag)}`}
                          className={`px-3 py-1 border rounded-full text-sm transition-all hover:bg-purple-500/20 hover:text-purple-400 hover:border-purple-500/50 ${
                            tags.includes(tag)
                            ? 'bg-purple-500/20 text-purple-400 border-purple-500/50'
                            : 'bg-white/5 border-white/10 text-gray-300'
                          }`}
                        >
                          {tag}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
      </div>

      {/* Article Content Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        .article-content {
          color: #e5e7eb;
          line-height: 1.8;
        }
        
        .article-content h1 {
          font-size: 2.25rem;
          font-weight: 700;
          color: #fff;
          margin: 2rem 0 1rem;
          padding-bottom: 0.5rem;
          border-bottom: 2px solid #7c3aed;
        }
        
        .article-content h2 {
          font-size: 1.75rem;
          font-weight: 600;
          color: #fff;
          margin: 2rem 0 1rem;
          padding-bottom: 0.5rem;
          border-bottom: 1px solid #4b5563;
        }
        
        .article-content h3 {
          font-size: 1.5rem;
          font-weight: 600;
          color: #f3f4f6;
          margin: 1.5rem 0 0.75rem;
        }
        
        .article-content h4 {
          font-size: 1.25rem;
          font-weight: 600;
          color: #f3f4f6;
          margin: 1.25rem 0 0.5rem;
        }
        
        .article-content p {
          margin: 1rem 0;
          text-align: justify;
        }
        
        .article-content ul, .article-content ol {
          margin: 1rem 0;
          padding-left: 1.5rem;
        }
        
        .article-content ul li {
          list-style-type: disc;
          margin: 0.5rem 0;
          padding-left: 0.5rem;
        }
        
        .article-content ol li {
          list-style-type: decimal;
          margin: 0.5rem 0;
          padding-left: 0.5rem;
        }
        
        .article-content blockquote {
          margin: 1.5rem 0;
          padding: 1rem 1.5rem;
          background: rgba(124, 58, 237, 0.1);
          border-left: 4px solid #7c3aed;
          border-radius: 0 8px 8px 0;
          font-style: italic;
          color: #d1d5db;
        }
        
        .article-content blockquote p {
          margin: 0;
        }
        
        .article-content code {
          background: rgba(75, 85, 99, 0.5);
          padding: 0.2rem 0.4rem;
          border-radius: 4px;
          font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
          font-size: 0.9em;
          color: #fbbf24;
        }
        
        .article-content pre {
          background: #1f2937;
          padding: 1.5rem;
          border-radius: 8px;
          overflow-x: auto;
          margin: 1.5rem 0;
          border: 1px solid #374151;
        }
        
        .article-content pre code {
          background: transparent;
          padding: 0;
          color: #e5e7eb;
          font-size: 0.9rem;
          line-height: 1.6;
        }
        
        .article-content img {
          max-width: 100%;
          height: auto;
          border-radius: 8px;
          margin: 1.5rem 0;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);
        }
        
        .article-content a {
          color: #60a5fa;
          text-decoration: none;
          border-bottom: 1px solid transparent;
          transition: all 0.2s;
        }
        
        .article-content a:hover {
          color: #93c5fd;
          border-bottom-color: #93c5fd;
        }
        
        .article-content table {
          width: 100%;
          border-collapse: collapse;
          margin: 1.5rem 0;
          background: rgba(31, 41, 55, 0.5);
          border-radius: 8px;
          overflow: hidden;
        }
        
        .article-content th {
          background: rgba(124, 58, 237, 0.2);
          color: #fff;
          font-weight: 600;
          padding: 0.75rem 1rem;
          text-align: left;
          border-bottom: 2px solid #7c3aed;
        }
        
        .article-content td {
          padding: 0.75rem 1rem;
          border-bottom: 1px solid #374151;
          color: #d1d5db;
        }
        
        .article-content tr:last-child td {
          border-bottom: none;
        }
        
        .article-content tr:hover td {
          background: rgba(124, 58, 237, 0.05);
        }
        
        .article-content hr {
          border: none;
          border-top: 1px solid #4b5563;
          margin: 2rem 0;
        }
        
        .article-content strong {
          color: #fff;
          font-weight: 600;
        }
        
        .article-content em {
          color: #d1d5db;
        }
        
        /* Responsive adjustments */
        @media (max-width: 768px) {
          .article-content h1 {
            font-size: 1.75rem;
          }
          
          .article-content h2 {
            font-size: 1.5rem;
          }
          
          .article-content h3 {
            font-size: 1.25rem;
          }
          
          .article-content pre {
            padding: 1rem;
            font-size: 0.85rem;
          }
        }
      `}} />
    </ModernLayout>
  );
}
