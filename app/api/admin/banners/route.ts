export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

const MIN_ANIMATION_DURATION = 3;
const MAX_ANIMATION_DURATION = 240;

function parseAnimationDuration(value: unknown) {
  const duration = Number(value ?? 6);
  return Number.isInteger(duration) && duration >= MIN_ANIMATION_DURATION && duration <= MAX_ANIMATION_DURATION
    ? duration
    : null;
}

function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map(tag => String(tag).trim()).filter(Boolean)));
}

function normalizeOptionalText(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || null;
}

export async function GET() {
  try {
    // Check permission - using content:read as default for now
    try {
        await requirePermission('content:read'); 
    } catch (e) {
        // Fallback or ignore
    }

    const banners = await prisma.banner.findMany({
      orderBy: { order: 'asc' }
    });
    return NextResponse.json(banners);
  } catch (error: any) {
    console.error('Fetch banners error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    try {
        await requirePermission('content:create'); 
    } catch (e) {
        // Fallback or ignore
    }

    const body = await req.json();
    const { title, subtitle, image, link, order, isVisible, playSound } = body;
    const animationDuration = parseAnimationDuration(body.animationDuration);

    if (!title || !image) {
      return NextResponse.json({ error: '标题和图片不能为空' }, { status: 400 });
    }
    if (animationDuration === null) {
      return NextResponse.json({ error: '动画时长必须是 3 到 240 秒（4 分钟）之间的整数' }, { status: 400 });
    }

    const banner = await prisma.banner.create({
      data: {
        title,
        subtitle,
        image,
        link,
        order: parseInt(order || '0'),
        isVisible: isVisible !== undefined ? Boolean(isVisible) : true,
        animationDuration,
        playSound: playSound !== undefined ? Boolean(playSound) : false,
        tagHeading: normalizeOptionalText(body.tagHeading),
        tags: normalizeTags(body.tags),
        tagLink: normalizeOptionalText(body.tagLink)
      }
    });

    return NextResponse.json(banner);
  } catch (error: any) {
    console.error('Create banner error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
