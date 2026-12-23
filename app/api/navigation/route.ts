import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { revalidatePath, revalidateTag } from 'next/cache';

export async function GET() {
  try {
    const items = await prisma.navigation.findMany({
      orderBy: { order: 'asc' },
    });
    return NextResponse.json(items);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch navigation' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const item = await prisma.navigation.create({
      data: {
        label: body.label,
        href: body.href,
        order: parseInt(body.order) || 0,
        position: body.position || 'main',
        banner: body.banner || null,
        parentId: body.parentId ? parseInt(body.parentId) : null,
        updatedAt: new Date(),
      },
    });
    revalidateTag('site-navigation', { expire: 0 });
    revalidatePath('/', 'layout');
    return NextResponse.json(item);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create navigation item' }, { status: 500 });
  }
}
