import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET() {
  try {
    const [conversations, unreadGroups] = await Promise.all([
      prisma.conversation.findMany({
        include: {
          _count: { select: { message: true } },
          // Keep enough recent messages to expose the newest visitor message
          // separately from the newest AI/admin reply. Android notifications
          // must not depend on the web console's read state.
          message: { orderBy: { createdAt: 'desc' }, take: 20 },
          visitor: { select: { ip: true, location: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.message.groupBy({
        by: ['conversationId'],
        where: { role: 'user', isRead: false },
        _count: { _all: true },
      }),
    ]);
    const unreadByConversation = new Map(unreadGroups.map(item => [item.conversationId, item._count._all]));
    const response = conversations.map(({ message, ...conversation }) => ({
      ...conversation,
      latestMessage: message[0] ?? null,
      latestUserMessage: message.find(item => item.role === 'user') ?? null,
      unreadCount: unreadByConversation.get(conversation.id) ?? 0,
    }));

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch conversations' },
      { status: 500 }
    );
  }
}
