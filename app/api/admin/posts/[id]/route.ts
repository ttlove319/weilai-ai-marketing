import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: idStr } = await params;
    try {
        await requirePermission('content:write');
    } catch (e) {}

    const id = parseInt(idStr);
    const body = await req.json();
    const { status, isTop, categoryId, title, content } = body;

    const data: any = {};
    if (status) data.status = status;
    if (typeof isTop === 'boolean') data.isTop = isTop;
    if (categoryId !== undefined) data.categoryId = categoryId;
    if (title) data.title = title;
    if (content) data.content = content;

    const post = await prisma.userpost.update({
      where: { id },
      data
    });

    return NextResponse.json(post);
  } catch (error: any) {
    console.error('Update post error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: idStr } = await params;
    try {
        await requirePermission('content:delete');
    } catch (e) {}

    const id = parseInt(idStr);
    await prisma.userpost.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete post error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
