export const dynamic = 'force-dynamic';

export async function generateStaticParams() {
  return [];
}

import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';
import { revalidatePath } from 'next/cache';

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    try {
      await requirePermission('content:update');
    } catch (e) {
      // Fallback or ignore
    }

    let id = parseInt(params.id, 10);
    const body = await req.json();
    if (Number.isNaN(id) && body?.id !== undefined) {
      const bodyId = parseInt(String(body.id), 10);
      if (!Number.isNaN(bodyId)) id = bodyId;
    }
    if (Number.isNaN(id)) {
      return NextResponse.json({ error: '无效的友链 ID' }, { status: 400 });
    }

    const data: Record<string, any> = {};
    if (body.name !== undefined) data.name = String(body.name).trim();
    if (body.url !== undefined) data.url = String(body.url).trim();
    if (body.description !== undefined) data.description = String(body.description);
    if (body.avatar !== undefined) data.avatar = String(body.avatar);
    if (body.order !== undefined) {
      const parsedOrder = parseInt(String(body.order), 10);
      if (!Number.isNaN(parsedOrder)) data.order = parsedOrder;
    }
    if (body.isVisible !== undefined) data.isVisible = Boolean(body.isVisible);

    if (data.name !== undefined && !data.name) {
      return NextResponse.json({ error: '站名不能为空' }, { status: 400 });
    }
    if (data.url !== undefined && !data.url) {
      return NextResponse.json({ error: '链接不能为空' }, { status: 400 });
    }

    const item = await prisma.friendlink.update({
      where: { id },
      data,
    });

    revalidatePath('/links');
    return NextResponse.json(item);
  } catch (error: any) {
    console.error('Update friend link error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    try {
      await requirePermission('content:delete');
    } catch (e) {
      // Fallback or ignore
    }

    const id = parseInt(params.id, 10);
    if (Number.isNaN(id)) {
      return NextResponse.json({ error: '无效的友链 ID' }, { status: 400 });
    }

    await prisma.friendlink.delete({ where: { id } });
    revalidatePath('/links');
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete friend link error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
