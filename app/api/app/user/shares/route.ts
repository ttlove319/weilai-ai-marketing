import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // 1. Get all share records from point records
  // Note: This only includes rewarded shares (up to 5 per day)
  // If we want ALL shares, we should ideally use systemlog, but userpointrecord is a good start for "Valuable Shares"
  // Let's use userpointrecord for now as it's cleaner linked data
  
  const shareRecords = await prisma.userpointrecord.findMany({
    where: { 
        userId: user.id,
        type: 'SHARE'
    },
    orderBy: { createdAt: 'desc' }
  });

  // 2. Extract Article IDs from description "分享文章被访问 (ID: xxx)"
  // We need to parse "ID: articleId"
  const articleIds = new Set<string>();
  const shareMap = new Map<string, Date>(); // ID -> Latest Share Date

  shareRecords.forEach(record => {
      const match = record.description?.match(/ID:\s*([^\)]+)/);
      if (match && match[1]) {
          const id = match[1].trim();
          articleIds.add(id);
          if (!shareMap.has(id)) {
              shareMap.set(id, record.createdAt);
          }
      }
  });

  if (articleIds.size === 0) {
      return NextResponse.json([]);
  }

  // 3. Fetch Article Details
  // Since IDs can be from hotarticles, updates, thoughts... 
  // But our tracking usually tracks the ID passed to it.
  // In `track-share`, we pass `articleId`.
  // Assuming mostly hotarticles for now, or we try to find in hotarticle table first.
  
  const articles = await prisma.hotarticle.findMany({
      where: {
          hash: { in: Array.from(articleIds) } // Assuming articleId maps to hash/slug or ID
          // Wait, in ArticleCard, article.id is used. 
          // For HotArticle, id is Int, but mapped to string in frontend?
          // Let's check ArticleCard article.id source.
          // In `Articles.tsx`: `id = item.id?.toString()` or `prefix-item.id`.
          // In `track-share`: `articleId` is passed from frontend `article.id`.
          // If frontend uses `hot-123`, then `articleId` is `hot-123`.
      }
  });
  
  // We need to handle mixed types (hot, update, thought).
  // This is complex if we don't have a unified content table.
  // Let's assume for now we search `hotarticle` by hash (if ID is hash) or ID.
  // If frontend IDs are `hot-123`, we need to parse.
  
  // Simplified strategy: Return "Shared Record" objects, and try to fill details if possible.
  // Or better, let's just return what we can find.
  
  const results = [];
  
  for (const rawId of Array.from(articleIds)) {
      let type = 'hotarticle';
      let dbId = rawId;

      // Try to parse prefix
      if (rawId.startsWith('hot-')) {
          type = 'hotarticle';
          dbId = rawId.replace('hot-', '');
      } else if (rawId.startsWith('update-')) {
          type = 'update';
          dbId = rawId.replace('update-', '');
      } else if (rawId.startsWith('thought-')) {
          type = 'thought';
          dbId = rawId.replace('thought-', '');
      }

      let detail = null;
      try {
          if (type === 'hotarticle') {
              // Try ID (Int) or Hash (String)
              const idInt = parseInt(dbId);
              if (!isNaN(idInt)) {
                  detail = await prisma.hotarticle.findUnique({ where: { id: idInt } });
              }
              if (!detail) {
                  detail = await prisma.hotarticle.findUnique({ where: { hash: dbId } });
              }
          } else if (type === 'update') {
               const idInt = parseInt(dbId);
               if (!isNaN(idInt)) {
                  detail = await prisma.update.findUnique({ where: { id: idInt } });
               }
          } else if (type === 'thought') {
               const idInt = parseInt(dbId);
               if (!isNaN(idInt)) {
                  detail = await prisma.thought.findUnique({ where: { id: idInt } });
               }
          }
      } catch (e) {}

      if (detail) {
          results.push({
              ...detail,
              // Normalize fields
              id: rawId,
              title: detail.title || (detail as any).content?.substring(0, 20) || 'Untitled',
              coverImage: (detail as any).coverImage || (detail as any).cover || null,
              publishedAt: (detail as any).publishedAt || (detail as any).date || (detail as any).createdAt,
              summary: (detail as any).summary || (detail as any).content?.substring(0, 100),
              sharedAt: shareMap.get(rawId)
          });
      }
  }

  // Sort by shared date
  results.sort((a, b) => {
      const timeA = a.sharedAt ? new Date(a.sharedAt).getTime() : 0;
      const timeB = b.sharedAt ? new Date(b.sharedAt).getTime() : 0;
      return timeB - timeA;
  });

  return NextResponse.json(results);
}
