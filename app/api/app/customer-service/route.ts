import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getAppUser } from '@/app/lib/app-auth';

async function authorized(request: NextRequest) {
  // Do not make authorization depend on the role embedded in an older token.
  // Android keeps its JWT across app upgrades, and tokens issued before the
  // admin-login fix can contain role=app_user even though the account is an
  // active administrator. getAppUser verifies the signature/expiry and then
  // resolves the current role from the database, so revoked users still fail.
  const user = await getAppUser(request);
  return user?.isAdmin === true;
}

export async function GET(request: NextRequest) {
  if (!(await authorized(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const [conversations, unreadGroups] = await Promise.all([
    prisma.conversation.findMany({ include: { _count: { select: { message: true } }, message: { orderBy: { createdAt: 'desc' }, take: 20 }, visitor: { select: { ip: true, location: true } } }, orderBy: { updatedAt: 'desc' } }),
    prisma.message.groupBy({ by: ['conversationId'], where: { role: 'user', isRead: false }, _count: { _all: true } }),
  ]);
  const unread = new Map(unreadGroups.map(item => [item.conversationId, item._count._all]));
  return NextResponse.json(conversations.map(({ message, ...conversation }) => ({ ...conversation, latestMessage: message[0] ?? null, latestUserMessage: message.find(item => item.role === 'user') ?? null, unreadCount: unread.get(conversation.id) ?? 0 })));
}

export async function POST(request: NextRequest) {
  if (!(await authorized(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const result = await prisma.message.updateMany({ where: { role: 'user', isRead: false }, data: { isRead: true } });
  return NextResponse.json({ success: true, count: result.count });
}
