import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const history = await prisma.userhistory.findMany({
    where: { userId: user.id },
    orderBy: { viewedAt: 'desc' },
    take: 50
  });

  return NextResponse.json(history);
}

export async function POST(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { articleId, title, type } = await req.json();

  if (!articleId || !title) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  // Remove existing entry for this article to bring it to top
  await prisma.userhistory.deleteMany({
    where: { userId: user.id, articleId: String(articleId) }
  });

  const entry = await prisma.userhistory.create({
    data: {
      userId: user.id,
      articleId: String(articleId),
      title,
      type: type || 'article'
    }
  });

  return NextResponse.json(entry);
}
