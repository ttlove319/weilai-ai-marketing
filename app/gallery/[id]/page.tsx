import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound, permanentRedirect } from 'next/navigation';
import { Calendar, ArrowLeft, ExternalLink, Tag, Eye } from 'lucide-react';
import { readGalleryStories } from '@/app/lib/gallery-stories';
import { getPublicSettings } from '@/app/lib/settings';
import { getNavigation } from '@/app/lib/navigation';
import { getHotTags } from '@/app/actions/get-hot-tags';
import ModernLayout from '@/app/components/modern/ModernLayout';
import ModernSearch from '@/app/components/modern/ModernSearch';
import ReadAloudButton from '@/app/components/modern/ReadAloudButton';
import ArticleContent from '@/app/components/ArticleContent';
import { articleContentToPlainText, articleMetaDescription } from '@/app/lib/article-content';
import NextGalleryOnScroll from './NextGalleryOnScroll';
import GalleryConsultCta from './GalleryConsultCta';
import { buildBreadcrumbList } from '@/app/lib/breadcrumb-jsonld';
import { buildArticleTagCloud, normalizeArticleTags } from '@/app/lib/article-tags';

type Props = { params: Promise<{ id: string }> };
const site = 'https://www.weilai.wang';

async function getStory(id: string) {
  if (!/^\d+$/.test(id)) return null;
  const stories = await readGalleryStories();
  const story = stories.find((item) => item.id === Number(id));
  if (story?.redirectTo) permanentRedirect(story.redirectTo);
  return story?.isVisible ? story : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const story = await getStory(id);
  if (!story) return { title: '图文未找到', robots: { index: false } };
  const url = `${site}/gallery/${story.id}`;
  const description = articleMetaDescription(story.description || story.content, 180);
  const tags = normalizeArticleTags({ tags: story.highlights, title: story.title, summary: story.description, content: story.content });
  const image = story.image.startsWith('http') ? story.image : `${site}${story.image}`;
  return {
    title: story.title, description, keywords: tags,
    alternates: { canonical: url },
    openGraph: { type: 'article', title: story.title, description, url, images: [{ url: image, alt: story.altText || story.title }], publishedTime: story.createdAt, modifiedTime: story.updatedAt },
    twitter: { card: 'summary_large_image', title: story.title, description, images: [image] },
  };
}

export default async function GalleryStoryPage({ params }: Props) {
  const { id } = await params;
  const story = await getStory(id);
  if (!story) notFound();
  const [settings, navigation, sidebarTags, stories] = await Promise.all([getPublicSettings(), getNavigation(), getHotTags(8), readGalleryStories()]);
  const image = story.image.startsWith('http') ? story.image : `${site}${story.image}`;
  const relatedPosts = stories.filter((item) => item.isVisible && !item.redirectTo && item.id !== story.id).slice(0, 8);
  const visibleStories = stories.filter((item) => item.isVisible && !item.redirectTo);
  const currentIndex = visibleStories.findIndex((item) => item.id === story.id);
  const continuationStories = currentIndex >= 0
    ? visibleStories.slice(currentIndex + 1).map(({ id: nextId, title }) => ({ id: nextId, title }))
    : [];
  const currentTags = normalizeArticleTags({ tags: story.highlights, title: story.title, summary: story.description, content: story.content });
  const relatedTags = buildArticleTagCloud(currentTags, visibleStories.map((item) => ({ tags: item.highlights, title: item.title, summary: item.description, content: item.content })));
  const formattedDate = new Date(story.createdAt).toISOString().slice(0, 10);
  const url = `${site}/gallery/${story.id}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article', headline: story.title,
        mainEntityOfPage: url, image: [image], datePublished: story.createdAt, dateModified: story.updatedAt,
        author: [{ '@type': 'Organization', name: settings?.siteName || '未来已来 AI 门户', url: site }],
        publisher: { '@type': 'Organization', '@id': `${site}/#organization`, name: settings?.siteName || '未来已来 AI 门户', url: `${site}/` },
        description: articleContentToPlainText(story.description), articleBody: articleContentToPlainText(story.content) || undefined, articleSection: currentTags,
        keywords: currentTags.join(', '), isAccessibleForFree: true, inLanguage: 'zh-CN',
        breadcrumb: { '@id': `${url}#breadcrumb` },
      },
      buildBreadcrumbList({
        pageUrl: url,
        columnName: 'AI 服务与解决方案',
        columnUrl: `${site}/gallery`,
        title: story.title,
      }),
    ],
  };
  const headerContent = <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
    <div className="hidden md:block w-full max-w-[320px] ml-auto lg:w-auto lg:max-w-none lg:ml-0 lg:col-start-10 lg:col-span-3 pointer-events-auto"><ModernSearch placeholder="Search..." /></div>
  </div>;

  return <ModernLayout navigation={navigation} settings={settings} tags={sidebarTags} headerContent={headerContent} hideHeaderOnScroll className="bg-[#02103d] text-white">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    <div className="min-h-screen md:pt-24 px-0 md:px-4 pb-20 w-full mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-8 lg:gap-4">
        <div className="article-shell min-w-0">
          <article id={`gallery-story-${story.id}`} data-gallery-story-id={story.id} data-gallery-story-title={story.title}>
            <div className="article-glass bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
            <div className="relative w-full aspect-video overflow-hidden bg-white/5 border-b border-white/10 shadow-2xl shadow-purple-500/10">
              <Image src={story.image} alt={story.altText || story.title} fill className="object-cover hover:scale-105 transition-transform duration-700" priority sizes="(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 60vw" />
            </div>
            <div className="p-4 md:p-8">
              <h1 className="article-title detail-page-title-gradient w-full max-w-none text-left text-2xl md:text-3xl lg:text-4xl font-bold leading-tight mb-6">{story.title}</h1>
              <div className="mb-6 md:mb-10">
                <div className="flex flex-wrap items-center gap-6 text-sm text-gray-400 mb-8">
                  <div className="flex items-center gap-2"><Calendar size={16} /><time dateTime={story.createdAt}>{formattedDate}</time></div>
                  <div className="flex items-center gap-2"><span className="text-gray-500">作者:</span><span>未来已来编辑部</span></div>
                  <div className="flex items-center gap-2"><Eye size={16} className="text-gray-400" /><span className="text-gray-400 text-sm">图文动态</span></div>
                  <div className="w-px h-4 bg-gray-700 mx-2 hidden md:block" />
                  <Link href="/#product-gallery-title" className="inline-flex items-center text-gray-400 hover:text-white transition-colors group text-sm md:text-base"><ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" />返回图文动态</Link>
                </div>
                {story.content && <div className="mb-8"><ReadAloudButton articleId={`gallery-${story.id}`} contentSelector={`#gallery-story-${story.id} .article-content`} /></div>}
                {currentTags.length > 0 && <div className="article-tags flex flex-wrap gap-2 mb-8">{currentTags.map((tag) => <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 text-sm border border-purple-500/20"><Tag size={14} />{tag}</span>)}</div>}
                <div className="article-summary px-4 py-3 bg-blue-500/10 border-l-4 border-blue-500 rounded-r-lg mb-8"><p className="text-blue-200 italic leading-relaxed">{story.description}</p></div>
                <ArticleContent content={story.content} className="prose prose-invert prose-lg max-w-none" />
                <GalleryConsultCta storyId={story.id} title={story.title} />
              </div>
            </div>
            </div>
          </article>
          {continuationStories.length > 0 && <NextGalleryOnScroll initialId={story.id} initialTitle={story.title} siteName={settings?.siteName || '未来已来'} stories={continuationStories} />}
        </div>
        <aside className="lg:w-[390px]">
          <div className="space-y-6 lg:sticky lg:top-4">
            <div className="intel-panel bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden">
              <div className="px-6 pt-4 pb-2"><h3 className="text-2xl font-bold text-white flex items-center gap-2"><ExternalLink size={18} className="text-purple-400" />相关文章</h3></div>
              <div className="flex flex-col max-h-[400px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-gradient-to-b [&::-webkit-scrollbar-thumb]:from-purple-500 [&::-webkit-scrollbar-thumb]:to-blue-500 [&::-webkit-scrollbar-thumb]:rounded-full">
                {relatedPosts.map((post) => <Link key={post.id} href={`/gallery/${post.id}`} className="block group relative px-6 py-4 hover:bg-gradient-to-r hover:from-purple-500/10 hover:to-blue-500/10 transition-all border-t border-white/5 first:border-t-0"><h4 className="text-gray-300 group-hover:text-purple-400 transition-colors font-medium mb-2 line-clamp-2 text-lg">{post.title}</h4><time className="text-sm text-gray-500 block">{new Date(post.createdAt).toISOString().slice(0, 10)}</time></Link>)}
              </div>
            </div>
            {relatedTags.length > 0 && <div className="intel-panel bg-[#0f1d4a] backdrop-blur-md rounded-none md:rounded-2xl border-y md:border border-white/10 overflow-hidden"><div className="px-6 py-4 border-b border-white/10"><h3 className="text-xl font-bold text-white flex items-center gap-2"><Tag size={18} className="text-blue-400" />热门标签</h3></div><div className="p-6 flex flex-wrap gap-2">{relatedTags.map((tag) => <span key={tag} className={`px-3 py-1 border rounded-full text-sm ${currentTags.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase()) ? 'bg-purple-500/20 text-purple-400 border-purple-500/50' : 'bg-white/5 border-white/10 text-gray-300'}`}>{tag}</span>)}</div></div>}
          </div>
        </aside>
      </div>
    </div>
    <style dangerouslySetInnerHTML={{ __html: `.article-content{color:#e5e7eb;line-height:1.8}.article-content p{margin:1rem 0;text-align:justify}` }} />
  </ModernLayout>;
}
