import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const favorites = await prisma.userfavorite.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' }
  });

  return NextResponse.json(favorites);
}

export async function POST(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { articleId, title, cover, type } = await req.json();

  if (!articleId) {
    return NextResponse.json({ error: 'Missing articleId' }, { status: 400 });
  }

  const existing = await prisma.userfavorite.findFirst({
    where: { userId: user.id, articleId: String(articleId) }
  });

  if (existing) {
    await prisma.userfavorite.delete({ where: { id: existing.id } });
    return NextResponse.json({ isFavorite: false });
  } else {
    await prisma.userfavorite.create({
      data: {
        userId: user.id,
        articleId: String(articleId),
        title: title || 'Unknown Title',
        cover: cover || null,
        type: type || 'article'
      }
    });
    return NextResponse.json({ isFavorite: true });
  }
}
