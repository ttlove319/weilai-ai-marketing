import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import BackgroundLayer from "./components/BackgroundLayer";
import VisitorTracker from "./components/VisitorTracker";
import WeChatShareBootstrap from "./components/WeChatShareBootstrap";
import ErrorNoiseFilter from "./components/ErrorNoiseFilter";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ClientLayoutWrapper from "./components/ClientLayoutWrapper";
import { getContent } from "./lib/content";
import { getPublicSettings } from "./lib/settings";
import { getNavigation } from "./lib/navigation";
import { getHotTags } from "./actions/get-hot-tags";
import { GlobalSidebarProvider } from "./context/GlobalSidebarContext";
import { AudioPlayerProvider } from "./context/AudioPlayerContext";
import GlobalSidebarWrapper from "./components/GlobalSidebarWrapper";

const geistSans = localFont({
  src: [
    { path: "./fonts/Geist-latin.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/Geist-latin-ext.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = localFont({
  src: [
    { path: "./fonts/GeistMono-latin.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/GeistMono-latin-ext.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-geist-mono",
  display: "swap",
});

const zcoolWenYi = localFont({
  // Logo-only subset (未来已 + ASCII), ~9KB woff2; full 3.9MB TTF kept in repo as source
  src: "./fonts/ZCOOL_WenYi-logo.woff2",
  variable: "--font-zcool-wenyi",
  display: "swap",
});

const baiduAnalyticsScript = `
var _hmt = _hmt || [];
(function() {
  var hm = document.createElement("script");
  hm.src = "https://hm.baidu.com/hm.js?59abdc39e87bf37547080e3efb51a0d2";
  var s = document.getElementsByTagName("script")[0];
  s.parentNode.insertBefore(hm, s);
})();`;

const themeBootScript = `
(function () {
  try {
    var saved = localStorage.getItem('weilai-theme');
    var theme = saved === 'light' ? 'light' : 'dark';
    var root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
  } catch (_) {
    document.documentElement.classList.add('dark');
  }
})();`;

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#02103d' },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  
  return {
    metadataBase: new URL(settings.siteUrl || 'https://www.weilai.wang'),
    title: {
      default: settings.siteName || '未来已来',
      template: `%s | ${settings.siteName || '未来已来'}`,
    },
    description: settings.siteDescription || '未来已来 AI 门户汇聚全球最新人工智能资讯、技术突破与行业动态。探索 AI Agent、大语言模型 (LLM)、自动驾驶、AI 绘画等前沿科技，体验智能语音交互与沉浸式科技美学。',
    keywords: (settings.siteKeywords || '人工智能, AI, 科技资讯, 大语言模型, LLM, ChatGPT, DeepSeek, Claude, Sora, AI 绘画, 自动驾驶, 机器人, 科技新闻, 未来科技').split(',').map(k => k.trim()),
    authors: [{ name: '豆宝平', url: '/about/author' }],
    creator: '豆宝平',
    publisher: settings.siteName || '未来已来',
    alternates: {
      types: {
        'text/plain': '/llms.txt',
        'application/rss+xml': '/feed.xml',
      },
    },
    // 站点所有权验证码（百度 / 字节 / Google）属于 www.weilai.wang 自身，开源版本已移除。
    // 部署到自己的域名时，请在此处填入自己站点的验证码，例如：
    // verification: { google: 'YOUR_GOOGLE_SITE_VERIFICATION' },
    openGraph: {
      title: settings.siteName || '未来已来',
      description: settings.siteDescription || '未来已来 AI 门户汇聚全球最新人工智能资讯、技术突破与行业动态。探索 AI Agent、大语言模型 (LLM)、自动驾驶、AI 绘画等前沿科技，体验智能语音交互与沉浸式科技美学。',
      images: settings.ogImage ? [settings.ogImage] : [],
      type: 'website',
      url: '/',
      siteName: settings.siteName || '未来已来',
      locale: 'zh_CN',
    },
    twitter: {
      card: 'summary_large_image',
      title: settings.siteName || '未来已来',
      description: settings.siteDescription || '未来已来 AI 门户汇聚全球最新人工智能资讯、技术突破与行业动态。探索 AI Agent、大语言模型 (LLM)、自动驾驶、AI 绘画等前沿科技，体验智能语音交互与沉浸式科技美学。',
      images: settings.ogImage ? [settings.ogImage] : [],
    },
  };
}

import { isInstalled } from "./lib/is-installed";
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Toaster } from 'react-hot-toast';

import MainWrapper from './components/MainWrapper';

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Check installation status
  const installed = isInstalled();
  const headersList = await headers();
  const cookieStore = await cookies();
  const collapsedCookie = cookieStore.get('sidebar_collapsed')?.value;
  const initialSidebarCollapsed = collapsedCookie === undefined ? null : collapsedCookie === 'true';
  const pathname = headersList.get('x-pathname') || '';
  const isInstallPage = pathname === '/install' || pathname.startsWith('/api/install') || pathname.startsWith('/_next');
  const isHomePage = pathname === '/';
  const isEnglishPage = pathname === '/en' || pathname.startsWith('/en/');
  
  // If installed and user tries to access install page, redirect to home
  if (installed && pathname === '/install') {
    redirect('/');
  }

  // If not installed
  if (!installed) {
    if (!isInstallPage) {
      redirect('/');
    }

    return (
      <html lang="zh-CN" suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      <link rel="alternate" type="application/rss+xml" title="未来已来 RSS" href="https://www.weilai.wang/feed.xml" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "未来已来",
            "url": "https://www.weilai.wang",
            "description": "未来已来 AI 门户汇聚全球最新人工智能资讯、技术突破与行业动态",
            "inLanguage": "zh-CN",
            "potentialAction": {
              "@type": "SearchAction",
              "target": "https://www.weilai.wang/hot?search={search_term_string}",
              "query-input": "required name=search_term_string"
            }
          })
        }}
      />
      <script dangerouslySetInnerHTML={{ __html: baiduAnalyticsScript }} />
    </head>
        <body className={`${geistSans.variable} ${geistMono.variable} ${zcoolWenYi.variable} antialiased bg-gray-950 text-white`}>
          <div className="min-h-screen">
            <main>{children}</main>
            <Toaster position="top-center" />
          </div>
        </body>
      </html>
    );
  }

  const content = await getContent().catch(() => null);
  const navigation = await getNavigation().catch(() => []);
  const settings = await getPublicSettings().catch(() => ({ siteName: '未来已来' } as any));
  const tags = await getHotTags(8).catch(() => []);

  return (
    <html lang={isEnglishPage ? 'en' : 'zh-CN'} suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      <link rel="alternate" type="application/rss+xml" title="未来已来 RSS" href="https://www.weilai.wang/feed.xml" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": "https://www.weilai.wang/#organization",
                "name": settings?.siteName || "未来已来",
                "alternateName": ["未来已来", "未来已来 AI 门户", "WEILAI.WANG"],
                "url": "https://www.weilai.wang/",
                "logo": {
                  "@type": "ImageObject",
                  "url": (settings?.ogImage && String(settings.ogImage).startsWith('http'))
                    ? settings.ogImage
                    : `https://www.weilai.wang${settings?.ogImage || '/uploads/upload-1769093322120-723992915.png'}`,
                  "width": 512,
                  "height": 512
                },
                "description": "AI 资讯 + AI 应用落地服务（智能官网、GEO、企业知识库、应用开发）",
                "founder": { "@id": "https://www.weilai.wang/about/author#person" },
                "contactPoint": {
                  "@type": "ContactPoint",
                  "contactType": "customer service",
                  "email": "10220039@qq.com",
                  "availableLanguage": ["zh-CN"]
                },
                "hasOfferCatalog": {
                  "@type": "OfferCatalog",
                  "name": "AI 应用落地服务",
                  "itemListElement": [1, 2, 7, 10, 22, 24].map((id) => ({
                    "@type": "Offer",
                    "itemOffered": { "@type": "Service", "url": `https://www.weilai.wang/gallery/${id}` }
                  }))
                }
              },
              {
                "@type": "Person",
                "@id": "https://www.weilai.wang/about/author#person",
                "name": "豆宝平",
                "alternateName": "窦先生",
                "url": "https://www.weilai.wang/about/author"
              },
              {
                "@type": "WebSite",
                "@id": "https://www.weilai.wang/#website",
                "name": settings?.siteName || "未来已来",
                "alternateName": "未来已来",
                "url": "https://www.weilai.wang/",
                "description": settings?.siteDescription || "未来已来 AI 门户汇聚全球最新人工智能资讯、技术突破与行业动态",
                "inLanguage": "zh-CN",
                "publisher": { "@id": "https://www.weilai.wang/#organization" },
                "potentialAction": {
                  "@type": "SearchAction",
                  "target": "https://www.weilai.wang/hot?search={search_term_string}",
                  "query-input": "required name=search_term_string"
                }
              }
            ]
          })
        }}
      />
      <script dangerouslySetInnerHTML={{ __html: baiduAnalyticsScript }} />
    </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${zcoolWenYi.variable} site-public-body antialiased flex flex-col min-h-screen bg-[#02103d]`}
      >
        <GlobalSidebarProvider initialCollapsed={initialSidebarCollapsed}>
          <AudioPlayerProvider>
            <ErrorNoiseFilter />
            <BackgroundLayer config={settings.backgroundConfig} />
            <VisitorTracker />
            <WeChatShareBootstrap />
            <GlobalSidebarWrapper 
              navigation={navigation} 
              settings={settings} 
              tags={tags}
            />
            <MainWrapper>{children}</MainWrapper>
            <ClientLayoutWrapper initialHandFlowEnabled={settings?.handFlowEnabled ?? true} />
            <Footer siteName={settings?.siteName || '未来已来'} footerText={settings?.footerText} icp={settings?.icp} navigation={navigation} />
            <Toaster position="top-center" />
          </AudioPlayerProvider>
        </GlobalSidebarProvider>
      </body>
    </html>
  );
}
