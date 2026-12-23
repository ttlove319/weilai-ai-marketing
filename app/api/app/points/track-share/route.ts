import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getAppUser } from '@/app/lib/app-auth';

export async function POST(req: NextRequest) {
  try {
    const { inviterId, articleId } = await req.json();
    const ip = req.headers.get('x-forwarded-for') || 'unknown';

    if (!inviterId) {
      return NextResponse.json({ error: 'Inviter ID required' }, { status: 400 });
    }

    // 1. Prevent self-clicking (if logged in)
    const currentUser = await getAppUser(req);
    if (currentUser && currentUser.id === parseInt(inviterId)) {
      return NextResponse.json({ message: 'Self-visit ignored' });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    // 2. Prevent IP spamming for this inviter today
    // Check if this IP has already credited this inviter today
    // Note: Since we don't have a dedicated table for raw visits, we'll check point records or system logs.
    // For simplicity and strictness, we'll check if we recently gave points to this inviter triggered by this IP?
    // Actually, `userpointrecord` doesn't store IP. 
    // We should use `systemlog` or similar, OR just rely on the fact that we only credit 5 times a day.
    // But to prevent one person refreshing 5 times to give points, we need a simple check.
    // Let's assume we trust the frontend for now or use a simple cookie check (not robust).
    // BETTER: Check `systemlog` if we had it. The schema has `systemlog`.
    
    const duplicateVisit = await prisma.systemlog.findFirst({
      where: {
        type: 'SHARE_VISIT',
        action: `VISIT_${inviterId}`,
        ip: ip,
        createdAt: { gte: startOfDay }
      }
    });

    if (duplicateVisit) {
      return NextResponse.json({ message: 'Duplicate visit ignored' });
    }

    // Log this visit to prevent duplicates
    await prisma.systemlog.create({
      data: {
        type: 'SHARE_VISIT',
        action: `VISIT_${inviterId}`,
        status: 'success',
        ip: ip,
        detail: `Article: ${articleId}`
      }
    });

    // 3. Credit the inviter
    const inviterIdInt = parseInt(inviterId);
    
    // Check daily limit for the INVITER
    const shareCount = await prisma.userpointrecord.count({
      where: {
        userId: inviterIdInt,
        type: 'SHARE',
        createdAt: { gte: startOfDay }
      }
    });

    if (shareCount >= 5) {
      return NextResponse.json({ message: 'Daily limit reached for inviter' });
    }

    // Transaction to credit
    await prisma.$transaction(async (tx) => {
       await tx.appuser.update({
         where: { id: inviterIdInt },
         data: { points: { increment: 10 } }
       });

       await tx.userpointrecord.create({
         data: {
           userId: inviterIdInt,
           amount: 10,
           type: 'SHARE',
           description: `分享文章被访问 (ID: ${articleId})`
         }
       });
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Track share error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
