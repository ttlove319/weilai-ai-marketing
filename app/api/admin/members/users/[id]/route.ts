import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hashPassword } from '@/app/lib/auth';
import { requirePermission } from '@/app/lib/rbac';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('admin.user.edit');
    const { id: idStr } = await params;
    const id = parseInt(idStr);
    const body = await request.json();
    const { username, password, name, roleId, status, email } = body;

    const existingUser = await prisma.adminuser.findUnique({
      where: { id },
    });

    if (!existingUser) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    // Check if new username conflicts with another user
    if (username && username !== existingUser.username) {
      const conflictUser = await prisma.adminuser.findUnique({
        where: { username },
      });
      if (conflictUser) {
        return NextResponse.json({ error: '用户名已存在' }, { status: 400 });
      }
    }

    const updateData: any = {
      username,
      name,
      email,
      roleId: roleId ? parseInt(roleId) : null,
      status,
      updatedAt: new Date(),
    };

    if (password) {
      updateData.password = await hashPassword(password);
    }

    const updatedUser = await prisma.adminuser.update({
      where: { id },
      data: updateData,
    });

    const { password: _, ...userWithoutPassword } = updatedUser;
    return NextResponse.json(userWithoutPassword);
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: '更新用户失败' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('admin.user.delete');
    const { id: idStr } = await params;
    const id = parseInt(idStr);
    
    // Prevent deleting the last admin if needed, but for now just delete
    // Soft Delete: Instead of physical delete, update deletedAt
    // But adminuser model doesn't have deletedAt in schema.prisma yet
    // Wait, the user asked for "appuser" and "hotarticle" soft delete in previous turn's thought.
    // Let's check schema.prisma again. 
    // The schema changes I made were for HotArticle and AppUser (implied by context of "User" in mobile client which usually refers to AppUser).
    // AdminUser is for backend admins. 
    
    // However, if this route is for AdminUser, let's keep it as physical delete OR check if I should add deletedAt to AdminUser too.
    // The report said "soft delete for core tables (appuser, hotarticle)".
    // So for AdminUser, I might leave it as is or change to physical delete if it was soft delete before (it wasn't).
    
    // Wait, let's check app/api/admin/members/users/[id]/route.ts ... 
    // This file uses `prisma.adminuser`.
    // I need to find where `appuser` is deleted.
    
    await prisma.adminuser.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete user error:', error);
    return NextResponse.json({ error: '删除用户失败' }, { status: 500 });
  }
}
