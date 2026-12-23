import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function GET() {
  try {
    // Allow public access to keywords for the AI Assistant
    // try {
    //   await requirePermission('ai:manage');
    // } catch (e: any) {
    //   return NextResponse.json({ error: e.message }, { status: 403 });
    // }

    const keywords = await prisma.aikeywordaction.findMany({
      orderBy: { createdAt: 'desc' },
      where: { isActive: true } // Only return active keywords
    });
    return NextResponse.json(keywords);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch keywords' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const keyword = await prisma.aikeywordaction.create({
      data: {
        keyword: body.keyword,
        actionType: body.actionType,
        actionValue: body.actionValue,
        description: body.description,
        isActive: body.isActive ?? true,
        updatedAt: new Date()
      }
    });
    return NextResponse.json(keyword);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create keyword' }, { status: 500 });
  }
}
