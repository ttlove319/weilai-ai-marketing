import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // 1. Fetch tags from recent hot articles
    const hotArticles = await prisma.hotarticle.findMany({
      select: { tags: true },
      where: { tags: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: 200 // Analyze recent 200 articles
    });

    // 2. Count tag frequencies
    const tagCounts: Record<string, number> = {};
    
    hotArticles.forEach(article => {
      try {
        if (article.tags) {
          const parsed = JSON.parse(article.tags);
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

    // 3. Convert to array and sort by count
    const sortedTags = Object.entries(tagCounts)
      .sort(([, countA], [, countB]) => countB - countA)
      .map(([tag]) => tag);

    // 4. Add default tags if we don't have enough
    const defaultTags = ["OpenAI", "ChatGPT", "DeepSeek", "Claude", "Gemini", "Nvidia", "LLM", "Agent", "机器人", "自动驾驶", "AI绘画", "Sora", "Apple", "Google", "Microsoft"];
    
    // Merge sorted tags with default tags (keeping order of sorted, then appending missing defaults)
    const uniqueTags = new Set(sortedTags);
    defaultTags.forEach(t => {
      if (!uniqueTags.has(t)) {
        uniqueTags.add(t);
        sortedTags.push(t);
      }
    });

    // 5. Return top 30 tags
    return NextResponse.json(sortedTags.slice(0, 30));
  } catch (error) {
    console.error('Failed to fetch hot tags:', error);
    return NextResponse.json({ error: 'Failed to fetch tags' }, { status: 500 });
  }
}
