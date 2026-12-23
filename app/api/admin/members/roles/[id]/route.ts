import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('admin.role.edit');
    const { id: idStr } = await params;
    const id = parseInt(idStr);
    const body = await request.json();
    const { name, description, permissionIds } = body;

    const existingRole = await prisma.adminrole.findUnique({
      where: { id },
      include: { adminpermission: true }
    });

    if (!existingRole) {
      return NextResponse.json({ error: '角色不存在' }, { status: 404 });
    }

    const updatedRole = await prisma.adminrole.update({
      where: { id },
      data: {
        name,
        description,
        updatedAt: new Date(),
        adminpermission: {
          set: permissionIds?.map((id: number) => ({ id })) || [],
        },
      },
      include: {
        adminpermission: true,
      }
    });

    return NextResponse.json(updatedRole);
  } catch (error) {
    console.error('Update role error:', error);
    return NextResponse.json({ error: '更新角色失败' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('admin.role.delete');
    const { id: idStr } = await params;
    const id = parseInt(idStr);
    
    // Check if role is used by any users
    const userCount = await prisma.adminuser.count({
      where: { roleId: id }
    });

    if (userCount > 0) {
      return NextResponse.json({ error: '该角色下仍有用户，无法删除' }, { status: 400 });
    }

    await prisma.adminrole.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete role error:', error);
    return NextResponse.json({ error: '删除角色失败' }, { status: 500 });
  }
}
