import { NextRequest } from 'next/server';
import { verifyToken } from '@/app/lib/jwt';
import { prisma } from '@/app/lib/prisma';

export async function getAppUser(req: NextRequest) {
  const authorization = req.headers.get('Authorization')?.trim() || '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  
  if (!token) return null;

  const payload = await verifyToken(token) as any;
  if (!payload || !payload.id) return null;

  // Always look up in AppUser table
  // Note: Admin users logging in via app/auth/login will have an auto-created AppUser record
  // so we can use standard relationship features (posts, history, etc.)
  let user = await prisma.appuser.findUnique({
    where: { id: Number(payload.id) },
    include: {
      adminrole: {
        include: { adminpermission: true }
      }
    }
  });

  // Some Android sessions were issued before admin login created a matching
  // AppUser. Their `id` points at AdminUser, while the signed username is still
  // correct. Resolve that legacy token to the current AppUser by username.
  if (!user && typeof payload.username === 'string' && payload.username.trim()) {
    user = await prisma.appuser.findUnique({
      where: { username: payload.username.trim() },
      include: {
        adminrole: {
          include: { adminpermission: true }
        }
      }
    });
  }

  if (!user || user.status !== 'active') return null;

  // Never trust an admin role claim on its own. Tokens issued by older builds
  // (including the former mock-login token) must still map to a real, active
  // AdminUser before receiving any management privileges.
  const adminUser = await prisma.adminuser.findUnique({
    where: { username: user.username },
    include: {
      adminrole: {
        include: { adminpermission: true }
      }
    }
  });
  const assignedRole = user.adminrole;
  const isActiveAdmin = Boolean((adminUser && adminUser.status === 'active') || assignedRole);
  const superAdminUsername = process.env.ADMIN_USERNAME?.trim() ||
    (process.env.NODE_ENV === 'production' ? null : 'admin');
  const isSuperAdmin = isActiveAdmin && (
    user.username === superAdminUsername || adminUser?.adminrole?.name === '超级管理员' || assignedRole?.name === '超级管理员'
  );
  const effectiveRole = assignedRole || adminUser?.adminrole;
  const permissions = isActiveAdmin
    ? (effectiveRole?.adminpermission || []).map(permission => permission.code)
    : [];

  return {
    ...user,
    role: isActiveAdmin ? 'admin' : 'app_user',
    isAdmin: isActiveAdmin,
    isSuperAdmin,
    permissions
  };
}

export function hasAppPermission(user: Awaited<ReturnType<typeof getAppUser>>, ...codes: string[]) {
  if (!user || !user.isAdmin) return false;
  if (user.isSuperAdmin) return true;
  const permissions = new Set(user.permissions || []);
  return codes.some(code => permissions.has(code));
}
