import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { signToken, verifyToken } from '@/app/lib/jwt';
import { markCsMagicUsed, verifyCsMagicToken } from '@/lib/csMagicLink';

const SITE_ORIGIN = 'https://www.weilai.wang';

function cookieOpts() {
  return {
    httpOnly: true,
    secure: true,
    maxAge: 60 * 60 * 24,
    path: '/',
    domain: '.weilai.wang',
    sameSite: 'lax' as const,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({} as any));
    const code = String(body?.code || '').trim();
    const rawToken = String(body?.token || '').trim();

    let authToken = '';
    let conversationId = '';

    if (code) {
      const magic = await verifyCsMagicToken(code);
      if (!magic) {
        return NextResponse.json({ ok: false, error: 'invalid_code' }, { status: 401 });
      }
      const conversation = await prisma.conversation.findUnique({
        where: { id: magic.conversationId },
        select: { id: true },
      });
      if (!conversation) {
        return NextResponse.json({ ok: false, error: 'no_conversation' }, { status: 404 });
      }
      let admin = await prisma.adminuser.findUnique({
        where: { username: magic.adminUsername },
        include: { adminrole: true },
      });
      if (!admin || admin.status !== 'active') {
        admin = await prisma.adminuser.findFirst({
          where: { status: 'active' },
          include: { adminrole: true },
          orderBy: { createdAt: 'asc' },
        });
      }
      if (!admin) {
        return NextResponse.json({ ok: false, error: 'no_admin' }, { status: 500 });
      }
      authToken = await signToken({
        id: admin.id,
        username: admin.username,
        role: admin.adminrole?.name,
        via: 'cs_feishu_magic',
      });
      conversationId = conversation.id;
      markCsMagicUsed(magic.code, conversation.id);
    } else if (rawToken) {
      const payload = await verifyToken(rawToken);
      if (!payload || (payload as any).via !== 'cs_feishu_magic') {
        return NextResponse.json({ ok: false, error: 'invalid_token' }, { status: 401 });
      }
      authToken = rawToken;
      conversationId = String(body?.conversationId || '');
    } else {
      return NextResponse.json({ ok: false, error: 'missing' }, { status: 400 });
    }

    const dest = conversationId
      ? `${SITE_ORIGIN}/cs/m/${conversationId}`
      : `${SITE_ORIGIN}/cs/m`;

    const response = NextResponse.json({ ok: true, dest, token: authToken });
    response.cookies.set('auth_token', authToken, cookieOpts());
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('[cs-session] failed:', error);
    return NextResponse.json({ ok: false, error: 'server' }, { status: 500 });
  }
}
