import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

const ALLOWED_PATH = /^\/(hot|updates|thoughts|gallery)\/[a-zA-Z0-9_-]+\/?$/;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const path = String(body?.path || '').replace(/\/+$/, '');
    if (!ALLOWED_PATH.test(path)) {
      return NextResponse.json({ error: 'Invalid article path' }, { status: 400 });
    }

    const forwardedFor = request.headers.get('x-forwarded-for');
    const ip = forwardedFor?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip')
      || 'miniprogram';

    await prisma.visitor.create({
      data: {
        ip,
        userAgent: request.headers.get('user-agent'),
        referer: 'wechat-miniprogram',
        path,
        location: null,
      },
    });

    const views = await prisma.visitor.count({
      where: { OR: [{ path }, { path: `${path}/` }] },
    });

    return NextResponse.json({ views }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Record article view failed:', error);
    return NextResponse.json({ error: 'Failed to record view' }, { status: 500 });
  }
}
