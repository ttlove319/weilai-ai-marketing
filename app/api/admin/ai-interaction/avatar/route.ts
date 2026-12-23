import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    let config = await prisma.aiavatarconfig.findFirst({
      where: { isActive: true }
    });

    if (!config) {
      config = await prisma.aiavatarconfig.create({
        data: {
          name: 'Default Configuration',
          isActive: true,
          updatedAt: new Date()
        }
      });
    }

    return NextResponse.json(config);
  } catch (error) {
    console.error('Error fetching avatar config:', error);
    return NextResponse.json({ error: 'Failed to fetch config' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const data = await request.json();
    const { id, ...updateData } = data;

    const config = await prisma.aiavatarconfig.update({
      where: { id },
      data: updateData
    });

    return NextResponse.json(config);
  } catch (error) {
    console.error('Error updating avatar config:', error);
    return NextResponse.json({ error: 'Failed to update config' }, { status: 500 });
  }
}
