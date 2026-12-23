import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('admin.user.view');
    const { id: idStr } = await params;
    const id = parseInt(idStr);

    const records = await prisma.userpointrecord.findMany({
      where: { userId: id },
      orderBy: { createdAt: 'desc' },
      take: 100, // Limit to last 100 records for now
    });

    return NextResponse.json(records);
  } catch (error) {
    console.error('Fetch user point records error:', error);
    return NextResponse.json({ error: '获取积分记录失败' }, { status: 500 });
  }
}
