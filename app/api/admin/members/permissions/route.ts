import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function GET() {
  try {
    await requirePermission('admin.permission.view');
    const permissions = await prisma.adminpermission.findMany({
      orderBy: {
        code: 'asc',
      },
    });
    return NextResponse.json(permissions);
  } catch (error: any) {
    console.error('Fetch permissions error:', error);
    if (error.message === 'Forbidden: Insufficient permissions') {
        return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }
    return NextResponse.json({ error: '获取权限列表失败' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requirePermission('admin.permission.create');
    const body = await request.json();
    const { name, code, description } = body;

    if (!name || !code) {
      return NextResponse.json({ error: '名称和编码为必填项' }, { status: 400 });
    }

    const existingPermission = await prisma.adminpermission.findUnique({
      where: { code },
    });

    if (existingPermission) {
      return NextResponse.json({ error: '权限编码已存在' }, { status: 400 });
    }

    const permission = await prisma.adminpermission.create({
      data: {
        name,
        code,
        description,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json(permission);
  } catch (error: any) {
    console.error('Create permission error:', error);
    if (error.message === 'Forbidden: Insufficient permissions') {
        return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }
    return NextResponse.json({ error: '创建权限失败' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await requirePermission('admin.permission.edit');
    const body = await request.json();
    const { id, name, code, description } = body;

    if (!id || !name || !code) {
      return NextResponse.json({ error: 'ID、名称和编码为必填项' }, { status: 400 });
    }

    const permission = await prisma.adminpermission.update({
      where: { id: parseInt(id) },
      data: {
        name,
        code,
        description,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json(permission);
  } catch (error: any) {
    console.error('Update permission error:', error);
    if (error.message === 'Forbidden: Insufficient permissions') {
        return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }
    return NextResponse.json({ error: '更新权限失败' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await requirePermission('admin.permission.delete');
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少权限ID' }, { status: 400 });
    }

    await prisma.adminpermission.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete permission error:', error);
    if (error.message === 'Forbidden: Insufficient permissions') {
        return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }
    return NextResponse.json({ error: '删除权限失败' }, { status: 500 });
  }
}
