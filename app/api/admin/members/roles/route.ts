import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function GET() {
  try {
    await requirePermission('admin.role.view');
    const roles = await prisma.adminrole.findMany({
      include: {
        adminpermission: true,
        _count: {
          select: { adminuser: true }
        }
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    return NextResponse.json(roles);
  } catch (error) {
    console.error('Fetch roles error:', error);
    return NextResponse.json({ error: '获取角色列表失败' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requirePermission('admin.role.create');
    const body = await request.json();
    const { name, description, permissionIds } = body;

    if (!name) {
      return NextResponse.json({ error: '角色名称为必填项' }, { status: 400 });
    }

    const role = await prisma.adminrole.create({
      data: {
        name,
        description,
        updatedAt: new Date(),
        adminpermission: {
          connect: permissionIds?.map((id: number) => ({ id })) || [],
        },
      },
      include: {
        adminpermission: true,
      }
    });

    return NextResponse.json(role);
  } catch (error) {
    console.error('Create role error:', error);
    return NextResponse.json({ error: '创建角色失败' }, { status: 500 });
  }
}
