import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const config = await prisma.aiavatarconfig.findFirst({
      where: { isActive: true }
    });

    // 只返回必要信息，不自动创建
    return NextResponse.json(config || {});
  } catch (error) {
    console.error('Error fetching public avatar config:', error);
    return NextResponse.json({ error: 'Failed to fetch config' }, { status: 500 });
  }
}
