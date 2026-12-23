'use server';

import { prisma } from '@/app/lib/prisma';
import { unstable_noStore as noStore } from 'next/cache';

export type ActivityItem = {
  id: number | string;
  title: string;
  date: string;
  type: 'update' | 'hot' | 'thought';
  source: '动态' | '热点' | '畅想';
  href: string;
  isSticky?: boolean;
};

const beijingDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function activityTime(value: Date | string | null | undefined) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const dateOnly = value.match(/^(\d{4}-\d{2}-\d{2})$/)?.[1];
  return new Date(dateOnly ? `${dateOnly}T00:00:00+08:00` : value).getTime();
}

function beijingDate(value: Date | string | null | undefined) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return beijingDateFormatter.format(new Date(value));
}

export async function getRecentActivities(limit = 5): Promise<ActivityItem[]> {
  noStore();
  try {
    const candidateLimit = Math.max(limit * 3, 15);
    const [updates, hotByPublished, hotByCreated, thoughts, userPosts] = await Promise.all([
      prisma.update.findMany({ orderBy: { date: 'desc' }, take: candidateLimit }),
      prisma.hotarticle.findMany({
        where: { deletedAt: null, publishedAt: { not: null } },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: candidateLimit,
      }),
      prisma.hotarticle.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: candidateLimit,
      }),
      prisma.thought.findMany({ orderBy: { date: 'desc' }, take: candidateLimit }),
      prisma.userpost.findMany({
        where: { status: 'published' },
        orderBy: { createdAt: 'desc' },
        take: candidateLimit,
      }),
    ]);

    const hotArticles = Array.from(
      new Map([...hotByPublished, ...hotByCreated].map((article) => [article.id, article])).values(),
    );

    const candidates: Array<ActivityItem & { sortTime: number }> = [
      ...updates.map((update) => ({
        id: `update-${update.id}`,
        title: update.title || update.content.substring(0, 30),
        date: beijingDate(update.date),
        sortTime: activityTime(update.date),
        type: 'update' as const,
        source: '动态' as const,
        href: '/admin/updates',
        isSticky: update.isSticky || false,
      })),
      ...userPosts.map((post) => ({
        id: `post-${post.id}`,
        title: post.title,
        date: beijingDate(post.createdAt),
        sortTime: activityTime(post.createdAt),
        type: 'update' as const,
        source: '动态' as const,
        href: '/admin/posts',
        isSticky: false,
      })),
      ...hotArticles.map((article) => {
        const freshness = article.publishedAt || article.createdAt;
        return {
          id: `hot-${article.id}`,
          title: article.title,
          date: beijingDate(freshness),
          sortTime: activityTime(freshness),
          type: 'hot' as const,
          source: '热点' as const,
          href: `/admin/hot-articles/${article.id}`,
          isSticky: article.isSticky,
        };
      }),
      ...thoughts.map((thought) => ({
        id: `thought-${thought.id}`,
        title: thought.title,
        date: beijingDate(thought.date),
        sortTime: activityTime(thought.date),
        type: 'thought' as const,
        source: '畅想' as const,
        href: '/admin/thoughts',
        isSticky: thought.isSticky || false,
      })),
    ];

    return candidates
      .sort((left, right) => right.sortTime - left.sortTime)
      .slice(0, limit)
      .map(({ sortTime: _sortTime, ...activity }) => activity);
  } catch (error) {
    console.error('Error fetching recent activities:', error);
    return [];
  }
}
