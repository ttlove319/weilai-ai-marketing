import 'server-only';

import { NextRequest, NextResponse } from 'next/server';
import { getAppUser } from '@/app/lib/app-auth';
import { verifyToken } from '@/app/lib/jwt';
import { rateLimit } from '@/app/lib/rate-limit';

type LimitRule = { limit: number; windowMs: number; name: string };

export type PaidApiAccess = {
  kind: 'app-user' | 'admin-cookie' | 'public-web' | 'legacy-android';
  isAdmin: boolean;
  userId?: number;
};

type GuardOptions = {
  scope: string;
  allowPublicWeb?: boolean;
  allowLegacyAndroidUntil?: string;
  authenticatedLimits?: LimitRule[];
  publicLimits?: LimitRule[];
};

const PUBLIC_WEB_HOSTS = new Set(['weilai.wang', 'www.weilai.wang']);
const WECHAT_APP_ID = 'wx19ce005cb8604abc';

function requestIp(request: NextRequest) {
  return request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
    'unknown-ip';
}

export function isAllowedPublicSource(request: NextRequest) {
  const candidates = [request.headers.get('origin'), request.headers.get('referer')].filter(Boolean) as string[];
  return candidates.some(value => {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' && process.env.NODE_ENV === 'production') return false;
      if (PUBLIC_WEB_HOSTS.has(url.hostname)) return true;
      if (url.hostname === 'servicewechat.com') {
        return url.pathname === `/${WECHAT_APP_ID}` || url.pathname.startsWith(`/${WECHAT_APP_ID}/`);
      }
      return process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname);
    } catch {
      return false;
    }
  });
}

function limitedResponse(retryAfter?: number) {
  return NextResponse.json(
    { error: '请求过于频繁，请稍后重试' },
    { status: 429, headers: { 'Retry-After': String(retryAfter || 1) } },
  );
}

export async function guardPaidApi(
  request: NextRequest,
  options: GuardOptions,
): Promise<{ access: PaidApiAccess; response?: never } | { access?: never; response: NextResponse }> {
  let access: PaidApiAccess | null = null;
  const authorization = request.headers.get('authorization')?.trim() || '';

  if (/^Bearer\s+/i.test(authorization)) {
    const user = await getAppUser(request);
    if (user) {
      access = { kind: 'app-user', isAdmin: user.isAdmin, userId: user.id };
    }
  }

  if (!access) {
    const cookieToken = request.cookies.get('auth_token')?.value;
    if (cookieToken && await verifyToken(cookieToken)) {
      access = { kind: 'admin-cookie', isAdmin: true };
    }
  }

  if (!access && options.allowPublicWeb && isAllowedPublicSource(request)) {
    access = { kind: 'public-web', isAdmin: false };
  }

  if (!access && options.allowLegacyAndroidUntil) {
    const deadline = Date.parse(options.allowLegacyAndroidUntil);
    const userAgent = request.headers.get('user-agent') || '';
    if (Number.isFinite(deadline) && Date.now() <= deadline && /^okhttp\/4\./i.test(userAgent)) {
      access = { kind: 'legacy-android', isAdmin: false };
    }
  }

  if (!access) {
    console.warn('[Paid API Guard] rejected', {
      scope: options.scope,
      ip: requestIp(request),
      path: request.nextUrl.pathname,
    });
    return { response: NextResponse.json({ error: '请先登录或从受信任客户端访问' }, { status: 401 }) };
  }

  const rules = access.kind === 'public-web' || access.kind === 'legacy-android'
    ? (options.publicLimits || [])
    : (options.authenticatedLimits || options.publicLimits || []);

  for (const rule of rules) {
    const result = rateLimit(request, {
      scope: `${options.scope}-${access.kind}-${rule.name}`,
      limit: rule.limit,
      windowMs: rule.windowMs,
    });
    if (!result.success) return { response: limitedResponse(result.retryAfter) };
  }

  console.info('[Paid API Audit]', {
    scope: options.scope,
    access: access.kind,
    userId: access.userId,
    ip: requestIp(request),
    path: request.nextUrl.pathname,
  });
  return { access };
}
