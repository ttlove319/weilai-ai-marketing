import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('admin.user.edit');
    const { id } = await params;
    const body = await req.json();
    const { nickname, email, points, isActive, roleId } = body;

    // Convert isActive to status
    let statusUpdate = {};
    if (isActive !== undefined) {
        statusUpdate = { status: isActive ? 'active' : 'banned' };
    }
    
    const updatedUser = await prisma.appuser.update({
      where: { id: parseInt(id) },
      data: {
        nickname,
        email,
        points: points !== undefined ? parseInt(points) : undefined,
        roleId: roleId === '' || roleId === null ? null : roleId !== undefined ? parseInt(roleId) : undefined,
        ...statusUpdate,
      },
    });

    return NextResponse.json({
        ...updatedUser,
        roleId: updatedUser.roleId,
        isActive: updatedUser.status === 'active'
    });
  } catch (error: any) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('admin.user.delete');
    const { id } = await params;
    
    // Soft Delete
    await prisma.appuser.update({
      where: { id: parseInt(id) },
      data: { 
        status: 'deleted',
        deletedAt: new Date()
      }
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete user error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
