import { Metadata } from 'next';
import AboutClient from './AboutClient';

export const metadata: Metadata = {
  title: '关于我们 - 平台使命与愿景',
  description: '了解未来已来 AI 门户的使命与愿景：持续追踪人工智能演进，提供可理解、可行动的内容，并以智能官网与落地服务连接真实业务需求。',
  keywords: '关于我们, 未来已来, AI门户, 人工智能, 科技平台, 团队介绍, AI资讯平台',
  alternates: {
    canonical: 'https://www.weilai.wang/about',
  },
  openGraph: {
    title: '关于我们 - 平台使命与愿景 | 未来已来',
    description: '了解未来已来 AI 门户的使命与愿景，探索人工智能前沿。',
    type: 'website',
    url: 'https://www.weilai.wang/about',
    siteName: '未来已来',
    locale: 'zh_CN',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: '关于未来已来 AI 门户' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '关于我们 - 平台使命与愿景 | 未来已来',
    description: '了解未来已来 AI 门户的使命与愿景，探索人工智能前沿。',
    images: ['https://www.weilai.wang/uploads/upload-1769093322120-723992915.png'],
  },
};

import React from 'react';
import ModernLayout from '../components/modern/ModernLayout';
import { getPublicSettings } from '../lib/settings';
import { getNavigation } from '../lib/navigation';
import { getHotTags } from '../actions/get-hot-tags';
import { prisma } from '../lib/prisma';

export default async function AboutPage() {
  const [settings, navigation, tags, page, authorPage] = await Promise.all([
    getPublicSettings(),
    getNavigation(),
    getHotTags(8),
    prisma.singlepage.findUnique({ where: { slug: 'about-platform' }, select: { title: true, content: true, features: true } }).catch(() => null),
    prisma.singlepage.findUnique({ where: { slug: 'about-author' }, select: { title: true, content: true, features: true } }).catch(() => null)
  ]);

  let authorData: any = null;
  let authorFeatures: any[] = [];
  try {
    authorData = authorPage?.content?.trim().startsWith('{') ? JSON.parse(authorPage.content) : null;
    const parsedFeatures = authorPage?.features
      ? typeof authorPage.features === 'string' ? JSON.parse(authorPage.features) : authorPage.features
      : [];
    authorFeatures = Array.isArray(parsedFeatures) ? parsedFeatures : [];
  } catch {
    authorData = null;
    authorFeatures = [];
  }
  const author = {
    name: authorData?.hero?.name || authorPage?.title?.replace(/^关于作者[:：]?\s*/, '') || '豆宝平AI',
    description: authorData?.hero?.description || 'AI 全栈开发者与 AIGC 创作者，专注人工智能应用开发与数字体验创新。',
    avatar: authorFeatures.find((feature) => feature?.title === '头像')?.description || '/images/author-profile-2026.png',
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': 'https://www.weilai.wang/about#webpage',
        url: 'https://www.weilai.wang/about',
        name: '关于未来已来 AI 门户',
        description: '了解未来已来 AI 门户的使命与愿景，探索人工智能前沿。',
        inLanguage: 'zh-CN',
        isPartOf: { '@id': 'https://www.weilai.wang/#website' },
        about: { '@id': 'https://www.weilai.wang/#organization' },
        breadcrumb: { '@id': 'https://www.weilai.wang/about#breadcrumb' },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': 'https://www.weilai.wang/about#breadcrumb',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
          { '@type': 'ListItem', position: 2, name: '关于我们', item: 'https://www.weilai.wang/about' },
        ],
      },
    ],
  };
  const missionContent = `
    <section>
      <h2>平台介绍与使命</h2>
      <p>未来已来是中文 AI 资讯与应用落地服务平台，持续追踪人工智能技术、产品与产业变化，并将复杂趋势转化为清晰、可靠、可行动的内容。</p>
      <p>我们的使命是连接前沿 AI 信息与真实业务需求，帮助个人与企业更高效地理解和应用人工智能；同时提供智能官网、GEO 生成式引擎优化、企业 AI 知识库与应用开发服务。</p>
      <h2>我们的愿景</h2>
      <p>成为值得信赖的中文 AI 信息与实践入口，坚持标注来源、区分原创与自动化汇编，并以公开的作者介绍和编辑政策说明内容责任边界。</p>
      <h2>近期能力升级</h2>
      <p>围绕获客与运营闭环，我们补齐了多端触达与客服协同，并增强案例续读转化、文末咨询引导，以及面向搜索 / GEO 的结构化与 sitemap 友好能力。具体产品能力见下方「平台能力一览」。</p>
      <h2>未来 AI 智能网站管理系统</h2>
    </section>`;
  const initialPage = page
    ? { ...page, title: '关于未来已来', content: `${missionContent}${page.content || ''}` }
    : { title: '关于未来已来', content: missionContent, features: [] };

  return (
    <ModernLayout 
      navigation={navigation} 
      settings={settings} 
      tags={tags}
      className="bg-[#02103d] text-white"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <AboutClient initialPage={initialPage} author={author} />
    </ModernLayout>
  );
}
