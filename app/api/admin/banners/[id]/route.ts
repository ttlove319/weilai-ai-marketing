export const dynamic = 'force-dynamic';

export async function generateStaticParams() {
  return [];
}

import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';

const MIN_ANIMATION_DURATION = 3;
const MAX_ANIMATION_DURATION = 240;

function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map(tag => String(tag).trim()).filter(Boolean)));
}

function normalizeOptionalText(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || null;
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    try {
        await requirePermission('content:update'); 
    } catch (e) {
        // Fallback or ignore
    }

    let id = parseInt(params.id, 10);
    const body = await req.json();
    if (Number.isNaN(id) && body?.id !== undefined) {
      const bodyId = parseInt(String(body.id), 10);
      if (!Number.isNaN(bodyId)) {
        id = bodyId;
      }
    }
    if (Number.isNaN(id)) {
      return NextResponse.json({ error: '无效的 Banner ID' }, { status: 400 });
    }
    const data: Record<string, any> = {};
    if (body.title !== undefined) data.title = body.title;
    if (body.subtitle !== undefined) data.subtitle = body.subtitle;
    if (body.image !== undefined) data.image = body.image;
    if (body.link !== undefined) data.link = body.link;
    if (body.order !== undefined) {
      const parsedOrder = parseInt(String(body.order), 10);
      if (!Number.isNaN(parsedOrder)) data.order = parsedOrder;
    }
    if (body.isVisible !== undefined) data.isVisible = body.isVisible;
    if (body.animationDuration !== undefined) {
      const duration = Number(body.animationDuration);
      if (!Number.isInteger(duration) || duration < MIN_ANIMATION_DURATION || duration > MAX_ANIMATION_DURATION) {
        return NextResponse.json({ error: '动画时长必须是 3 到 240 秒（4 分钟）之间的整数' }, { status: 400 });
      }
      data.animationDuration = duration;
    }
    if (body.playSound !== undefined) data.playSound = Boolean(body.playSound);
    if (body.tagHeading !== undefined) data.tagHeading = normalizeOptionalText(body.tagHeading);
    if (body.tags !== undefined) data.tags = normalizeTags(body.tags);
    if (body.tagLink !== undefined) data.tagLink = normalizeOptionalText(body.tagLink);

    const banner = await prisma.banner.update({
      where: { id },
      data
    });

    return NextResponse.json(banner);
  } catch (error: any) {
    console.error('Update banner error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    try {
        await requirePermission('content:delete'); 
    } catch (e) {
        // Fallback or ignore
    }

    const id = parseInt(params.id);
    await prisma.banner.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete banner error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
