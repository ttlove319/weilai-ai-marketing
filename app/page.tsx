import ModernHome from "./components/modern/ModernHome";
import { getPublicSettings } from "./lib/settings";
import { getNavigation } from "./lib/navigation";
import { getHotTags } from "./actions/get-hot-tags";
import { Metadata } from "next";
import { NextRequest } from "next/server";
// TTFB: call the API route handlers in-process instead of HTTP self-calls to
// http://localhost:3001 (same logic/ordering, no loopback HTTP + middleware hop).
import { GET as getFeed } from "./api/feed/route";
import { GET as getTrending } from "./api/trending/route";
import { GET as getBanners } from "./api/home/banner/route";
import { GET as getGalleryStories } from "./api/gallery-stories/route";

const INTERNAL_ORIGIN = 'http://localhost:3001';
function json<T>(res: Promise<Response>, fallback: T): Promise<any> {
  return res.then((r) => r.json()).catch(() => fallback);
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings().catch(() => null);
  const ogImage = settings?.ogImage
    ? (String(settings.ogImage).startsWith('http') ? String(settings.ogImage) : `https://www.weilai.wang${settings.ogImage}`)
    : 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png';
  const title = '未来已来 AI 门户 - 探索人工智能前沿，触碰未来科技';
  const description = '未来已来 AI 门户是您通往人工智能世界的窗口。我们提供最新 AI 资讯、深度技术解析、大模型应用实践以及前沿科技趋势。立即探索 AI Agent、Sora、ChatGPT 等热门话题。';

  return {
    title,
    description,
    keywords: '未来已来, AI门户, 人工智能前沿, 科技趋势, 深度学习, 机器学习, 智能体, AIGC, 数字化转型',
    alternates: {
      canonical: 'https://www.weilai.wang/',
      languages: {
        'zh-CN': 'https://www.weilai.wang',
        'en': 'https://www.weilai.wang/en',
        'x-default': 'https://www.weilai.wang/',
      },
    },
    openGraph: {
      title: '未来已来 AI 门户 - 探索人工智能前沿',
      description: '深度解析 AI 技术趋势，汇聚全球前沿科技资讯。',
      type: 'website',
      url: 'https://www.weilai.wang/',
      siteName: settings?.siteName || '未来已来',
      locale: 'zh_CN',
      images: [{ url: ogImage, width: 1200, height: 630, type: 'image/png', alt: '未来已来 AI 门户' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: '未来已来 AI 门户 - 探索人工智能前沿',
      description: '深度解析 AI 技术趋势，汇聚全球前沿科技资讯。',
      images: [ogImage],
    },
  };
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const resolvedSearchParams = await searchParams;
  const q = typeof resolvedSearchParams.q === 'string' ? resolvedSearchParams.q : undefined;

  const [settings, navigation, tags, articles, recommendations, trending, banners, galleryStories] = await Promise.all([
    getPublicSettings(),
    getNavigation(),
    getHotTags(8),
    json(Promise.resolve().then(() => getFeed(new Request(INTERNAL_ORIGIN + '/api/feed?page=1&limit=5&q=' + encodeURIComponent(q || '')))), { data: [] }),
    json(Promise.resolve().then(() => getFeed(new Request(INTERNAL_ORIGIN + '/api/feed?limit=3'))), { data: [] }),
    json(Promise.resolve().then(() => getTrending()), []),
    json(Promise.resolve().then(() => getBanners()), []),
    json(Promise.resolve().then(() => getGalleryStories(new NextRequest(INTERNAL_ORIGIN + '/api/gallery-stories'))), [])
  ]);

  return (
    <ModernHome 
      navigation={navigation} 
      settings={settings} 
      tags={tags} 
      initialQuery={q} 
      key={q || 'home'}
      initialArticles={articles.data || []}
      initialRecommendations={recommendations.data || []}
      initialTrending={trending || []}
      initialBanners={Array.isArray(banners) ? banners : []}
      initialGalleryStories={Array.isArray(galleryStories) ? galleryStories : []}
    />
  );
}
