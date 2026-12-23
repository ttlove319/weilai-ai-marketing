import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import crypto from 'crypto';

export async function GET() {
  try {
    const templates = await prisma.prompttemplate.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        categoryRel: true,
      },
    });
    return NextResponse.json(templates);
  } catch (error) {
    console.error('Error fetching templates:', error);
    return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, scene, category, categoryId, content, variables, description } = body;
    
    // If categoryId is provided, get the category code to populate the legacy 'category' field if needed
    let categoryCode = category || 'basic';
    if (categoryId) {
        const cat = await prisma.promptcategory.findUnique({ where: { id: categoryId } });
        if (cat) {
            categoryCode = cat.code;
        }
    }

    const template = await prisma.prompttemplate.create({
      data: {
        id: crypto.randomUUID(),
        name,
        scene,
        category: categoryCode,
        categoryId: categoryId,
        content,
        variables: JSON.stringify(variables), // Ensure it's stored as string
        description,
        updatedAt: new Date(),
      },
    });
    
    return NextResponse.json(template);
  } catch (error) {
    console.error('Error creating template:', error);
    return NextResponse.json({ error: 'Failed to create template' }, { status: 500 });
  }
}
