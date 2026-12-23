import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { revalidatePath, revalidateTag } from 'next/cache';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const item = await prisma.navigation.update({
      where: { id: parseInt(id) },
      data: {
        label: body.label,
        href: body.href,
        order: parseInt(body.order),
        position: body.position,
        banner: body.banner,
        parentId: body.parentId ? parseInt(body.parentId) : null,
      },
    });
    revalidateTag('site-navigation', { expire: 0 });
    revalidatePath('/', 'layout');
    return NextResponse.json(item);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update navigation item' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.navigation.delete({
      where: { id: parseInt(id) },
    });
    revalidateTag('site-navigation', { expire: 0 });
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete navigation item' }, { status: 500 });
  }
}
