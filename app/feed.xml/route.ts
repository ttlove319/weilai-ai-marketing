import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

const escapeXml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

const stripHtml = (value: string) => value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export async function GET() {
  const articles = await prisma.hotarticle.findMany({
    where: { status: 'published', deletedAt: null },
    select: { id: true, title: true, summary: true, content: true, publishedAt: true, createdAt: true, updatedAt: true },
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    take: 50,
  });

  const items = articles.map((article) => {
    const url = `https://www.weilai.wang/hot/${article.id}`;
    const description = stripHtml(article.summary || article.content || '').slice(0, 500);
    return `<item>
      <title>${escapeXml(article.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${(article.publishedAt || article.createdAt).toUTCString()}</pubDate>
      <description>${escapeXml(description)}</description>
    </item>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>未来已来 AI 门户</title>
    <link>https://www.weilai.wang/</link>
    <description>人工智能资讯、技术洞察与应用实践</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    ${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600',
    },
  });
}
