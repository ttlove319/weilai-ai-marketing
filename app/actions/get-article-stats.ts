'use server';

import { prisma } from '@/app/lib/prisma';
import { unstable_cache as cache } from 'next/cache';
import { shouldBypassCache, CacheTag } from '@/app/lib/cache';

async function computeArticleStats() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayStr = today.toISOString().split('T')[0];

    const [
      updatesCount, 
      hotArticlesCount, 
      thoughtsCount,
      todayUpdates,
      todayHotArticles,
      todayThoughts
    ] = await Promise.all([
      prisma.update.count(),
      prisma.hotarticle.count(),
      prisma.thought.count(),
      // Today's counts
      prisma.update.count({
        where: {
          date: {
            gte: todayStr
          }
        }
      }),
      prisma.hotarticle.count({
        where: {
          createdAt: {
            gte: today
          }
        }
      }),
      prisma.thought.count({
        where: {
          date: {
            gte: todayStr
          }
        }
      })
    ]);

    const totalArticles = updatesCount + hotArticlesCount + thoughtsCount;
    const todayArticles = todayUpdates + todayHotArticles + todayThoughts;

    return {
      updatesCount,
      hotArticlesCount,
      thoughtsCount,
      totalArticles,
      todayArticles,
    };
  } catch (error) {
    console.error('Error fetching article stats:', error);
    return {
      updatesCount: 0,
      hotArticlesCount: 0,
      thoughtsCount: 0,
      totalArticles: 0,
      todayArticles: 0,
    };
  }
}

const cachedGetArticleStats = cache(computeArticleStats, ['get-article-stats'], {
  revalidate: 300,
  tags: [CacheTag.ArticleStats],
});

export async function getArticleStats() {
  if (await shouldBypassCache()) {
    return computeArticleStats();
  }
  return cachedGetArticleStats();
}
