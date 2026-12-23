import { prisma } from '@/app/lib/prisma';
import { notFound, permanentRedirect } from 'next/navigation';
import { Calendar, ArrowLeft, Tag } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import ViewCount from '@/app/components/ViewCount';
import { cache, Suspense } from 'react';
import { getPublicSettings } from '@/app/lib/settings';
import { getNavigation } from '@/app/lib/navigation';
import { getHotTags } from '@/app/actions/get-hot-tags';
import ModernLayout from '@/app/components/modern/ModernLayout';
import ModernSearch from '@/app/components/modern/ModernSearch';
import ReadAloudButton from '@/app/components/modern/ReadAloudButton';
import { canonicalUpdatePath } from '@/app/lib/update-redirects';
import ArticleContent from '@/app/components/ArticleContent';
import { articleContentToPlainText, articleMetaDescription } from '@/app/lib/article-content';
import { buildArticleTagCloud, normalizeArticleTags } from '@/app/lib/article-tags';
import { absoluteSiteImage, extractFirstArticleImage } from '@/app/lib/article-image';
import UpdatesColumnMoreOnScroll from './UpdatesColumnMoreOnScroll';

const getUpdate = cache(async (id: number) => {
  // Synthetic UserPost ids (list/API use 300000+offset); detail page must resolve them too.
  if (id >= 300000) {
    const userPost = await prisma.userpost.findUnique({
      where: { id: id - 300000 },
    });
    if (!userPost || userPost.status !== 'published') return null;
    return {
      id: userPost.id + 300000,
      date: userPost.createdAt.toISOString().split('T')[0],
      title: userPost.title,
      content: userPost.content,
      body: userPost.content,
      type: 'purple',
      tags: null as string | null,
      videoUrl: null as string | null,
      coverImage: userPost.coverImage,
      isSticky: userPost.isTop,
    };
  }
  const update = await prisma.update.findUnique({
    where: { id },
  });
  if (update?.redirectTo) permanentRedirect(update.redirectTo);
  return update;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const updateId = /^\d+$/.test(id) ? Number(id) : Number.NaN;
  
  if (isNaN(updateId)) {
    notFound();
  }

  const update = await getUpdate(updateId);
  if (!update) {
    notFound();
  }

  const canonical = `https://www.weilai.wang/updates/${update.id}`;
  const description = articleMetaDescription(update.content || update.body, 160);

  const keywords = normalizeArticleTags({ tags: update.tags, title: update.title, summary: update.content, content: update.body });
  const settings = await getPublicSettings().catch(() => null);
  const fallbackImage = absoluteSiteImage(settings?.ogImage) || 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png';
  const metaImage = absoluteSiteImage(update.coverImage || extractFirstArticleImage(update.body || update.content)) || fallbackImage;

  return {
    title: update.title || `Update on ${update.date}`,
    description,
    keywords,
    alternates: { canonical },
    openGraph: {
      title: update.title || `Update on ${update.date}`,
      description,
      type: 'article',
      url: canonical,
      publishedTime: update.date,
      images: [{ url: metaImage, alt: update.title || '站内动态' }],
    },
    twitter: { card: 'summary_large_image', title: update.title || `Update on ${update.date}`, description, images: [metaImage] },
  };
}

export default async function UpdateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const updateId = /^\d+$/.test(id) ? Number(id) : Number.NaN;

  if (isNaN(updateId)) {
    notFound();
  }

  const layoutPromise: Promise<[any, any[], any[]]> = Promise.all([getPublicSettings(), getNavigation(), getHotTags(8)])
    .catch(async (error) => {
      console.error('Failed to load layout data:', error);
      return [await getPublicSettings().catch(() => ({ siteName: 'AI Portal' } as any)), [], []];
    });
  const updatePromise = getUpdate(updateId).catch((error) => {
    console.error('Failed to load update:', error);
    return null;
  });
  const recentUpdatesPromise = prisma.update.findMany({
    where: { NOT: { id: updateId }, id: { notIn: [3991, 4081, 4082, 4083] }, redirectTo: null },
    orderBy: { date: 'desc' },
    take: 20,
    select: { id: true, title: true, date: true, type: true }
  }).catch((error) => {
    console.error('Failed to load recent updates:', error);
    return [];
  });
  const allTagsPromise = prisma.update.findMany({
    select: { tags: true, title: true },
    where: { redirectTo: null, id: { notIn: [3991, 4081, 4082, 4083] } },
    orderBy: { date: 'desc' },
    take: 50
  }).catch((error) => {
    console.error('Failed to load tags:', error);
    return [];
  });

  const [layoutData, update, recentUpdates, allTags] = await Promise.all([
    layoutPromise, updatePromise, recentUpdatesPromise, allTagsPromise
  ]);
  const [settings, navigation, sidebarTags] = layoutData;

  if (!update) {
    notFound();
  }

  const getSecureUrl = (url: string) => {
    if (!url) return '';
    if (url.includes('tasxeofyu.hd-bkt.clouddn.com') && url.startsWith('http://')) {
      return `/api/video-proxy?url=${encodeURIComponent(url)}`;
    }
    if (url.startsWith('http://')) {
      return url.replace('http://', 'https://');
    }
    return url;
  };

  const currentTags = normalizeArticleTags({ tags: update.tags, title: update.title, summary: update.content, content: update.body });
  const relatedTags = buildArticleTagCloud(currentTags, allTags.map((item) => ({
    tags: item.tags, title: item.title,
  })));
  const detailImage = update.coverImage || extractFirstArticleImage(update.body || update.content);
  const structuredImage = absoluteSiteImage(detailImage);

  const headerContent = (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
        <div className="hidden md:block w-full max-w-[320px] ml-auto lg:w-auto lg:max-w-none lg:ml-0 lg:col-start-10 lg:col-span-3 pointer-events-auto">
            <ModernSearch placeholder="Search updates..." />
        </div>
    </div>
  );
  const updateUrl = `https://www.weilai.wang/updates/${update.id}`;
  const updateJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${updateUrl}#article`,
    headline: update.title || `Update on ${update.date}`,
    mainEntityOfPage: updateUrl,
    url: updateUrl,
    datePublished: update.date,
    dateModified: update.date,
    author: {
      '@type': 'Organization',
      '@id': 'https://www.weilai.wang/#organization',
      name: '未来已来编辑部',
    },
    editor: {
      '@type': 'Person',
      '@id': 'https://www.weilai.wang/about/author#person',
      name: '豆宝平',
      url: 'https://www.weilai.wang/about/author',
    },
    publisher: { '@id': 'https://www.weilai.wang/#organization' },
    description: articleMetaDescription(update.content || update.body, 300) || undefined,
    articleBody: articleContentToPlainText(update.body || update.content) || undefined,
    articleSection: currentTags,
    keywords: currentTags.join(', '),
    image: structuredImage ? [structuredImage] : undefined,
    inLanguage: 'zh-CN',
    isAccessibleForFree: true,
  };

  return (
    <ModernLayout 
       navigation={navigation} 
       settings={settings} 
       tags={sidebarTags}
       headerContent={headerContent}
       className="bg-[#02103d] text-white"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(updateJsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="min-h-screen md:pt-24 px-0 md:px-4 pb-20 w-full mx-auto">
          
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4">
            <div className="min-w-0">
              <article className="prose prose-invert md:prose-lg max-w-none bg-[#0f1d4a] backdrop-blur-md p-4 md:p-8 rounded-none md:rounded-2xl border-y md:border border-white/10 shadow-sm overflow-hidden">
                  {(update.videoUrl || detailImage) && (
                    <div className="not-prose relative -mx-4 -mt-4 mb-8 aspect-video overflow-hidden border-b border-white/10 bg-white/5 shadow-2xl shadow-purple-500/10 md:-mx-8 md:-mt-8">
                      {update.videoUrl ? (
                        <video src={getSecureUrl(update.videoUrl)} className="h-full w-full object-contain bg-black/50" controls playsInline poster={getSecureUrl(detailImage || '') || undefined}>
                          <source src={getSecureUrl(update.videoUrl)} type="video/mp4" />您的浏览器不支持 HTML5 视频播放。
                        </video>
                      ) : (
                        <Image src={detailImage} alt={update.title || '站内动态'} fill className="object-cover hover:scale-105 transition-transform duration-700" priority sizes="(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 60vw" />
                      )}
                    </div>
                  )}
                  <header className="mb-6 md:mb-10">
                    <h1 className="text-3xl md:text-4xl font-bold text-white mb-6 leading-tight break-words">
                        {update.title || update.date}
                    </h1>
                    <div className="flex items-center gap-6 text-gray-400 text-sm flex-wrap">
                      <div className="flex items-center gap-2">
                          <Calendar size={16} />
                          <time>{update.date}</time>
                      </div>
                      <div className={`flex items-center gap-2 px-2 py-0.5 rounded-full border ${update.type === 'purple' ? 'bg-purple-500/10 text-purple-400 border-purple-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
                          <span>{update.type === 'purple' ? 'FEATURE' : 'UPDATE'}</span>
                      </div>
                      <ViewCount slug={id} type="update" />
                      
                      <div className="w-px h-4 bg-gray-700 mx-2"></div>

                      <Suspense fallback={<span className="text-gray-400 text-sm">返回列表</span>}>
                        <Link href="/updates" className="inline-flex items-center text-gray-400 hover:text-purple-300 transition-colors group text-sm md:text-base">
                          <ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" />
                          返回列表
                        </Link>
                      </Suspense>
                    </div>
                </header>

                {currentTags.length > 0 && (
                  <div className="not-prose article-tags flex flex-wrap gap-2 mb-8">
                    {currentTags.map((tag) => <Link key={tag} href={`/updates?tag=${encodeURIComponent(tag)}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-500/10 text-blue-300 text-sm border border-blue-500/20 hover:bg-blue-500/20"><Tag size={14} />{tag}</Link>)}
                  </div>
                )}

                {update.content && (
                   <div className="not-prose mb-8 block overflow-hidden rounded-xl border border-purple-500/20 border-l-4 border-l-purple-500 bg-purple-500/10">
                    <div className="px-4 pt-3 pb-2.5">
                      <h3 className="mb-1.5 mt-0 flex items-center gap-2 text-sm font-bold leading-none text-purple-300">
                         <span className="w-1 h-3 bg-purple-500 rounded-full"></span>
                         摘要
                       </h3>
                       <p className="m-0 text-base font-medium leading-6 text-gray-200">
                         {articleContentToPlainText(update.content)}
                       </p>
                     </div>
                   </div>
                 )}

                <div className="mb-8">
                    <ReadAloudButton articleId={`update-${update.id}`} contentSelector="#update-main-content" />
                </div>
                
                <ArticleContent
                  id="update-main-content"
                  content={update.body || update.content}
                  className="text-gray-300 leading-loose break-words whitespace-normal"
                />
              </article>
              <UpdatesColumnMoreOnScroll currentId={Number(update.id)} />
            </div>

            <aside className="lg:w-[390px]">
              <div className="space-y-6 lg:sticky lg:top-4">
                <div className="bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden shadow-sm">
                  <div className="px-6 pt-4 pb-2">
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                      <Calendar size={18} className="text-purple-400" />
                      最新动态
                    </h3>
                  </div>
                  <div className="flex flex-col max-h-[400px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-gradient-to-b [&::-webkit-scrollbar-thumb]:from-purple-500 [&::-webkit-scrollbar-thumb]:to-blue-500 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:from-purple-400 hover:[&::-webkit-scrollbar-thumb]:to-blue-400 transition-colors">
                    {recentUpdates.map((post) => (
                      <Suspense key={post.id} fallback={<div className="px-6 py-4 text-gray-500 text-sm">加载中…</div>}>
                        <Link 
                          href={canonicalUpdatePath(post.id) || `/updates/${post.id}`}
                          className="block group relative px-6 py-4 hover:bg-white/5 transition-all border-t border-white/10 first:border-t-0"
                        >
                          <h4 className="text-gray-300 group-hover:text-purple-300 transition-colors font-medium mb-2 line-clamp-2 text-lg">
                            {post.title || "系统更新"}
                          </h4>
                          <time className="text-sm text-gray-500 block">
                            {post.date}
                          </time>
                        </Link>
                      </Suspense>
                    ))}
                  </div>
                </div>

                {relatedTags.length > 0 && (
                  <div className="bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden shadow-sm">
                    <div className="px-6 pt-4 pb-2">
                      <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                        <Tag size={18} className="text-blue-400" />
                        热门标签
                      </h3>
                    </div>
                    <div className="p-6 pt-0 flex flex-wrap gap-2">
                      {relatedTags.map((tag) => (
                        <Suspense key={tag} fallback={<span className="px-3 py-1 border rounded-full text-sm text-gray-300 bg-white/5 border-white/10">{tag}</span>}>
                          <Link 
                            href={`/updates?tag=${encodeURIComponent(tag)}`}
                            className={`px-3 py-1 border rounded-full text-base transition-all hover:bg-blue-500/20 hover:text-blue-400 hover:border-blue-500/50 ${
                              currentTags.includes(tag)
                              ? 'bg-blue-500/20 text-blue-400 border-blue-500/50'
                              : 'bg-white/5 border-white/10 text-gray-400'
                            }`}
                          >
                          {tag}
                        </Link>
                        </Suspense>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
      </div>
    </ModernLayout>
  );
}
