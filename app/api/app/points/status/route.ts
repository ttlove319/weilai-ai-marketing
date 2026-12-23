import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function GET(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [shareCount, inviteCount, checkInRecord, history] = await Promise.all([
    // Daily Share Count
    prisma.userpointrecord.count({
      where: {
        userId: user.id,
        type: 'SHARE',
        createdAt: { gte: startOfDay }
      }
    }),
    // Daily Invite Count
    prisma.userpointrecord.count({
      where: {
        userId: user.id,
        type: 'INVITE',
        createdAt: { gte: startOfDay }
      }
    }),
    // Checked In Today?
    prisma.userpointrecord.findFirst({
      where: {
        userId: user.id,
        type: 'CHECKIN',
        createdAt: { gte: startOfDay }
      }
    }),
    // History
    prisma.userpointrecord.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 20
    })
  ]);

  return NextResponse.json({
    totalPoints: user.points,
    daily: {
      shareCount,
      shareLimit: 5,
      inviteCount,
      inviteLimit: 10,
      isCheckedIn: !!checkInRecord
    },
    history
  });
}
