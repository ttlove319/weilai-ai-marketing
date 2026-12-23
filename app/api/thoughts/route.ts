import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';
import { processHtmlContent } from '../../lib/image-downloader';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '10');
  const tag = searchParams.get('tag');
  const search = searchParams.get('search');
  const meta = searchParams.get('meta');
  const columnOnly = searchParams.get('column') === '1';
  const skip = (page - 1) * limit;

  try {
    const where: any = { redirectTo: null };
    if (tag) {
        where.tags = {
            contains: `"${tag}"`
        };
    }
    if (search) {
        where.title = { contains: search };
    }

    const thoughts = await prisma.thought.findMany({
        where,
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      });
    const userPosts = columnOnly ? [] : await prisma.userpost.findMany({
        where: {
            status: 'published',
            categoryId: 'thoughts',
            ...(tag ? { tags: { contains: tag } } : {}),
            ...(search ? { title: { contains: search } } : {})
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      });

    const mappedUserPosts = userPosts.map(p => ({
        id: 200000 + p.id,
        title: p.title,
        slug: `post-${p.id}`,
        summary: p.content.substring(0, 100),
        content: p.content,
        coverImage: p.coverImage,
        date: p.createdAt.toISOString().split('T')[0],
        isSticky: p.isTop,
        tags: null
    }));

    const combined = [...thoughts, ...mappedUserPosts].sort((a: any, b: any) => {
        const aSticky = !!a.isSticky;
        const bSticky = !!b.isSticky;
        if (aSticky !== bSticky) return aSticky ? -1 : 1;
        const byDate = new Date(b.date).getTime() - new Date(a.date).getTime();
        if (byDate !== 0) return byDate;
        return (b.id ?? 0) - (a.id ?? 0);
    });

    if (meta === '1' || meta === 'true') {
      const [totalThoughts, totalUserPosts] = await Promise.all([
        prisma.thought.count({ where }),
        prisma.userpost.count({
          where: {
            status: 'published',
            categoryId: 'thoughts',
            ...(tag ? { tags: { contains: tag } } : {}),
            ...(search ? { title: { contains: search } } : {})
          }
        })
      ]);
      return NextResponse.json({
        items: combined.slice(0, limit),
        total: totalThoughts + totalUserPosts,
        page,
        limit
      });
    }
    return NextResponse.json(combined.slice(0, limit));
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch thoughts' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    try {
      await requirePermission('thought:write');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const body = await request.json();
    const { title, slug, summary, coverImage, date, tags, isSticky } = body;
    let { content } = body;

    if (content) {
        try {
            content = await processHtmlContent(content);
        } catch (e) {
            // ignore error
        }
    }

    const thought = await prisma.thought.create({
      data: {
        title,
        slug,
        summary,
        content,
        coverImage,
        date,
        tags,
        isSticky: isSticky || false,
      },
    });
    return NextResponse.json(thought);
  } catch (error) {
    console.error('Error creating thought:', error);
    return NextResponse.json({ error: 'Failed to create thought' }, { status: 500 });
  }
}
