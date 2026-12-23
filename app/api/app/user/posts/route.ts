import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const posts = await prisma.userpost.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' }
  });

  return NextResponse.json(posts);
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAppUser(req);
    console.log('[API] POST /api/app/user/posts - User:', user ? user.id : 'Unauthorized');
    
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    console.log('[API] POST /api/app/user/posts - Body:', body);
    
    const { title, content, categoryId, coverImage } = body;

    if (!title || !content) {
      console.log('[API] POST /api/app/user/posts - Missing title or content');
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    // Determine status: Admin posts are auto-published, others are pending review
    const userRole = (user as any).role;
    const status = userRole === 'admin' ? 'published' : 'pending';

    const post = await prisma.userpost.create({
      data: {
        userId: user.id,
        title,
        content,
        coverImage,
        status, 
        categoryId: categoryId ? String(categoryId) : null
      }
    });
    
    // Award points for creating a post
    await prisma.appuser.update({
      where: { id: user.id },
      data: { points: { increment: 10 } }
    });

    return NextResponse.json(post);
  } catch (error) {
    console.error('[API] POST /api/app/user/posts - Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
