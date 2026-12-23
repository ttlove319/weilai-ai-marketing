import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/app/lib/prisma'

export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idStr } = await ctx.params
    const id = Number(idStr)
    
    // Handle UserPost (ID >= 300000) for Updates
    if (id >= 300000) {
        const userPost = await prisma.userpost.findUnique({
            where: { id: id - 300000 },
            include: { user: true }
        });
        
        if (!userPost) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        return NextResponse.json({
            id: userPost.id + 300000,
            date: userPost.createdAt.toISOString().split('T')[0],
            title: userPost.title,
            content: userPost.content,
            body: userPost.content,
            type: 'purple',
            isSticky: userPost.isTop,
            tags: null,
            author: userPost.user.nickname || userPost.user.username
        });
    }

    const update = await prisma.update.findUnique({
      where: { id }
    });
    if (!update) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(update)
  } catch (error) {
    console.error('Fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch update' }, { status: 500 })
  }
}
