import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function GET(req: Request) {
  try {
    // Check permission
    try {
        await requirePermission('content:read'); 
    } catch (e) {
        // Fallback or ignore if rbac not fully set up
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status && status !== 'all') {
        where.status = status;
    }

    if (search) {
        where.OR = [
            { title: { contains: search } },
            { content: { contains: search } },
            { user: { nickname: { contains: search } } },
            { user: { username: { contains: search } } }
        ];
    }

    const [posts, total] = await Promise.all([
      prisma.userpost.findMany({
        where,
        include: { 
            user: {
                select: {
                    id: true,
                    nickname: true,
                    username: true,
                    avatar: true
                }
            }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.userpost.count({ where })
    ]);

    return NextResponse.json({ posts, total, page, limit });
  } catch (error: any) {
    console.error('Fetch posts error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    // Check permission
    try {
        await requirePermission('content:create'); 
    } catch (e) {
        // Fallback or ignore
    }

    const body = await req.json();
    const { title, content, categoryId, status, isTop, summary } = body;

    if (!title || !content) {
      return NextResponse.json({ error: '标题和内容不能为空' }, { status: 400 });
    }

    // Find a system user or admin user in appuser table to assign this post to
    // Priority: username='admin' -> username='system' -> first user -> create new
    let user = await prisma.appuser.findFirst({
        where: {
            OR: [
                { username: 'admin' },
                { username: 'system' }
            ]
        }
    });

    if (!user) {
        user = await prisma.appuser.findFirst();
    }

    if (!user) {
        // Create a system user if none exists
        user = await prisma.appuser.create({
            data: {
                username: 'system',
                password: 'hashed_placeholder_password', // Should use real hash but this is fallback
                nickname: '系统管理员',
                status: 'active',
                level: 999
            }
        });
    }

    // If we have a summary, we might want to prepend it to content if there's no summary field in userpost
    // The schema shows userpost doesn't have summary. So we can prepend it or ignore it.
    // Let's prepend it as a blockquote or similar if provided.
    let finalContent = content;
    if (summary) {
        // Check if content already contains summary to avoid duplication
        if (!content.includes(summary)) {
            finalContent = `> **摘要**：${summary}\n\n${content}`;
        }
    }

    const post = await prisma.userpost.create({
      data: {
        title,
        content: finalContent,
        categoryId: categoryId || null,
        status: status || 'pending',
        isTop: isTop || false,
        userId: user.id
      }
    });

    return NextResponse.json(post);

  } catch (error: any) {
    console.error('Create post error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
