import { NextRequest } from 'next/server';
import { getAppUser, hasAppPermission } from '@/app/lib/app-auth';

export async function requireAppGalleryCreate(req: NextRequest) {
  const user = await getAppUser(req);
  if (!user) return { user: null, status: 401, error: '请先登录' } as const;
  if (!hasAppPermission(user, 'content:create')) {
    return { user: null, status: 403, error: '无新增图文动态权限' } as const;
  }
  return { user, status: 200, error: '' } as const;
}
