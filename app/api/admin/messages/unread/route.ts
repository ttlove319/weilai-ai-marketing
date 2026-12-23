import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const count = await prisma.message.count({
      where: {
        role: 'user',
        isRead: false,
      },
    });

    return NextResponse.json({ count });
  } catch (error) {
    console.error('Failed to fetch unread count:', error);
    return NextResponse.json({ count: 0 }, { status: 500 });
  }
}
