import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requirePermission } from '@/app/lib/rbac';

export async function POST(req: Request) {
  try {
    // Check permission
    try {
      await requirePermission('system:manage');
    } catch (e: any) {
      return NextResponse.json({ success: false, message: e.message }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const action = payload?.action as
      | 'clearAll'
      | 'revalidatePath'
      | 'revalidateTag'
      | 'toggleDevNoCache';

    if (action === 'revalidatePath') {
      const path = typeof payload?.path === 'string' ? payload.path : '/';
      const type = payload?.type === 'layout' ? 'layout' : 'page';
      revalidatePath(path, type);
      return NextResponse.json({ success: true, message: `路径已重新验证: ${path} (${type})` });
    }

    if (action === 'revalidateTag') {
      const tag = typeof payload?.tag === 'string' ? payload.tag : '';
      if (!tag) {
        return NextResponse.json({ success: false, message: '缺少 tag' }, { status: 400 });
      }
      (revalidateTag as any)(tag);
      return NextResponse.json({ success: true, message: `标签已失效: ${tag}` });
    }

    if (action === 'toggleDevNoCache') {
      const enable = Boolean(payload?.enable);
      const res = NextResponse.json({
        success: true,
        enabled: enable,
        message: enable ? '已开启开发跳过缓存' : '已关闭开发跳过缓存',
      });
      if (enable) {
        res.cookies.set('dev_nocache', '1', {
          path: '/',
          httpOnly: false,
          sameSite: 'lax',
          maxAge: 60 * 60 * 24 * 7,
        });
      } else {
        res.cookies.set('dev_nocache', '', { path: '/', maxAge: 0, sameSite: 'lax' });
      }
      return res;
    }

    // 默认：深度清除缓存（布局与页面）
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, message: '深度缓存清理成功' });
  } catch (error) {
    console.error('Cache clear failed:', error);
    return NextResponse.json({ success: false, message: '缓存清理失败' }, { status: 500 });
  }
}
