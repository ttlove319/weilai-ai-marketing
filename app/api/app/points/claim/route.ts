import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function POST(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { type } = await req.json();

    if (!['SHARE', 'CHECKIN'].includes(type)) {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const result = await prisma.$transaction(async (tx) => {
      if (type === 'SHARE') {
        const count = await tx.userpointrecord.count({
          where: {
            userId: user.id,
            type: 'SHARE',
            createdAt: { gte: startOfDay }
          }
        });

        if (count >= 5) {
          throw new Error('Daily share limit reached');
        }

        const newPoints = 10;
        await tx.appuser.update({
          where: { id: user.id },
          data: { points: { increment: newPoints } }
        });

        return await tx.userpointrecord.create({
          data: {
            userId: user.id,
            amount: newPoints,
            type: 'SHARE',
            description: '分享文章奖励'
          }
        });
      } 
      
      if (type === 'CHECKIN') {
        const existing = await tx.userpointrecord.findFirst({
          where: {
            userId: user.id,
            type: 'CHECKIN',
            createdAt: { gte: startOfDay }
          }
        });

        if (existing) {
          throw new Error('Already checked in today');
        }

        const newPoints = 10;
        // Logic for consecutive check-ins could go here (check yesterday's record)

        await tx.appuser.update({
          where: { id: user.id },
          data: { points: { increment: newPoints } }
        });

        return await tx.userpointrecord.create({
          data: {
            userId: user.id,
            amount: newPoints,
            type: 'CHECKIN',
            description: '每日签到奖励'
          }
        });
      }
    });

    return NextResponse.json({ success: true, record: result });

  } catch (error: any) {
    if (error.message === 'Daily share limit reached' || error.message === 'Already checked in today') {
        return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Claim points error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
