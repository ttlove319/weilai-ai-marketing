import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const template = await prisma.prompttemplate.findUnique({
      where: { id },
      include: {
        categoryRel: true,
      },
    });
    return NextResponse.json(template);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch template' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, scene, category, categoryId, content, variables, description, isActive } = body;

    // If categoryId is provided, get the category code
    let categoryCode = category;
    if (categoryId) {
        const cat = await prisma.promptcategory.findUnique({ where: { id: categoryId } });
        if (cat) {
            categoryCode = cat.code;
        }
    }

    const template = await prisma.prompttemplate.update({
      where: { id },
      data: {
        name,
        scene,
        category: categoryCode,
        categoryId,
        content,
        variables: JSON.stringify(variables),
        description,
        isActive,
      },
    });

    return NextResponse.json(template);
  } catch (error) {
    console.error('Error updating template:', error);
    return NextResponse.json({ error: 'Failed to update template' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.prompttemplate.delete({
      where: { id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
  }
}
