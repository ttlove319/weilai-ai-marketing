export const dynamic = 'force-dynamic';
export function generateStaticParams() { return []; }

import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    await prisma.message.updateMany({
      where: {
        conversationId: id,
        role: 'user',
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to mark messages as read:', error);
    return NextResponse.json({ error: 'Failed to update messages' }, { status: 500 });
  }
}
