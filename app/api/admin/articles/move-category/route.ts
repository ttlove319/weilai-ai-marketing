export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';
import { readGalleryStories, writeGalleryStories, type GalleryStoryRecord } from '@/app/lib/gallery-stories';
import { submitIndexNow } from '@/app/lib/index-now';

const categories = ['hot', 'updates', 'thoughts', 'gallery'] as const;
type Category = typeof categories[number];
type ArticleSnapshot = {
  title: string; summary: string; body: string; coverImage: string | null; miniProgramImage: string | null;
  tags: string | null; date: string; externalId: string | null;
};

const categoryPath = (category: Category, id: number | string) => `/${category === 'hot' ? 'hot' : category}/${id}`;
const validTarget = (value: unknown): value is Category => categories.includes(value as Category);
const dateOnly = (value: string | Date | null | undefined) => {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0, 10) : date.toISOString().slice(0, 10);
};
const parseHighlights = (tags: string | null) => {
  if (!tags) return [];
  try { const value = JSON.parse(tags); if (Array.isArray(value)) return value.map(String).filter(Boolean).slice(0, 8); } catch {}
  return tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 8);
};

export async function POST(request: Request) {
  try { await requirePermission('content:update'); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '无权修改分类' }, { status: 403 }); }

  const payload = await request.json().catch(() => null) as { sourceCategory?: unknown; targetCategory?: unknown; id?: unknown } | null;
  if (!payload || !validTarget(payload.sourceCategory) || !validTarget(payload.targetCategory)) {
    return NextResponse.json({ error: '来源分类或目标分类无效' }, { status: 400 });
  }
  if (payload.sourceCategory === payload.targetCategory) return NextResponse.json({ error: '目标分类不能与当前分类相同' }, { status: 400 });
  const id = Number(payload.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: '文章 ID 无效' }, { status: 400 });

  const sourceCategory = payload.sourceCategory;
  const targetCategory = payload.targetCategory;
  const originalGallery = await readGalleryStories();
  let nextGallery = originalGallery;
  let galleryWritten = false;

  try {
    const result = await prisma.$transaction(async (tx) => {
      let sourcePath = categoryPath(sourceCategory, id);
      let targetPathOverride: string | null = null;
      let sourceUserPostId: number | null = null;
      let source: ArticleSnapshot;

      if (sourceCategory === 'gallery') {
        const story = originalGallery.find((item) => item.id === id && item.isVisible);
        if (!story) throw new Error('来源文章不存在或已经移动');
        source = { title: story.title, summary: story.description, body: story.content || story.description, coverImage: story.image || null, miniProgramImage: story.miniProgramImage || null, tags: JSON.stringify(story.highlights || []), date: dateOnly(story.createdAt), externalId: story.externalId || null };
      } else if (sourceCategory === 'hot') {
        if (id > 100000) {
          const item = await tx.userpost.findFirst({ where: { id: id - 100000, status: 'published' } });
          if (!item) throw new Error('来源文章不存在或已经移动');
          sourceUserPostId = item.id;
          source = { title: item.title, summary: item.content.slice(0, 100), body: item.content, coverImage: item.coverImage, miniProgramImage: null, tags: null, date: dateOnly(item.createdAt), externalId: null };
        } else {
          const item = await tx.hotarticle.findFirst({ where: { id, status: 'published', redirectTo: null } });
          if (!item) throw new Error('来源文章不存在或已经移动');
          source = { title: item.title, summary: item.summary || '', body: item.content || item.summary || '', coverImage: item.coverImage, miniProgramImage: item.miniProgramImage, tags: item.tags, date: dateOnly(item.publishedAt || item.createdAt), externalId: item.externalId };
        }
      } else if (sourceCategory === 'thoughts') {
        if (id >= 200000) {
          const item = await tx.userpost.findFirst({ where: { id: id - 200000, status: 'published' } });
          if (!item) throw new Error('来源文章不存在或已经移动');
          sourceUserPostId = item.id;
          sourcePath = `/thoughts/post-${item.id}`;
          source = { title: item.title, summary: item.content.slice(0, 100), body: item.content, coverImage: item.coverImage, miniProgramImage: null, tags: null, date: dateOnly(item.createdAt), externalId: null };
        } else {
          const item = await tx.thought.findFirst({ where: { id, redirectTo: null } });
          if (!item) throw new Error('来源文章不存在或已经移动');
          sourcePath = `/thoughts/${item.slug}`;
          source = { title: item.title, summary: item.summary || '', body: item.content, coverImage: item.coverImage, miniProgramImage: item.miniProgramImage, tags: item.tags, date: item.date, externalId: item.externalId };
        }
      } else if (id >= 300000) {
        const item = await tx.userpost.findFirst({ where: { id: id - 300000, status: 'published' } });
        if (!item) throw new Error('来源文章不存在或已经移动');
        sourceUserPostId = item.id;
        source = { title: item.title, summary: item.content.slice(0, 100), body: item.content, coverImage: item.coverImage, miniProgramImage: null, tags: null, date: dateOnly(item.createdAt), externalId: null };
      } else {
        const item = await tx.update.findFirst({ where: { id, redirectTo: null } });
        if (!item) throw new Error('来源文章不存在或已经移动');
        source = { title: item.title || '未命名文章', summary: item.content, body: item.body || item.content, coverImage: item.coverImage, miniProgramImage: item.miniProgramImage, tags: item.tags, date: item.date, externalId: item.externalId };
      }

      let targetId: number;
      if (targetCategory === 'gallery') {
        if (!source.coverImage) throw new Error('移动到解决方案前必须先设置 PC 封面');
        const reusable = source.externalId ? originalGallery.find((item) => item.externalId === source.externalId) : undefined;
        const story: GalleryStoryRecord = {
          id: reusable?.id || originalGallery.reduce((max, item) => Math.max(max, item.id), 0) + 1,
          externalId: source.externalId || undefined, source: reusable?.source || 'admin-category-move',
          title: source.title, description: source.summary || source.body.slice(0, 300), content: source.body,
          altText: reusable?.altText || source.title, highlights: parseHighlights(source.tags), image: source.coverImage,
          miniProgramImage: source.miniProgramImage || reusable?.miniProgramImage || '', order: reusable?.order || originalGallery.length + 1,
          isVisible: true, isPinned: false, createdAt: reusable?.createdAt || `${source.date}T00:00:00.000Z`, updatedAt: new Date().toISOString(),
        };
        nextGallery = reusable ? originalGallery.map((item) => item.id === reusable.id ? story : item) : [...originalGallery, story];
        targetId = story.id;
      } else if (targetCategory === 'hot') {
        const reusable = source.externalId ? await tx.hotarticle.findUnique({ where: { externalId: source.externalId } }) : null;
        const data = { title: source.title, summary: source.summary, content: source.body, coverImage: source.coverImage, miniProgramImage: source.miniProgramImage, tags: source.tags, publishedAt: new Date(`${source.date}T00:00:00.000Z`), status: 'published', deletedAt: null, redirectTo: null, externalId: source.externalId, isSticky: false };
        const item = reusable ? await tx.hotarticle.update({ where: { id: reusable.id }, data }) : await tx.hotarticle.create({ data: { ...data, hash: createHash('sha256').update(`move:${sourcePath}:${Date.now()}`).digest('hex'), category: 'hot' } });
        targetId = item.id;
      } else if (targetCategory === 'thoughts') {
        const reusable = source.externalId ? await tx.thought.findUnique({ where: { externalId: source.externalId } }) : null;
        const data = { title: source.title, summary: source.summary, content: source.body, coverImage: source.coverImage, miniProgramImage: source.miniProgramImage, tags: source.tags, date: source.date, redirectTo: null, externalId: source.externalId, isSticky: false };
        const item = reusable ? await tx.thought.update({ where: { id: reusable.id }, data }) : await tx.thought.create({ data: { ...data, slug: `moved-${sourceCategory}-${id}-${Date.now()}` } });
        targetId = item.id;
        targetPathOverride = `/thoughts/${item.slug}`;
      } else {
        const reusable = source.externalId ? await tx.update.findUnique({ where: { externalId: source.externalId } }) : null;
        const data = { title: source.title, content: source.summary, body: source.body, coverImage: source.coverImage, miniProgramImage: source.miniProgramImage, tags: source.tags, date: source.date, type: 'blue', redirectTo: null, externalId: source.externalId, isSticky: false };
        const item = reusable ? await tx.update.update({ where: { id: reusable.id }, data }) : await tx.update.create({ data });
        targetId = item.id;
      }

      const targetPath = targetPathOverride || categoryPath(targetCategory, targetId);
      if (sourceCategory === 'gallery') {
        nextGallery = nextGallery.map((item) => item.id === id ? { ...item, isVisible: false, isPinned: false, redirectTo: targetPath } : item);
      } else if (sourceUserPostId) await tx.userpost.update({ where: { id: sourceUserPostId }, data: { status: 'redirected', isTop: false } });
      else if (sourceCategory === 'hot') await tx.hotarticle.update({ where: { id }, data: { status: 'redirected', isSticky: false, redirectTo: targetPath } });
      else if (sourceCategory === 'thoughts') await tx.thought.update({ where: { id }, data: { isSticky: false, redirectTo: targetPath } });
      else await tx.update.update({ where: { id }, data: { isSticky: false, redirectTo: targetPath } });

      await tx.contentredirect.deleteMany({ where: { sourcePath: targetPath } });
      await tx.contentredirect.upsert({ where: { sourcePath }, update: { targetPath }, create: { sourcePath, targetPath } });
      if (sourceCategory === 'gallery' || targetCategory === 'gallery') { await writeGalleryStories(nextGallery); galleryWritten = true; }
      return { sourcePath, targetPath, targetId, title: source.title };
    });

    await submitIndexNow(`https://www.weilai.wang${result.targetPath}`);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (galleryWritten) await writeGalleryStories(originalGallery).catch((restoreError) => console.error('[move-category] gallery rollback failed', restoreError));
    console.error('[move-category] failed', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : '修改分类失败' }, { status: 400 });
  }
}
