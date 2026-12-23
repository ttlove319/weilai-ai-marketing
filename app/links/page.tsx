import type { Metadata } from 'next';
import Link from 'next/link';
import ContentLayout from '@/app/components/ContentLayout';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '友情链接｜欢迎 Vibe Coding / AI / 科技独立站互换友链',
  description:
    '未来已来欢迎 Vibe Coding、AI、科技独立站互换友情链接。内容相关、长期稳定运营即可通过站内联系页 /contact 申请，确认后互相添加。',
  alternates: { canonical: 'https://www.weilai.wang/links' },
  openGraph: {
    title: '友情链接｜欢迎 Vibe Coding / AI / 科技独立站互换友链 | 未来已来',
    description: '欢迎 Vibe Coding / AI / 科技独立站与未来已来互换友情链接，请通过 /contact 申请。',
    type: 'website',
    url: 'https://www.weilai.wang/links',
    siteName: '未来已来',
    locale: 'zh_CN',
  },
};

type FriendCard = {
  id: number;
  name: string;
  description: string | null;
  url: string;
  avatar: string | null;
};

async function getFriendLinks(): Promise<FriendCard[]> {
  try {
    return await prisma.friendlink.findMany({
      where: { isVisible: true },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        description: true,
        url: true,
        avatar: true,
      },
    });
  } catch (error) {
    console.error('Failed to load friend links:', error);
    return [];
  }
}

export default async function LinksPage() {
  const friends = await getFriendLinks();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: '友情链接｜欢迎 Vibe Coding / AI / 科技独立站互换友链',
    url: 'https://www.weilai.wang/links',
    description:
      '未来已来欢迎 Vibe Coding、AI、科技独立站互换友情链接；请通过站内联系页申请。',
    inLanguage: 'zh-CN',
    isPartOf: { '@id': 'https://www.weilai.wang/#website' },
  };

  return (
    <div className="min-h-screen bg-[#02103d] px-5 py-20 text-slate-200 md:px-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\u003c') }}
      />

      <ContentLayout className="!pb-0 !duration-300">
        <article className="mx-auto max-w-5xl rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl md:p-10">
          <header className="mb-10 border-b border-white/10 pb-8">
            <p className="public-cyan-readable mb-3 text-sm text-cyan-300">未来已来 AI 门户</p>
            <h1 className="text-3xl font-bold text-white md:text-4xl">友情链接</h1>
            <p className="mt-4 leading-7 text-slate-300">
              欢迎 Vibe Coding / AI / 科技独立站互换友情链接，一起为读者连接更多有价值的内容。
            </p>
          </header>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-white">合作伙伴</h2>
            {friends.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-5 text-slate-400">
                友链正在陆续添加中，欢迎通过联系页申请互换。
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {friends.map((friend) => (
                  <li key={friend.id}>
                    <a
                      href={friend.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-cyan-300/40 hover:bg-cyan-300/[0.05]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={friend.avatar || '/favicon.ico'}
                        alt={friend.name}
                        width={48}
                        height={48}
                        className="h-12 w-12 rounded-lg border border-white/10 bg-white/90 object-contain p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-lg font-semibold text-white">{friend.name}</div>
                        {friend.description ? (
                          <p className="mt-1 text-sm leading-6 text-slate-300">{friend.description}</p>
                        ) : null}
                        <p className="public-cyan-readable mt-2 truncate text-xs text-cyan-300/80">{friend.url}</p>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-10 space-y-4 leading-8">
            <h2 className="text-xl font-semibold text-white">交换说明</h2>
            <ul className="list-disc space-y-2 pl-5 text-slate-300 marker:text-cyan-300">
              <li>网站内容合法、原创或有明确来源，并保持稳定更新与正常访问。</li>
              <li>优先交换 Vibe Coding、AI、科技独立站，以及科技、互联网与知识分享类网站。</li>
              <li>双方确认并完成互链后，再公开展示站点名称与链接。</li>
            </ul>
          </section>

          <section className="mt-10 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.06] p-5">
            <h2 className="text-lg font-semibold text-white">申请互链</h2>
            <p className="mt-2 leading-7 text-slate-300">
              请通过站内联系页面发送网站名称、网址、简介和联系方式，我们会尽快回复。
            </p>
            <Link
              href="/contact"
              className="public-cyan-readable mt-4 inline-flex rounded-lg border border-cyan-300/40 px-4 py-2 text-sm font-medium text-cyan-300 transition-colors hover:border-cyan-200 hover:text-cyan-200"
            >
              前往联系页申请
            </Link>
          </section>
        </article>
      </ContentLayout>
    </div>
  );
}
