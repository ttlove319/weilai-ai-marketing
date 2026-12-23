import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function POST() {
  try {
    const result = await prisma.message.updateMany({
      where: { role: 'user', isRead: false },
      data: { isRead: true },
    });
    return NextResponse.json({ success: true, count: result.count });
  } catch (error) {
    console.error('Failed to mark all conversations as read:', error);
    return NextResponse.json({ error: 'Failed to update messages' }, { status: 500 });
  }
}
