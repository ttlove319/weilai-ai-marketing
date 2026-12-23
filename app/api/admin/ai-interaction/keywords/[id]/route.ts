export const dynamic = 'force-dynamic';
export function generateStaticParams() { return []; }

import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.aikeywordaction.delete({
      where: { id: parseInt(id) }
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete keyword' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const keyword = await prisma.aikeywordaction.update({
      where: { id: parseInt(id) },
      data: body
    });
    return NextResponse.json(keyword);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update keyword' }, { status: 500 });
  }
}
