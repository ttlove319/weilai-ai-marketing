import { cache } from 'react';
import { prisma } from '@/app/lib/prisma';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import AuthorProfile from './components/AuthorProfile';
import { getPublicSettings } from '@/app/lib/settings';
import { getNavigation } from '@/app/lib/navigation';
import { getHotTags } from '@/app/actions/get-hot-tags';
import ModernLayout from '@/app/components/modern/ModernLayout';

// SEO: use revalidate instead of force-dynamic
export const revalidate = 1800; // Revalidate every 30 minutes

const SITE_URL = 'https://www.weilai.wang';
const PAGE_PATH = '/about/author';
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;

/** 作者公开社交主页（用于 schema.org sameAs，只放可公开访问的真实主页） */
const AUTHOR_SAME_AS = [
  'https://www.xiaohongshu.com/user/profile/6477339b000000001c028ee3',
  'https://www.zhihu.com/people/agiot',
  'https://segmentfault.com/u/ttloveagi',
];

/** 关注领域（用于 schema.org knowsAbout，与页面技能区块一致） */
const AUTHOR_KNOWS_ABOUT = [
  '人工智能',
  'AIGC',
  'AI Agent',
  'RAG',
  'GEO',
  '企业 AI 知识库',
  'AI 编程',
  '大语言模型',
  'AI 视频生成',
  'AI 图像生成',
  'AI 音乐生成',
  '全栈开发',
  '网站建设',
  '微信小程序开发',
  '微信公众号运营',
  '软件系统定制开发',
  '短视频制作',
];

type AuthorFacts = {
  name: string;
  displayName: string;
  titles: string[];
  years?: string;
  projects?: string;
  clients?: string;
  avatar: string | null;
  email: string | null;
  description: string;
  seoTitle: string;
  keywords: string[];
};

/** 读取作者页数据 —— generateMetadata 与页面共用，react cache 保证只查一次库 */
const getAuthorPage = cache(async () => {
  const page = await prisma.singlepage.findUnique({
    where: { slug: 'about-author' },
  });

  if (!page) return null;

  // content 为新格式时是 JSON，旧格式是 HTML
  let authorData: any = null;
  if (page.content && page.content.trim().startsWith('{')) {
    try {
      authorData = JSON.parse(page.content);
    } catch (e) {
      console.error('Error parsing author data JSON:', e);
    }
  }

  let features: any[] = [];
  try {
    const parsed = page.features
      ? typeof page.features === 'string'
        ? JSON.parse(page.features)
        : page.features
      : [];
    features = Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Error parsing features:', e);
    features = [];
  }

  const avatarFeature = features.find((f) => f?.title === '头像');
  const avatar = avatarFeature?.description || null;

  return { page, authorData, features, avatar };
});

/** 从页面数据里提炼 SEO 事实（人名 / 头衔 / 年限 / 项目数 / 联系方式） */
function buildFacts(
  authorData: any,
  pageTitle: string,
  avatar: string | null
): AuthorFacts {
  const hero = authorData?.hero || {};
  const skills = authorData?.skills || {};
  const stats: { value?: string; label?: string }[] = Array.isArray(skills.stats)
    ? skills.stats
    : [];

  // hero.name 形如「豆宝平AI」——展示名保留，SEO 主名去掉 AI 后缀
  const displayName: string =
    hero.name || pageTitle?.replace(/^关于作者[:：]\s*/, '') || '豆宝平';
  const name = displayName.replace(/\s*AI$/i, '').trim() || displayName;

  const titles: string[] =
    Array.isArray(hero.titles) && hero.titles.length
      ? hero.titles
      : ['全栈开发者', '创意设计师', '技术爱好者'];

  const pickStat = (re: RegExp) =>
    stats.find((s) => re.test(String(s.label || '')))?.value || undefined;

  const years = pickStat(/年/);
  const projects = pickStat(/项目/);
  const clients = pickStat(/客户/);

  // 联系邮箱（hero.socials 里的 mailto:）
  const mailSocial = Array.isArray(hero.socials)
    ? hero.socials.find((s: any) => String(s?.url || '').startsWith('mailto:'))
    : null;
  const email = mailSocial
    ? String(mailSocial.url).replace(/^mailto:/i, '').trim()
    : null;

  // SEO 描述：事实密集、句子完整，便于搜索引擎与 AI 直接引用
  const parts = [
    `${name}（${displayName}），${titles.join('、')}。`,
    years && projects
      ? `拥有 ${years} 年 IT 从业经验，累计完成 ${projects} 个项目${
          clients ? `、服务 ${clients} 家客户` : ''
        }。`
      : '',
    '专注人工智能应用开发与 AIGC 内容创作，擅长 AI 编程、网站建设、微信小程序、短视频制作与软件系统定制开发。',
  ];

  const seoTitle = `${name}｜AI 全栈开发者 · AIGC 创作者`;

  const keywords = Array.from(
    new Set(
      [
        name,
        displayName,
        '窦先生',
        'AI 全栈开发者',
        '全栈开发者',
        'AI 开发者',
        'AIGC 创作者',
        'AI 编程',
        'AI 应用开发',
        '人工智能',
        '大语言模型',
        'AI 视频',
        'AI 绘画',
        '网站建设',
        '微信小程序开发',
        '短视频制作',
        '软件定制开发',
        '未来已来',
        'weilai.wang',
      ].filter(Boolean)
    )
  );

  return {
    name,
    displayName,
    titles,
    years,
    projects,
    clients,
    avatar,
    email,
    description: parts.join(''),
    seoTitle,
    keywords,
  };
}

function absoluteUrl(u: string | null | undefined): string | undefined {
  if (!u) return undefined;
  if (/^https?:\/\//i.test(u)) return u;
  return `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await getAuthorPage();

  if (!data) {
    return {
      title: '关于作者',
      description: '作者详细介绍及个人背景',
      alternates: { canonical: PAGE_PATH },
    };
  }

  const facts = buildFacts(data.authorData, data.page.title, data.avatar);
  const ogImage = absoluteUrl(facts.avatar);

  return {
    title: facts.seoTitle,
    description: facts.description,
    keywords: facts.keywords,
    authors: [{ name: facts.name, url: PAGE_PATH }],
    creator: facts.name,
    publisher: '未来已来',
    alternates: {
      canonical: PAGE_PATH,
    },
    openGraph: {
      type: 'profile',
      title: facts.seoTitle,
      description: facts.description,
      url: PAGE_URL,
      siteName: '未来已来',
      locale: 'zh_CN',
      ...(ogImage ? { images: [{ url: ogImage, alt: `${facts.name} - AI 全栈开发者` }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: facts.seoTitle,
      description: facts.description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    other: {
      'profile:username': facts.name,
    },
  };
}

export default async function AboutAuthorPage() {
  const data = await getAuthorPage();

  if (!data) {
    return notFound();
  }

  const [settings, navigation, sidebarTags] = await Promise.all([
    getPublicSettings(),
    getNavigation(),
    getHotTags(8),
  ]);

  const facts = buildFacts(data.authorData, data.page.title, data.avatar);
  const avatarUrl = absoluteUrl(facts.avatar);

  // 结构化数据：ProfilePage + Person + BreadcrumbList
  // 让百度/Google 与 AI 搜索能直接读到「豆宝平是谁、做什么、在哪、怎么联系」
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: `${facts.name} - AI 全栈开发者 · AIGC 创作者`,
        description: facts.description,
        inLanguage: 'zh-CN',
        isPartOf: {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/#website`,
          url: `${SITE_URL}/`,
          name: settings?.siteName || '未来已来',
        },
        mainEntity: { '@id': `${PAGE_URL}#person` },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
        ...(facts.avatar ? { primaryImageOfPage: { '@type': 'ImageObject', url: avatarUrl } } : {}),
      },
      {
        '@type': 'Person',
        '@id': `${PAGE_URL}#person`,
        name: '豆宝平',
        alternateName: Array.from(new Set([facts.displayName, '窦先生'])),
        url: PAGE_URL,
        mainEntityOfPage: PAGE_URL,
        jobTitle: 'AI 全栈开发者',
        address: {
          '@type': 'PostalAddress',
          addressLocality: '济南',
          addressRegion: '山东省',
          addressCountry: 'CN',
        },
        description: facts.description,
        ...(avatarUrl ? { image: avatarUrl } : {}),
        ...(facts.email ? { email: `mailto:${facts.email}` } : {}),
        knowsAbout: AUTHOR_KNOWS_ABOUT,
        knowsLanguage: ['zh-CN'],
        nationality: { '@type': 'Country', name: '中国' },
        hasOccupation: {
          '@type': 'Occupation',
          name: 'AI 全栈开发者',
          occupationalCategory: {
            '@type': 'CategoryCode',
            name: '软件与信息技术服务业',
          },
          skills: AUTHOR_KNOWS_ABOUT.join('、'),
        },
        worksFor: {
          '@type': 'Organization',
          name: settings?.siteName || '未来已来',
          url: `${SITE_URL}/`,
        },
        ...(AUTHOR_SAME_AS.length ? { sameAs: AUTHOR_SAME_AS } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: '首页',
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: '关于作者',
            item: PAGE_URL,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <ModernLayout
        navigation={navigation}
        settings={settings}
        tags={sidebarTags}
        className="bg-[#02103d] text-white"
      >
        <AuthorProfile initialData={data.authorData} avatar={data.avatar} />
      </ModernLayout>
    </>
  );
}
