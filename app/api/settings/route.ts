import { NextResponse } from 'next/server';
import { getSettings, updateSettings } from '@/app/lib/settings';
import { Prisma } from '@prisma/client';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { verifyToken } from '@/app/lib/jwt';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSettings(true);
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (token && await verifyToken(token)) {
      return NextResponse.json(settings);
    }
    return NextResponse.json({
      siteName: settings.siteName,
      siteUrl: settings.siteUrl,
      siteDomain: settings.siteDomain,
      siteDescription: settings.siteDescription,
      siteKeywords: settings.siteKeywords,
      author: settings.author,
      icp: settings.icp,
      footerText: settings.footerText,
      logo: settings.logo,
      ogImage: settings.ogImage,
      backgroundConfig: settings.backgroundConfig,
      handFlowEnabled: settings.handFlowEnabled
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token || !(await verifyToken(token))) {
      return NextResponse.json({ error: 'Unauthorized', requestId }, { status: 401 });
    }
    const data = await request.json();
    console.log('[API] Update Settings sections:', Object.keys(data));
    await updateSettings(data);
    return NextResponse.json({ success: true, requestId });
  } catch (error) {
    console.error(`[${requestId}] Update settings error:`, error);

    const isProd = process.env.NODE_ENV === 'production';
    const prisma =
      error instanceof Prisma.PrismaClientKnownRequestError
        ? { code: error.code, meta: error.meta }
        : error instanceof Prisma.PrismaClientInitializationError
          ? { code: error.errorCode }
          : undefined;

    return NextResponse.json(
      {
        error: 'Failed to update settings',
        requestId,
        prisma,
        detail: isProd ? undefined : (error as any)?.message
      },
      { status: 500 }
    );
  }
}
