import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/app/lib/prisma';
import { verifyToken } from '@/app/lib/jwt';
import { hashPassword, verifyPassword } from '@/app/lib/auth';

export async function POST(request: Request) {
  try {
    // 1. Get user from token
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload || !payload.username) {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }

    const { currentPassword, newPassword } = await request.json();

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json({ success: false, message: '新密码长度至少需要6位' }, { status: 400 });
    }

    // 2. Find user in AdminUser table
    const user = await prisma.adminuser.findUnique({
      where: { username: payload.username as string }
    });

    if (!user) {
      // Fallback for initial admin if AdminUser table is empty or user not found
      // (This matches the login fallback logic)
      const settings = await prisma.settings.findFirst();
      const adminUsername = process.env.ADMIN_USERNAME?.trim() ||
        (process.env.NODE_ENV === 'production' ? null : 'admin');
      
      if (adminUsername && settings?.adminPassword && payload.username === adminUsername) {
        const storedPassword = settings.adminPassword;
        const isMatch = await verifyPassword(currentPassword, storedPassword);
        
        if (isMatch) {
          const hashedNewPassword = await hashPassword(newPassword);
          if (settings) {
            await prisma.settings.update({
              where: { id: settings.id },
              data: { adminPassword: hashedNewPassword }
            });
          }
          return NextResponse.json({ success: true });
        }
      }
      
      return NextResponse.json({ success: false, message: '用户不存在或当前密码错误' }, { status: 400 });
    }

    // 3. Verify current password
    const isMatch = await verifyPassword(currentPassword, user.password);
    if (!isMatch) {
      return NextResponse.json({ success: false, message: '当前密码错误' }, { status: 400 });
    }

    // 4. Update password
    const hashedNewPassword = await hashPassword(newPassword);
    await prisma.adminuser.update({
      where: { id: user.id },
      data: { password: hashedNewPassword }
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ success: false, message: '修改失败，请稍后重试' }, { status: 500 });
  }
}
