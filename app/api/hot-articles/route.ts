import { NextResponse } from 'next/server'
import { prisma } from '@/app/lib/prisma'
import { requirePermission } from '@/app/lib/rbac'
import crypto from 'node:crypto'

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '20')
  const tag = searchParams.get('tag')
  const search = searchParams.get('search')
  const categoryId = searchParams.get('categoryId')
  const meta = searchParams.get('meta')
  const offset = (page - 1) * limit

  try {
    const where: any = {
        status: 'published',
        deletedAt: null,
        redirectTo: null,
    }
    
    if (tag) {
        where.tags = {
            contains: `"${tag}"`
        }
    }

    if (search) {
        // Search ONLY title to avoid duplicates/noise from summary/content
        where.title = { contains: search };
    }
    
    const items = await prisma.hotarticle.findMany({
      where,
      orderBy: [{ isSticky: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: limit,
      include: {
        crawltask: {
          select: {
            name: true
          }
        }
      }
    })

    const visitorCounts = await prisma.visitor.groupBy({
      by: ['path'],
      where: { path: { startsWith: '/hot/' } },
      _count: { _all: true }
    });
    const viewCountByPath = new Map(visitorCounts.map(item => [item.path, item._count._all]));
    const itemsWithViews = items.map(item => ({
      ...item,
      views: viewCountByPath.get(`/hot/${item.id}`) || 0
    }));

    // Fetch user posts (only for first page or if explicitly requested, simple merge strategy)
    // To properly paginate mixed sources, we would need a more complex query or Union.
    // Here we just fetch recent user posts and append them.
    const userPosts = await prisma.userpost.findMany({
        where: { 
            status: 'published',
            ...(tag ? { content: { contains: tag } } : {}),
            ...(categoryId ? { categoryId: categoryId } : {}),
            ...(search ? { title: { contains: search } } : {})
        },
        orderBy: [{ isTop: 'desc' }, { createdAt: 'desc' }],
        skip: offset, // Add pagination skip
        take: limit,
        include: { user: true }
    });

    const mappedUserPosts = userPosts.map(p => {
        try {
            return {
                id: 100000 + p.id, // Offset ID
                title: p.title,
                slug: null,
                source: 'User Post',
                sourceUrl: null,
                summary: p.content ? p.content.substring(0, 100) : '',
                content: p.content,
                coverImage: p.coverImage || null,
                author: p.user?.nickname || p.user?.username || 'Unknown',
                authorAvatar: p.user?.avatar,
                tags: null,
                publishedAt: p.createdAt,
                status: 'published',
                hash: `post-${p.id}`,
                category: 'hot', 
                createdAt: p.createdAt,
                updatedAt: p.updatedAt,
                taskId: null,
                isSticky: p.isTop,
                crawltask: null,
                views: viewCountByPath.get(`/hot/${100000 + p.id}`) || 0
            };
        } catch (err) {
            // console.error('[API] Error mapping user post:', p.id, err);
            return null;
        }
    }).filter(item => item !== null);

    // Simple merge and sort
    const combined = [...itemsWithViews, ...mappedUserPosts].sort((a: any, b: any) => {
        // Sort by sticky first
        if (a.isSticky !== b.isSticky) {
            return a.isSticky ? -1 : 1;
        }
        const dateA = a.publishedAt ? new Date(a.publishedAt) : new Date(a.createdAt);
        const dateB = b.publishedAt ? new Date(b.publishedAt) : new Date(b.createdAt);
        const timeA = isNaN(dateA.getTime()) ? 0 : dateA.getTime();
        const timeB = isNaN(dateB.getTime()) ? 0 : dateB.getTime();
        
        return timeB - timeA;
    });

    if (meta === '1' || meta === 'true') {
      const [totalHot, totalPosts] = await Promise.all([
        prisma.hotarticle.count({ where }),
        prisma.userpost.count({
          where: { 
            status: 'published',
            ...(tag ? { content: { contains: tag } } : {}),
            ...(categoryId ? { categoryId: categoryId } : {}),
            ...(search ? { title: { contains: search } } : {})
          }
        })
      ]);
      return NextResponse.json({
        items: combined.slice(0, limit),
        total: totalHot + totalPosts,
        page,
        limit
      });
    }
    return NextResponse.json(combined.slice(0, limit));
  } catch (error) {
    // console.error('Failed to fetch hot articles:', error)
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    try {
      await requirePermission('hot:write');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const body = await req.json();
    const { title, summary, content, sourceUrl, source, status, publishedAt, coverImage } = body;

    if (!title) {
        return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const publishedDate = publishedAt ? new Date(publishedAt) : new Date();

    // Generate hash
    const hashInput = sourceUrl || (title + (content || '') + Date.now().toString());
    const hash = crypto.createHash('md5').update(hashInput).digest('hex');
    
    let finalHash = hash;
    if (sourceUrl) {
         const urlHash = crypto.createHash('md5').update(sourceUrl).digest('hex');
         const existing = await prisma.hotarticle.findUnique({
            where: { hash: urlHash }
         });
         if (existing) {
             finalHash = urlHash;
         } else {
             finalHash = urlHash;
         }
    }

    try {
        const newArticle = await prisma.hotarticle.create({
            data: {
                title,
                summary,
                content,
                sourceUrl,
                source: source || 'AI采集',
                publishedAt: publishedDate,
                updatedAt: new Date(),
                hash: finalHash,
                status: status || 'published',
                coverImage
            }
        });
        return NextResponse.json(newArticle);
    } catch (e: any) {
        if (e.code === 'P2002') {
             const retryHash = crypto.createHash('md5').update(hashInput + Date.now().toString()).digest('hex');
             const retryArticle = await prisma.hotarticle.create({
                data: {
                    title,
                    summary,
                    content,
                    sourceUrl,
                    source: source || 'AI采集',
                    publishedAt: publishedDate,
                    updatedAt: new Date(),
                    hash: retryHash,
                    status: status || 'published',
                    coverImage
                }
            });
            return NextResponse.json(retryArticle);
        }
        throw e;
    }

  } catch (error) {
    // console.error('Failed to create hot article:', error);
    return NextResponse.json({ error: 'Failed to create' }, { status: 500 });
  }
}
