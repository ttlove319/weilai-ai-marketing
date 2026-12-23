import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hashPassword } from '@/app/lib/auth';
import { requirePermission } from '@/app/lib/rbac';

export async function GET() {
  try {
    await requirePermission('admin.user.view');
    const users = await prisma.adminuser.findMany({
      include: {
        adminrole: {
          select: {
            id: true,
            name: true,
          }
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    
    const safeUsers = users.map(user => {
      const { password, adminrole, ...userWithoutPassword } = user;
      return {
        ...userWithoutPassword,
        role: adminrole,
      };
    });
    
    return NextResponse.json(safeUsers);
  } catch (error) {
    console.error('Fetch users error:', error);
    return NextResponse.json({ error: '获取用户列表失败' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requirePermission('admin.user.create');
    const body = await request.json();
    const { username, password, name, roleId, status, email } = body;

    if (!username || !password) {
      return NextResponse.json({ error: '用户名和密码为必填项' }, { status: 400 });
    }

    const existingUser = await prisma.adminuser.findUnique({
      where: { username },
    });

    if (existingUser) {
      return NextResponse.json({ error: '用户名已存在' }, { status: 400 });
    }

    const hashedPassword = await hashPassword(password);

    const user = await prisma.adminuser.create({
      data: {
        username,
        password: hashedPassword,
        name,
        email,
        roleId: roleId ? parseInt(roleId) : null,
        status: status || 'active',
        updatedAt: new Date(),
      },
    });

    const { password: _, ...userWithoutPassword } = user;
    return NextResponse.json(userWithoutPassword);
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: '创建用户失败' }, { status: 500 });
  }
}
