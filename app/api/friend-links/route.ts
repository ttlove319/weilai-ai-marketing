import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const items = await prisma.friendlink.findMany({
      where: { isVisible: true },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        description: true,
        url: true,
        avatar: true,
        order: true,
      },
    });
    return NextResponse.json(items);
  } catch (error: any) {
    console.error('Public friend links error:', error);
    return NextResponse.json({ error: 'Failed to fetch friend links' }, { status: 500 });
  }
}
