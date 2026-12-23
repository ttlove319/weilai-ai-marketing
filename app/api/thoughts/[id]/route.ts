import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { cookies } from 'next/headers';
import { processHtmlContent } from '../../../lib/image-downloader';

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    
    // Handle UserPost (ID >= 200000) for Thoughts
    if (id >= 200000) {
        const userPost = await prisma.userpost.findUnique({
            where: { id: id - 200000 },
            include: { user: true }
        });
        
        if (!userPost) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        return NextResponse.json({
            id: userPost.id + 200000,
            title: userPost.title,
            slug: `post-${userPost.id}`,
            summary: userPost.content.substring(0, 100),
            content: userPost.content,
            coverImage: userPost.coverImage,
            date: userPost.createdAt.toISOString().split('T')[0],
            isSticky: userPost.isTop,
            tags: null,
            author: userPost.user.nickname || userPost.user.username
        });
    }

    const thought = await prisma.thought.findUnique({
      where: { id }
    });
    if (!thought) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(thought)
  } catch (error) {
    console.error('Fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch thought' }, { status: 500 })
  }
}

export async function PUT(request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const params = await props.params;
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token');
    
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = parseInt(params.id);
    const body = await request.json();
    let { title, slug, summary, content, coverImage, date, tags, isSticky } = body;

    if (id >= 200000) {
        const realId = id - 200000;
        
        // Handle UserPost Update
        if (content) {
            try {
                content = await processHtmlContent(content);
            } catch (e) {
                console.error('Error processing userpost images:', e);
            }
        }

        const updatedPost = await prisma.userpost.update({
            where: { id: realId },
            data: {
                title,
                content, // UserPost content acts as body
                coverImage,
                isTop: isSticky, // Map isSticky to isTop
                // UserPost doesn't have explicit date/slug/summary/tags fields usually editable here
                // We keep createdAt as original date
            }
        });

        // Map back to Thought format for response
        return NextResponse.json({
            id: 200000 + updatedPost.id,
            title: updatedPost.title,
            slug: `post-${updatedPost.id}`,
            summary: updatedPost.content.substring(0, 100),
            content: updatedPost.content,
            coverImage: updatedPost.coverImage,
            date: updatedPost.createdAt.toISOString().split('T')[0],
            isSticky: updatedPost.isTop,
            tags: null
        });
    }

    if (content) {
        try {
            content = await processHtmlContent(content);
        } catch (e) {
            console.error('Error processing thought images:', e);
        }
    }

    const thought = await prisma.thought.update({
      where: { id },
      data: {
        title,
        slug,
        summary,
        content,
        coverImage,
        date,
        tags,
        isSticky,
      },
    });
    return NextResponse.json(thought);
  } catch (error) {
    console.error('Error updating thought:', error);
    return NextResponse.json({ error: 'Failed to update thought' }, { status: 500 });
  }
}

export async function DELETE(request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const params = await props.params;
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token');
    
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = parseInt(params.id);

    if (id >= 200000) {
        const realId = id - 200000;
        await prisma.userpost.update({
            where: { id: realId },
            data: { status: 'deleted' } // Soft delete
        });
        return NextResponse.json({ success: true });
    }

    await prisma.thought.delete({
      where: { id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting thought:', error);
    return NextResponse.json({ error: 'Failed to delete thought' }, { status: 500 });
  }
}
