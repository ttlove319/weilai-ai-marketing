
import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/app/lib/jwt';

export async function GET() {
  try {
    const items = await prisma.knowledgeBase.findMany({
      orderBy: {
        updatedAt: 'desc',
      },
    });
    return NextResponse.json(items);
  } catch (error) {
    console.error('Error fetching knowledge base:', error);
    return NextResponse.json(
      { error: 'Failed to fetch knowledge base' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token || !(await verifyToken(token))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { title, content, author, tags, isPublished } = body;

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      );
    }

    const item = await prisma.knowledgeBase.create({
      data: {
        title,
        content,
        author: author || 'Mr. Dou',
        tags,
        isPublished: isPublished !== undefined ? isPublished : true,
        version: 1,
      },
    });

    return NextResponse.json(item);
  } catch (error) {
    console.error('Error creating knowledge base item:', error);
    return NextResponse.json(
      { error: 'Failed to create knowledge base item' },
      { status: 500 }
    );
  }
}
