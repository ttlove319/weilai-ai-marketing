import React from 'react';
import ContactClient from './ContactClient';
import ModernLayout from '../components/modern/ModernLayout';
import { getPublicSettings } from '../lib/settings';
import { getNavigation } from '../lib/navigation';
import { getHotTags } from '../actions/get-hot-tags';
import type { Metadata } from 'next';
import { prisma } from '../lib/prisma';

export const metadata: Metadata = {
  title: '联系我们 - 内容纠错与商务合作',
  description: '联系未来已来 AI 门户：内容纠错、版权与侵权投诉、商务合作、AI 工具使用反馈均可通过本页提交。我们会在收到后尽快回复，也欢迎提供 AI 行业线索与选题建议。',
  keywords: '联系我们, 内容纠错, 版权投诉, 商务合作, 反馈建议, 未来已来, AI门户',
  alternates: { canonical: 'https://www.weilai.wang/contact' },
  openGraph: {
    title: '联系我们 - 内容纠错与商务合作 | 未来已来',
    description: '联系未来已来 AI 门户，反馈内容建议、版权问题或合作需求。',
    type: 'website',
    url: 'https://www.weilai.wang/contact',
    siteName: '未来已来',
    locale: 'zh_CN',
    images: [{ url: 'https://www.weilai.wang/uploads/upload-1769093322120-723992915.png', alt: '联系我们 - 未来已来 AI 门户' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '联系我们 - 内容纠错与商务合作 | 未来已来',
    description: '联系未来已来 AI 门户，反馈内容建议、版权问题或合作需求。',
    images: ['https://www.weilai.wang/uploads/upload-1769093322120-723992915.png'],
  },
};

export default async function ContactPage() {
  const [settings, navigation, tags, page] = await Promise.all([
    getPublicSettings().catch(() => ({ siteName: '未来已来' } as any)),
    getNavigation().catch(() => []),
    getHotTags(8).catch(() => []),
    prisma.singlepage.findUnique({ where: { slug: 'contact-me' }, select: { title: true, content: true, features: true } }).catch(() => null)
  ]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ContactPage',
        '@id': 'https://www.weilai.wang/contact#webpage',
        url: 'https://www.weilai.wang/contact',
        name: '联系我们 - 未来已来 AI 门户',
        description: '反馈内容建议、版权问题或合作需求。',
        inLanguage: 'zh-CN',
        isPartOf: { '@id': 'https://www.weilai.wang/#website' },
        breadcrumb: { '@id': 'https://www.weilai.wang/contact#breadcrumb' },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': 'https://www.weilai.wang/contact#breadcrumb',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
          { '@type': 'ListItem', position: 2, name: '联系我们', item: 'https://www.weilai.wang/contact' },
        ],
      },
    ],
  };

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
      <ContactClient initialPage={page || { title: '联系我们', content: '<p>欢迎提交商务合作、内容建议、版权问题或工具使用反馈。</p>', features: [] }} />
    </ModernLayout>
  );
}
