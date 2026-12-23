import type { Metadata } from 'next';
import AIImageEditorClient from './AIImageEditorClient';
import { getPublicSettings } from '../../lib/settings';
import { getNavigation } from '../../lib/navigation';
import { getHotTags } from '../../actions/get-hot-tags';
import ModernLayout from '../../components/modern/ModernLayout';

const SITE_URL = 'https://www.weilai.wang';
const PAGE_PATH = '/tools/ai-image-editor';
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings().catch(() => null);
  const siteName = settings?.siteName || '未来已来';
  const ogImage = settings?.ogImage || `${SITE_URL}/uploads/upload-1769093322120-723992915.png`;

  const title = 'AI智能修图 - 在线抠图与画质增强 | 未来已来';
  const description =
    '免费的 AI 在线修图工具：一键智能抠图去背景、画质增强、老照片修复、风格迁移，支持语音指令控制。在浏览器中即可完成证件照换底色、电商白底图、人像美化等常见需求，无需下载安装任何软件。';

  return {
    title: { absolute: title },
    description,
    keywords: [
      'AI修图', '在线PS', '智能抠图', '去背景', '画质增强', '照片修复', '风格迁移',
      'AI Photo Editor', 'Image Enhancer', '在线图片编辑', '免费抠图工具', '未来已来',
    ],
    alternates: { canonical: PAGE_PATH },
    openGraph: {
      title,
      description,
      type: 'website',
      url: PAGE_URL,
      siteName,
      locale: 'zh_CN',
      images: [{ url: ogImage, alt: 'AI 智能修图 - 在线图片编辑器' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: 'AI智能修图 - 在线抠图与画质增强',
      description:
        '免费的 AI 在线修图工具：一键智能抠图去背景、画质增强、老照片修复、风格迁移，浏览器内即可完成证件照换底色、电商白底图与人像美化。',
      inLanguage: 'zh-CN',
      isPartOf: { '@id': `${SITE_URL}/#website` },
      breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'AI 智能修图', item: PAGE_URL },
      ],
    },
  ],
};

export default async function AIImageEditorPage() {
  const [settings, navigation, sidebarTags] = await Promise.all([
    getPublicSettings(),
    getNavigation(),
    getHotTags(8)
  ]);

  return (
    <ModernLayout 
       navigation={navigation} 
       settings={settings} 
       tags={sidebarTags}
       className="bg-black"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <h1 className="sr-only">AI 智能修图 - 在线图片编辑器</h1>
      <AIImageEditorClient />
    </ModernLayout>
  );
}
