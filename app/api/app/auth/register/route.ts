import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hashPassword } from '@/app/lib/auth';
import { signToken } from '@/app/lib/jwt';

export async function POST(req: Request) {
  try {
    const { username, password, nickname, inviteCode } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
    }

    const existingUser = await prisma.appuser.findUnique({
      where: { username }
    });

    if (existingUser) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
    }

    const hashedPassword = await hashPassword(password);
    
    // Find inviter if code provided
    let inviter = null;
    if (inviteCode) {
      inviter = await prisma.appuser.findUnique({ where: { username: inviteCode } });
    }

    // Use transaction for data consistency
    const user = await prisma.$transaction(async (tx) => {
      // 1. Create User with 1000 points
      const newUser = await tx.appuser.create({
        data: {
          username,
          password: hashedPassword,
          nickname: nickname || username,
          avatar: `${process.env.NEXT_PUBLIC_SITE_URL || ''}/api/avatar/generator?name=${encodeURIComponent(nickname || username)}`,
          points: 1000, // Registration bonus
          inviterId: inviter?.id
        }
      });

      // 2. Log Registration Bonus
      await tx.userpointrecord.create({
        data: {
          userId: newUser.id,
          amount: 1000,
          type: 'REGISTER',
          description: '注册奖励'
        }
      });

      // 3. Handle Referral Bonus (if applicable)
      if (inviter) {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const dailyInvites = await tx.userpointrecord.count({
          where: {
            userId: inviter.id,
            type: 'INVITE',
            createdAt: { gte: startOfDay }
          }
        });

        // Max 10 invites per day
        if (dailyInvites < 10) {
          await tx.appuser.update({
            where: { id: inviter.id },
            data: { points: { increment: 50 } }
          });
          
          await tx.userpointrecord.create({
            data: {
              userId: inviter.id,
              amount: 50,
              type: 'INVITE',
              description: `邀请新用户 ${newUser.username}`
            }
          });
        }
      }

      return newUser;
    });

    const token = await signToken({ id: user.id, username: user.username, role: 'app_user' });

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar,
        level: user.level,
        points: user.points
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
