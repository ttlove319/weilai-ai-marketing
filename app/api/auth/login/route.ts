import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hashPassword, verifyPassword } from '@/app/lib/auth';
import { signToken } from '@/app/lib/jwt';
import { loginSchema } from '@/app/lib/validations';
import {
  clearLoginFailures,
  getLoginLockout,
  rateLimit,
  recordLoginFailure,
} from '@/app/lib/rate-limit';

const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24;
const INVALID_CREDENTIALS = 'Invalid credentials';

function tooManyAttempts(retryAfter: number | undefined) {
  return NextResponse.json(
    { success: false, message: 'Too many login attempts. Please try again later.' },
    { status: 429, headers: { 'Retry-After': String(retryAfter || 60) } },
  );
}

function failedLogin(request: NextRequest, username: string) {
  const failure = recordLoginFailure(request, username);
  if (!failure.success) return tooManyAttempts(failure.retryAfter);

  return NextResponse.json(
    { success: false, message: INVALID_CREDENTIALS },
    { status: 401 },
  );
}

async function completeLogin(request: NextRequest, username: string, token: string) {
  clearLoginFailures(request, username);
  const cookieStore = await cookies();
  cookieStore.set('auth_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: AUTH_COOKIE_MAX_AGE,
    path: '/',
    sameSite: 'lax',
  });

  return NextResponse.json({ success: true });
}

export async function POST(request: NextRequest) {
  try {
    const limiter = rateLimit(request, {
      scope: 'admin-login-minute',
      limit: 5,
      windowMs: 60 * 1000,
    });
    if (!limiter.success) return tooManyAttempts(limiter.retryAfter);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return failedLogin(request, '');
    }

    const result = loginSchema.safeParse(body);
    if (!result.success) {
      const attemptedUsername = typeof (body as { username?: unknown })?.username === 'string'
        ? (body as { username: string }).username
        : '';
      return failedLogin(request, attemptedUsername);
    }

    const { username, password } = result.data;
    const lockout = getLoginLockout(request, username);
    if (!lockout.success) return tooManyAttempts(lockout.retryAfter);

    const dbUser = await prisma.adminuser.findUnique({
      where: { username },
      include: { adminrole: true },
    });

    if (dbUser) {
      const isValid = await verifyPassword(password, dbUser.password);
      if (!isValid || dbUser.status !== 'active') {
        return failedLogin(request, username);
      }

      const token = await signToken({
        id: dbUser.id,
        username: dbUser.username,
        role: dbUser.adminrole?.name,
      });
      return completeLogin(request, username, token);
    }

    // Legacy settings-based authentication is retained only for an explicitly
    // configured admin username. Production never invents bootstrap credentials.
    const isProduction = process.env.NODE_ENV === 'production';
    const adminUsername = process.env.ADMIN_USERNAME?.trim() || (isProduction ? null : 'admin');
    const settings = await prisma.settings.findFirst();

    if (!settings) {
      if (!isProduction) {
        const developmentPassword = process.env.ADMIN_PASSWORD || 'admin123';
        if (username === adminUsername && password === developmentPassword) {
          const hashedPassword = await hashPassword(password);
          await prisma.settings.create({
            data: {
              siteName: 'My AI Site',
              siteDescription: 'Welcome',
              siteKeywords: 'ai',
              author: 'Admin',
              adminPassword: hashedPassword,
            },
          });
          const token = await signToken({ username });
          return completeLogin(request, username, token);
        }
      }
      return failedLogin(request, username);
    }

    const currentAdminPassword = settings.adminPassword;
    if (!adminUsername || !currentAdminPassword) {
      return failedLogin(request, username);
    }

    const isValid = await verifyPassword(password, currentAdminPassword);
    if (!isValid || username !== adminUsername) {
      return failedLogin(request, username);
    }

    if (!currentAdminPassword.startsWith('$2')) {
      const newHash = await hashPassword(password);
      await prisma.settings.update({
        where: { id: settings.id },
        data: { adminPassword: newHash },
      });
    }

    const token = await signToken({ username });
    return completeLogin(request, username, token);
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to sign in' },
      { status: 500 },
    );
  }
}
