import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import ModernLayout from '@/app/components/modern/ModernLayout';
import { readGalleryStories, type GalleryStoryRecord } from '@/app/lib/gallery-stories';
import { getPublicSettings } from '@/app/lib/settings';
import { getNavigation } from '@/app/lib/navigation';
import { getHotTags } from '@/app/actions/get-hot-tags';

export const metadata: Metadata = {
  title: 'AI 服务与解决方案',
  description: '浏览未来已来的智能官网、GEO、企业 AI 知识库、应用开发、AI 视频与创意设计服务。',
  alternates: { canonical: 'https://www.weilai.wang/gallery' },
  openGraph: {
    title: 'AI 服务与解决方案 | 未来已来',
    description: '浏览未来已来的智能官网、GEO、企业 AI 知识库、应用开发、AI 视频与创意设计服务。',
    type: 'website',
    url: 'https://www.weilai.wang/gallery',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: 'AI 服务与解决方案 - 未来已来' }],
  },
};

const groups = [
  { name: '智能官网', words: ['官网', '网站', '门户'] },
  { name: 'GEO', words: ['GEO', '生成式', '搜索优化'] },
  { name: 'AI 知识库', words: ['知识库', '知识', '问答'] },
  { name: '应用开发', words: ['开发', '应用', '小程序', '系统'] },
  { name: 'AI 视频与设计', words: ['视频', '设计', '视觉', 'AIGC'] },
];

function classify(story: GalleryStoryRecord) {
  const haystack = `${story.title} ${story.description} ${story.highlights.join(' ')}`.toLowerCase();
  return groups.find((group) => group.words.some((word) => haystack.includes(word.toLowerCase())))?.name || '更多解决方案';
}

export default async function GalleryPage() {
  const [stories, settings, navigation, tags] = await Promise.all([
    readGalleryStories(), getPublicSettings(), getNavigation(), getHotTags(8),
  ]);
  const visible = stories.filter((story) => story.isVisible);
  const names = [...groups.map((group) => group.name), '更多解决方案'];

  return <ModernLayout navigation={navigation} settings={settings} tags={tags} className="bg-[#02103d] text-white">
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-20 md:px-8">
      <header className="mb-12 max-w-3xl">
        <p className="gallery-eyebrow mb-3 text-sm font-semibold tracking-[.2em] text-cyan-300">SERVICES & SOLUTIONS</p>
        <h1 className="text-4xl font-black md:text-6xl">AI 服务与解决方案</h1>
        <p className="mt-5 text-lg leading-8 text-slate-300">从内容可见度到业务系统落地，为企业提供智能官网、GEO、知识库、应用开发及 AI 创意服务。</p>
      </header>
      {names.map((name) => {
        const items = visible.filter((story) => classify(story) === name);
        if (!items.length) return null;
        return <section key={name} className="mb-14" aria-labelledby={`group-${name}`}>
          <h2 id={`group-${name}`} className="gallery-group-title mb-6 text-2xl font-bold text-cyan-200">{name}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((story) => <Link key={story.id} href={`/gallery/${story.id}`} className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[.05] transition hover:-translate-y-1 hover:border-cyan-300/50">
              <div className="relative aspect-video"><Image src={story.image} alt={story.altText || story.title} fill className="object-cover transition duration-500 group-hover:scale-105" sizes="(max-width: 768px) 100vw, 33vw" /></div>
              <div className="p-5"><h3 className="text-xl font-bold group-hover:text-cyan-300">{story.title}</h3><p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-300">{story.description}</p></div>
            </Link>)}
          </div>
        </section>;
      })}
    </main>
  </ModernLayout>;
}
