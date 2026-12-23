
import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/app/lib/jwt';

export async function GET() {
  try {
    const categories = await prisma.promptcategory.findMany({
      orderBy: {
        sortOrder: 'asc',
      },
    });
    return NextResponse.json(categories);
  } catch (error) {
    console.error('Error fetching prompt categories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch prompt categories' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token || !(await verifyToken(token))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, code, description, sortOrder } = body;

    if (!name || !code) {
      return NextResponse.json(
        { error: 'Name and code are required' },
        { status: 400 }
      );
    }

    const category = await prisma.promptcategory.create({
      data: {
        name,
        code,
        description,
        sortOrder: sortOrder || 0,
      },
    });

    return NextResponse.json(category);
  } catch (error) {
    console.error('Error creating prompt category:', error);
    return NextResponse.json(
      { error: 'Failed to create prompt category' },
      { status: 500 }
    );
  }
}
