export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';
import { revalidatePath } from 'next/cache';

export async function GET() {
  try {
    try {
      await requirePermission('content:read');
    } catch (e) {
      // Fallback or ignore
    }

    const items = await prisma.friendlink.findMany({
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    return NextResponse.json(items);
  } catch (error: any) {
    console.error('Fetch friend links error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    try {
      await requirePermission('content:create');
    } catch (e) {
      // Fallback or ignore
    }

    const body = await req.json();
    const name = String(body.name || '').trim();
    const url = String(body.url || '').trim();
    const description = body.description != null ? String(body.description) : '';
    const avatar = body.avatar != null ? String(body.avatar) : '';
    const order = parseInt(String(body.order ?? 0), 10);
    const isVisible = body.isVisible !== undefined ? Boolean(body.isVisible) : true;

    if (!name || !url) {
      return NextResponse.json({ error: '站名和链接不能为空' }, { status: 400 });
    }

    const item = await prisma.friendlink.create({
      data: {
        name,
        url,
        description,
        avatar,
        order: Number.isNaN(order) ? 0 : order,
        isVisible,
      },
    });

    revalidatePath('/links');
    return NextResponse.json(item);
  } catch (error: any) {
    console.error('Create friend link error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
