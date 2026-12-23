import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/app/lib/prisma'
import { cookies } from 'next/headers'
import { processHtmlContent } from '../../../lib/image-downloader'

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    
    // Handle UserPost (ID >= 100000)
    if (id >= 100000) {
        const userPost = await prisma.userpost.findUnique({
            where: { id: id - 100000 },
            include: { user: true }
        });
        
        if (!userPost) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        return NextResponse.json({
            id: userPost.id + 100000,
            title: userPost.title,
            content: userPost.content,
            summary: userPost.content.substring(0, 100), // Generate simple summary
            source: 'User Post',
            sourceUrl: null,
            publishedAt: userPost.createdAt,
            createdAt: userPost.createdAt,
            status: userPost.status,
            tags: JSON.stringify(['用户投稿']),
            coverImage: userPost.coverImage,
            isSticky: false, // UserPost doesn't support sticky yet
            author: userPost.user.nickname || userPost.user.username
        });
    }

    const article = await prisma.hotarticle.findUnique({
      where: { id }
    });
    if (!article) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(article)
  } catch (error) {
    console.error('Fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch article' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    const body = await request.json()

    // Handle UserPost (ID >= 100000)
    if (id >= 100000) {
        const realId = id - 100000;
        const existing = await prisma.userpost.findUnique({ where: { id: realId } });
        
        if (!existing) {
            return NextResponse.json({ error: 'Post not found' }, { status: 404 })
        }

        const updated = await prisma.userpost.update({
            where: { id: realId },
            data: {
                title: body.title,
                content: body.content,
                status: body.status,
                coverImage: body.coverImage
                // Note: tags, summary, isSticky are ignored for UserPost as schema doesn't support them
            }
        });

        return NextResponse.json({
            ...updated,
            id: updated.id + 100000
        });
    }
    
    // Check if article exists first
    const existing = await prisma.hotarticle.findUnique({ where: { id } });
    if (!existing) {
        return NextResponse.json({ error: 'Article not found' }, { status: 404 })
    }

    let content = body.content;
    if (content) {
        try {
            content = await processHtmlContent(content, existing.sourceUrl || undefined);
        } catch (e) {
            console.error('Failed to process content images:', e);
            // Continue with original content if processing fails
        }
    }

    const updated = await prisma.hotarticle.update({
        where: { id },
        data: {
            title: body.title,
            summary: body.summary,
            content: content,
            coverImage: body.coverImage,
            status: body.status,
            isSticky: body.isSticky,
            tags: body.tags,
        }
    })
    
    return NextResponse.json(updated)
  } catch (e: any) {
    console.error('Update error:', e);
    return NextResponse.json({ error: 'Failed to update article', detail: e?.message || String(e) }, { status: 500 })
  }
}

export async function DELETE(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { id: idStr } = await ctx.params
    const id = Number(idStr)

    // Handle UserPost (ID >= 100000)
    if (id >= 100000) {
        const realId = id - 100000;
        await prisma.userpost.update({
            where: { id: realId },
            data: { status: 'deleted' }
        });
        return NextResponse.json({ ok: true })
    }

    // Soft delete instead of physical delete
    await prisma.hotarticle.update({
      where: { id },
      data: { 
        status: 'deleted',
        deletedAt: new Date()
      }
    });
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 })
  }
}
