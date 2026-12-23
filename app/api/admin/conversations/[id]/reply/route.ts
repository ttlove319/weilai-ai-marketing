export const dynamic = 'force-dynamic';
export function generateStaticParams() { return []; }

import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import crypto from 'crypto';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { content } = await request.json();

    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }

    // 1. Save Admin Message
    const message = await prisma.message.create({
      data: {
        id: crypto.randomUUID(),
        conversationId: id,
        role: 'admin',
        content: content,
        contentType: 'text',
      },
    });

    // 2. Ensure Conversation is in Human Mode
    await prisma.conversation.update({
      where: { id },
      data: { 
        status: 'active',
        mode: 'human',
        updatedAt: new Date() // Bump timestamp
      },
    });

    return NextResponse.json(message);
  } catch (error) {
    console.error('Error sending message:', error);
    return NextResponse.json(
      { error: 'Failed to send message' },
      { status: 500 }
    );
  }
}
