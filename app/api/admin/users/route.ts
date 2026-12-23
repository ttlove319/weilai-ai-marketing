import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function GET(req: Request) {
  try {
    await requirePermission('admin.user.view');

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
        where.OR = [
            { username: { contains: search } }, // Case insensitive usually depends on DB collation
            { nickname: { contains: search } },
            { email: { contains: search } }
        ];
    }

    const [users, total] = await Promise.all([
      prisma.appuser.findMany({
        where: {
            ...where,
            deletedAt: null // Filter out soft deleted users
        },
        select: {
            id: true,
            username: true,
            nickname: true,
            avatar: true,
            email: true,
            status: true,
            points: true,
            roleId: true,
            adminrole: { select: { id: true, name: true } },
            createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.appuser.count({ where: { ...where, deletedAt: null } })
    ]);

    const formattedUsers = users.map(user => ({
        ...user,
        role: user.adminrole,
        adminrole: undefined,
        isActive: user.status === 'active'
    }));

    return NextResponse.json({ users: formattedUsers, total, page, limit });
  } catch (error: any) {
    console.error('Fetch users error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
