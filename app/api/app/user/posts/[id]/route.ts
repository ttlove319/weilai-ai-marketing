import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { prisma } from '@/app/lib/prisma';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: idStr } = await params;
    const user = await getAppUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const id = parseInt(idStr);
    const body = await req.json();
    
    // Check ownership
    const existing = await prisma.userpost.findUnique({
      where: { id }
    });

    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: 'Not found or forbidden' }, { status: 404 });
    }

    const updated = await prisma.userpost.update({
      where: { id },
      data: {
        title: body.title,
        content: body.content,
        isTop: body.isTop,
        status: body.status,
        coverImage: body.coverImage
      }
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Update Post Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: idStr } = await params;
    const user = await getAppUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const id = parseInt(idStr);
    
    // Check ownership
    const existing = await prisma.userpost.findUnique({
      where: { id }
    });

    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: 'Not found or forbidden' }, { status: 404 });
    }

    await prisma.userpost.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete Post Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
