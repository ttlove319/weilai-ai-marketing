import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getAppUser } from '@/app/lib/app-auth';

async function authorized(request: NextRequest) {
  const user = await getAppUser(request);
  return user?.isAdmin === true;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorized(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const conversation = await prisma.conversation.findUnique({ where: { id }, include: { message: { orderBy: { createdAt: 'asc' } }, visitor: true } });
  if (!conversation) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ...conversation, messages: conversation.message });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorized(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  await prisma.message.updateMany({ where: { conversationId: id, role: 'user', isRead: false }, data: { isRead: true } });
  return NextResponse.json({ success: true });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorized(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const { content } = await request.json();
  if (!content?.trim()) return NextResponse.json({ error: 'Content required' }, { status: 400 });
  const message = await prisma.message.create({ data: { conversationId: id, role: 'admin', content: content.trim() } });
  await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });
  return NextResponse.json(message);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorized(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  await prisma.conversation.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
