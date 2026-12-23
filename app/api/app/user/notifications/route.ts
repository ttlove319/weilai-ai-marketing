import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const since = searchParams.get('since');
  const unreadOnly = searchParams.get('unreadOnly') === '1';
  const type = searchParams.get('type');
  const requestedLimit = Number(searchParams.get('limit') || 100);
  const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 100;

  const sinceId = since && /^\d+$/.test(since) ? Number(since) : null;
  const sinceDate = since && sinceId === null ? new Date(since) : null;
  const validSinceDate = sinceDate && !Number.isNaN(sinceDate.getTime()) ? sinceDate : null;

  const notifications = await prisma.usernotification.findMany({
    where: {
      userId: user.id,
      ...(unreadOnly ? { isRead: false } : {}),
      ...(type ? { type } : {}),
      ...(sinceId !== null ? { id: { gt: sinceId } } : {}),
      ...(validSinceDate ? { createdAt: { gt: validSinceDate } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return NextResponse.json(notifications);
}

export async function POST(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id, markAll } = await req.json();

  if (markAll) {
    await prisma.usernotification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true }
    });
    return NextResponse.json({ success: true });
  }

  if (id) {
    await prisma.usernotification.updateMany({
      where: { id: Number(id), userId: user.id },
      data: { isRead: true }
    });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
