
'use server';

import { prisma } from '@/app/lib/prisma';
import { unstable_cache } from 'next/cache';

const getCachedTags = unstable_cache(
  async (limit: number) => {
    try {
      // 1. Fetch tags from recent hot articles, updates, and thoughts
      const [hotArticles, updates, thoughts] = await Promise.all([
        prisma.hotarticle.findMany({
          select: { tags: true },
          // 排除已下线文章，避免已删除内容的标签继续出现在侧边栏
          where: { tags: { not: null }, status: 'published', deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 200
        }),
        prisma.update.findMany({
          select: { tags: true },
          where: { tags: { not: null } },
          orderBy: { date: 'desc' },
          take: 200
        }),
        prisma.thought.findMany({
          select: { tags: true },
          where: { tags: { not: null } },
          orderBy: { date: 'desc' },
          take: 200
        })
      ]);

      // 2. Count tag frequencies
      const tagCounts: Record<string, number> = {};
      
      const processTags = (items: { tags: string | null }[]) => {
        items.forEach(item => {
          try {
            if (item.tags) {
              const parsed = JSON.parse(item.tags);
              if (Array.isArray(parsed)) {
                parsed.forEach((t: string) => {
                  if (t && typeof t === 'string') {
                    const trimmed = t.trim();
                    if (trimmed) {
                      tagCounts[trimmed] = (tagCounts[trimmed] || 0) + 1;
                    }
                  }
                });
              }
            }
          } catch (e) {
            // Ignore parse errors
          }
        });
      };

      processTags(hotArticles);
      processTags(updates);
      processTags(thoughts);

      // 3. Convert to array and sort by count
      const sortedTags = Object.entries(tagCounts)
        .sort(([, countA], [, countB]) => countB - countA)
        .map(([tag]) => tag);

      // 4. 只返回真实内容中出现过的标签；避免侧边栏把无内容的默认标签链成 404。
      return sortedTags.slice(0, limit);
    } catch (error) {
      // console.error('Failed to fetch hot tags:', error);
      return ["OpenAI", "ChatGPT", "DeepSeek", "Claude", "Gemini"]; // Fallback
    }
  },
  ['hot-tags-action'],
  { revalidate: 300, tags: ['hot-tags'] }
);

export async function getHotTags(limit = 10): Promise<string[]> {
  return getCachedTags(limit);
}
