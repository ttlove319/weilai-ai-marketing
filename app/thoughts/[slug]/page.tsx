import { prisma } from '@/app/lib/prisma';
import { notFound, permanentRedirect } from 'next/navigation';
import { Calendar, ArrowLeft, Tag } from 'lucide-react';
import Link from 'next/link';
import { Metadata } from 'next';
import Image from 'next/image';
import ViewCount from '@/app/components/ViewCount';
import { getPublicSettings } from '@/app/lib/settings';
import { getNavigation } from '@/app/lib/navigation';
import { getHotTags } from '@/app/actions/get-hot-tags';
import ModernLayout from '@/app/components/modern/ModernLayout';
import ModernSearch from '@/app/components/modern/ModernSearch';
import ReadAloudButton from '@/app/components/modern/ReadAloudButton';

import ArticleContent from '@/app/components/ArticleContent';
import { articleContentToPlainText, articleMetaDescription } from '@/app/lib/article-content';
import { buildArticleTagCloud, normalizeArticleTags } from '@/app/lib/article-tags';
import { absoluteSiteImage, extractFirstArticleImage } from '@/app/lib/article-image';
import ThoughtsColumnMoreOnScroll from './ThoughtsColumnMoreOnScroll';

async function getThought(slug: string) {
  let thought = await prisma.thought.findUnique({
    where: { slug },
  });

  if (!thought) {
      // Try ID if it looks like a number
      const id = parseInt(slug);
      if (!isNaN(id)) {
          thought = await prisma.thought.findUnique({
              where: { id },
          });
      }
  }
  if (thought?.redirectTo) permanentRedirect(thought.redirectTo);
  return thought;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const thought = await getThought(slug);
  const canonical = `https://www.weilai.wang/thoughts/${encodeURIComponent(slug)}`;
  const settingsForMeta = await getPublicSettings().catch(() => null);
  const ogImageFallback = settingsForMeta?.ogImage
    ? (String(settingsForMeta.ogImage).startsWith('http') ? String(settingsForMeta.ogImage) : `https://www.weilai.wang${settingsForMeta.ogImage}`)
    : 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png';

  if (!thought) {
    return {
      title: 'Thought Not Found',
    };
  }

  // 去掉 HTML 标签；仅在超长时截断加省略号
  const description = articleMetaDescription(thought.content, 160);

  const keywords = normalizeArticleTags({ tags: thought.tags, title: thought.title, summary: thought.summary, content: thought.content });
  const metaImage = absoluteSiteImage(thought.coverImage || extractFirstArticleImage(thought.content)) || ogImageFallback;

  return {
    title: thought.title,
    description: description,
    keywords: keywords,
    alternates: { canonical },
    openGraph: {
      title: thought.title,
      description: description,
      type: 'article',
      publishedTime: thought.date,
      modifiedTime: thought.date,
      url: canonical,
      siteName: '未来已来',
      locale: 'zh_CN',
      images: [{ url: metaImage, alt: thought.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: thought.title,
      description: description,
      images: [metaImage],
    },
  };
}

export default async function ThoughtDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  
  const [settings, navigation, sidebarTags] = await Promise.all([
    getPublicSettings(),
    getNavigation(),
    getHotTags(8)
  ]);

  const thought = await getThought(slug);

  if (!thought) {
    notFound();
  }

  const displayImage = thought.coverImage || extractFirstArticleImage(thought.content);
  const currentTags = normalizeArticleTags({ tags: thought.tags, title: thought.title, summary: thought.summary, content: thought.content });

  const plainDescription = articleMetaDescription(thought.content, 160);
  const thoughtUrl = `https://www.weilai.wang/thoughts/${encodeURIComponent(thought.slug)}`;
  const ogFallback = settings?.ogImage
    ? (String(settings.ogImage).startsWith('http') ? String(settings.ogImage) : `https://www.weilai.wang${settings.ogImage}`)
    : 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: thought.title,
    description: plainDescription,
    articleBody: articleContentToPlainText(thought.content) || undefined,
    datePublished: thought.date,
    dateModified: thought.date,
    mainEntityOfPage: thoughtUrl,
    url: thoughtUrl,
    inLanguage: 'zh-CN',
    author: { '@type': 'Organization', '@id': 'https://www.weilai.wang/#organization', name: '未来已来编辑部' },
    publisher: {
      '@type': 'Organization',
      '@id': 'https://www.weilai.wang/#organization',
      name: settings?.siteName || '未来已来 AI 门户',
      logo: { '@type': 'ImageObject', url: ogFallback },
    },
    image: [absoluteSiteImage(displayImage) || ogFallback],
    articleSection: currentTags,
    keywords: currentTags.join(', '),
    isAccessibleForFree: true,
  };

  const recentThoughts = await prisma.thought.findMany({
    where: { NOT: { id: thought.id }, redirectTo: null },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take: 5,
    select: {
      id: true,
      title: true,
      slug: true,
      date: true
    }
  });

  const allTags = await prisma.thought.findMany({
    select: { tags: true, title: true, summary: true },
    where: { redirectTo: null },
    orderBy: { date: 'desc' },
    take: 50
  });

  const relatedTags = buildArticleTagCloud(currentTags, allTags.map((item) => ({ tags: item.tags, title: item.title, summary: item.summary })));

  const headerContent = (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
        <div className="hidden md:block w-full max-w-[320px] ml-auto lg:w-auto lg:max-w-none lg:ml-0 lg:col-start-10 lg:col-span-3 pointer-events-auto">
            <ModernSearch placeholder="Search thoughts..." />
        </div>
    </div>
  );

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
      <div className="min-h-screen relative">
        {displayImage && (
          <div className="fixed inset-0 z-0 pointer-events-none">
            {/* Base dark layer to override global background */}
            <div className="absolute inset-0 bg-[#050505]" />
            
            {/* Main tone extracted from image (simulated via heavy blur) */}
            <div 
              className="absolute inset-0 bg-cover bg-center opacity-50 blur-[100px] scale-110"
              style={{ backgroundImage: `url(${displayImage})` }}
            />
            {/* Top-left image part with gradient fade */}
            <div 
              className="absolute top-0 left-0 w-full h-full max-w-[35vw] max-h-[35vh] bg-no-repeat bg-left-top opacity-50"
              style={{ 
                backgroundImage: `url(${displayImage})`,
                backgroundSize: 'contain',
                maskImage: 'radial-gradient(circle at top left, black 0%, transparent 60%)',
                WebkitMaskImage: 'radial-gradient(circle at top left, black 0%, transparent 60%)'
              }}
            />
            {/* Overlay gradient to ensure text readability */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/40 to-black/80" />
          </div>
        )}

        <div className="relative z-10 px-0 md:px-4 pb-10 md:pt-24 md:pb-20 w-full mx-auto">
        <Link href="/thoughts" prefetch={false} className="hidden md:inline-flex items-center text-gray-400 hover:text-white mb-8 transition-colors">
          <ArrowLeft size={20} className="mr-2" />
          返回列表
        </Link>
        
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4">
          <div className="min-w-0">
            <article className="prose prose-invert prose-lg max-w-none bg-[#0f1d4a] backdrop-blur-md p-4 md:p-8 md:mx-0 rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
              {displayImage && <div className="not-prose relative -mx-4 -mt-4 mb-8 aspect-video overflow-hidden border-b border-white/10 bg-white/5 shadow-2xl shadow-purple-500/10 md:-mx-8 md:-mt-8"><Image src={displayImage} alt={thought.title} fill className="object-cover hover:scale-105 transition-transform duration-700" priority sizes="(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 60vw" /></div>}
              <header className="mb-10">
                  <h1 className="detail-page-title-gradient w-full max-w-none text-left [text-wrap:pretty] text-3xl md:text-4xl font-bold my-6 leading-tight break-words">
                      {thought.title}
                  </h1>
                  <div className="flex items-center gap-6 text-gray-400 text-sm">
                      <div className="flex items-center gap-2">
                          <Calendar size={16} />
                          <time>{thought.date}</time>
                      </div>
                      <ViewCount slug={thought.slug} type="thought" />

                      <div className="w-px h-4 bg-gray-700 mx-2"></div>

                      <Link href="/thoughts" prefetch={false} className="inline-flex items-center text-gray-400 hover:text-white transition-colors group text-sm md:text-base">
                        <ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" />
                        返回列表
                      </Link>
                  </div>
              </header>

              {currentTags.length > 0 && <div className="not-prose article-tags flex flex-wrap gap-2 mb-8">{currentTags.map((tag) => <Link key={tag} href={`/thoughts?tag=${encodeURIComponent(tag)}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/10 text-purple-300 text-sm border border-purple-500/20 hover:bg-purple-500/20"><Tag size={14} />{tag}</Link>)}</div>}
              
              <div className="mb-8">
                  <ReadAloudButton articleId={`thought-${thought.id}`} contentSelector="#thought-main-content" />
              </div>

              <ArticleContent id="thought-main-content" content={thought.content} className="text-gray-300 leading-loose" />
            </article>
            <ThoughtsColumnMoreOnScroll currentId={thought.id} />
          </div>

            <aside className="lg:w-[390px]">
            <div className="space-y-6 lg:sticky lg:top-4">
              <div className="bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
                <div className="px-6 pt-4 pb-2">
                  <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                    <Calendar size={18} className="text-purple-400" />
                    最新文章
                  </h3>
                </div>
                <div className="flex flex-col max-h-[400px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-gradient-to-b [&::-webkit-scrollbar-thumb]:from-purple-500 [&::-webkit-scrollbar-thumb]:to-blue-500 [&::-webkit-scrollbar-thumb]:rounded-full">
                  {recentThoughts.map((post) => (
                    <Link 
                      key={post.id} 
                      href={`/thoughts/${post.slug}`}
                      prefetch={false}
                      className="block group relative px-6 py-4 hover:bg-gradient-to-r hover:from-purple-500/10 hover:to-blue-500/10 transition-all border-t border-white/5 first:border-t-0"
                    >
                      <h4 className="text-gray-300 group-hover:text-purple-400 transition-colors font-medium mb-2 line-clamp-2 text-lg">
                        {post.title}
                      </h4>
                      <time className="text-sm text-gray-500 block">
                        {post.date}
                      </time>
                    </Link>
                  ))}
                </div>
              </div>

              {relatedTags.length > 0 && (
                <div className="bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
                  <div className="p-6 pb-4">
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                      <Tag size={18} className="text-blue-400" />
                      热门标签
                    </h3>
                  </div>
                  <div className="p-6 pt-0 flex flex-wrap gap-2">
                    {relatedTags.map((tag) => (
                      <Link 
                        key={tag} 
                        href={`/thoughts?tag=${encodeURIComponent(tag)}`}
                        prefetch={false}
                        className={`px-3 py-1 border rounded-full text-base transition-all hover:bg-purple-500/20 hover:text-purple-400 hover:border-purple-500/50 ${
                          currentTags.includes(tag)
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
      </div>
    </ModernLayout>
  );
}
