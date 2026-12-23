import { prisma } from './prisma';
import { verifyToken } from './jwt';
import { cookies } from 'next/headers';
import { isInstalled } from './is-installed';

export async function checkPermission(permissionCode: string) {
  if (!isInstalled()) return false;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) return false;

    const payload = await verifyToken(token);
    if (!payload || !payload.username) return false;

    // 1. Check if it's the super admin (env-based fallback)
    const adminUsername = process.env.ADMIN_USERNAME?.trim() ||
      (process.env.NODE_ENV === 'production' ? null : 'admin');
    if (adminUsername && payload.username === adminUsername) return true;

    // 2. Check AdminUser and their role's permissions
    const user = await prisma.adminuser.findUnique({
      where: { username: payload.username as string },
      include: {
        adminrole: {
          include: {
            adminpermission: true
          }
        }
      }
    });

    if (!user || !user.adminrole) return false;

    // Super Admin role name check (optional but good for safety)
    if (user.adminrole.name === '超级管理员') return true;

    return user.adminrole.adminpermission.some(p => p.code === permissionCode);
  } catch (error) {
    console.error('Permission check error:', error);
    return false;
  }
}

export async function requirePermission(permissionCode: string) {
  const hasPermission = await checkPermission(permissionCode);
  if (!hasPermission) {
    throw new Error('Forbidden: Insufficient permissions');
  }
}
