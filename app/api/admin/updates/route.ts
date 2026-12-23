import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function POST(req: Request) {
  try {
    try {
      await requirePermission('content:write');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const body = await req.json();
    const { title, content, date, type, isSticky, tags, body: fullBody } = body;

    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }

    const update = await prisma.update.create({
      data: {
        title: title || null,
        content: content,
        body: fullBody || content,
        date: date || new Date().toISOString().split('T')[0],
        type: type || 'blue',
        isSticky: isSticky || false,
        tags: tags || ''
      }
    });

    return NextResponse.json(update);
  } catch (error: any) {
    console.error('Create update error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
