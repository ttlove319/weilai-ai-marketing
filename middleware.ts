import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from './app/lib/jwt';
import { UPDATE_PATH_REDIRECTS } from './app/lib/update-redirects';
import { GALLERY_PATH_REDIRECTS } from './app/lib/gallery-redirects';

function authCookie(token: string) {
  return {
    name: 'auth_token',
    value: token,
    httpOnly: true,
    secure: true,
    maxAge: 60 * 60 * 24,
    path: '/',
    domain: '.weilai.wang',
    sameSite: 'lax' as const,
  };
}

function withCsNoStore(res: NextResponse) {
  // cs-m-no-store: Feishu WebView must not keep a stale /cs/m document.
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.headers.set('Pragma', 'no-cache');
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (/^\/(?:hot|updates|thoughts|gallery)\/[^/]+$/.test(pathname)) {
    try {
      const lookup = new URL('/api/content-redirect', request.url);
      lookup.searchParams.set('path', pathname);
      const response = await fetch(lookup, { cache: 'no-store', headers: { 'x-redirect-lookup': '1' } });
      if (response.ok) {
        const { target } = await response.json() as { target?: string | null };
        if (target?.startsWith('/') && !target.startsWith('//')) return NextResponse.redirect(new URL(target, request.url), 301);
      } else if (UPDATE_PATH_REDIRECTS[pathname] || GALLERY_PATH_REDIRECTS[pathname]) {
        const fallback = UPDATE_PATH_REDIRECTS[pathname] || GALLERY_PATH_REDIRECTS[pathname];
        return NextResponse.redirect(new URL(fallback, request.url), 301);
      }
    } catch (error) {
      console.warn('[content-redirect] runtime lookup failed', error);
      const fallback = UPDATE_PATH_REDIRECTS[pathname] || GALLERY_PATH_REDIRECTS[pathname];
      if (fallback) return NextResponse.redirect(new URL(fallback, request.url), 301);
    }
  }
  if (pathname === '/.well-known/llms.txt') {
    return NextResponse.redirect(new URL('/llms.txt', request.url), 308);
  }
  if (pathname === '/services') {
    return NextResponse.redirect(new URL('/gallery', request.url), 308);
  }

  const isAdminPage = pathname.startsWith('/admin');
  const isAdminApi =
    pathname.startsWith('/api/admin') ||
    pathname.startsWith('/api/crawler') ||
    (pathname.startsWith('/api/settings') && request.method !== 'GET') ||
    pathname === '/api/auth/change-password';

  if (isAdminApi && process.env.NODE_ENV !== 'production') {
    const bypassHeader = request.headers.get('x-setup-bypass');
    const bypassKey = process.env.SETTINGS_BYPASS_KEY || 'dev-bypass';
    if (bypassHeader && bypassHeader === bypassKey) {
      return NextResponse.next();
    }
  }

  if (pathname.startsWith('/cs/g/')) {
    return withCsNoStore(NextResponse.next());
  }

  // Public session bootstrap for Feishu bridge
  if (pathname === '/api/auth/cs-session' || pathname === '/api/auth/cs-session/') {
    return NextResponse.next();
  }

  // Feishu mobile reply page: auth via cookie or one-shot ?h=
  const isCsMobile = pathname.startsWith('/cs/m/');
  if (isCsMobile) {
    const handoff = request.nextUrl.searchParams.get('h') || '';
    if (handoff) {
      const handoffPayload = await verifyToken(handoff);
      if (handoffPayload && (handoffPayload as any).via === 'cs_feishu_magic') {
        const clean = request.nextUrl.clone();
        clean.searchParams.delete('h');
        const response = NextResponse.rewrite(clean);
        response.cookies.set(authCookie(handoff));
        return withCsNoStore(response);
      }
    }
    const authToken = request.cookies.get('auth_token')?.value;
    if (!authToken) {
      return withCsNoStore(NextResponse.redirect(new URL('/admin/login', request.url)));
    }
    const payload = await verifyToken(authToken);
    if (!payload) {
      const response = NextResponse.redirect(new URL('/admin/login', request.url));
      response.cookies.delete('auth_token');
      return withCsNoStore(response);
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-pathname', pathname);
    return withCsNoStore(NextResponse.next({ request: { headers: requestHeaders } }));
  }

  if (isAdminPage || isAdminApi) {
    if (
      pathname === '/admin/login' ||
      pathname === '/admin/login/' ||
      pathname === '/api/auth/login' ||
      pathname === '/api/auth/login/' ||
      pathname === '/api/auth/cs-magic' ||
      pathname === '/api/auth/cs-magic/'
    ) {
      return NextResponse.next();
    }

    // Feishu handoff ?h=<jwt>: allow this document request and attach Lax cookie.
    const handoff = request.nextUrl.searchParams.get('h') || '';
    if (handoff && isAdminPage && pathname.startsWith('/admin/customer-service/')) {
      const handoffPayload = await verifyToken(handoff);
      if (handoffPayload && (handoffPayload as any).via === 'cs_feishu_magic') {
        const clean = request.nextUrl.clone();
        clean.searchParams.delete('h');
        // Rewrite keeps auth on this request; Set-Cookie for subsequent navigations.
        const response = NextResponse.rewrite(clean);
        response.cookies.set(authCookie(handoff));
        return response;
      }
    }

    const authToken = request.cookies.get('auth_token')?.value;

    if (!authToken) {
      if (isAdminApi) {
        return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    const payload = await verifyToken(authToken);
    if (!payload) {
      if (isAdminApi) {
        return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
      }
      const response = NextResponse.redirect(new URL('/admin/login', request.url));
      response.cookies.delete('auth_token');
      return response;
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
