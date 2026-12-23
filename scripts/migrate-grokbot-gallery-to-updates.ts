/**
 * Move exactly seven approved GrokBot soft articles from /gallery to /updates.
 *
 * Default (dry-run): npx tsx scripts/migrate-grokbot-gallery-to-updates.ts
 * Apply:             npx tsx scripts/migrate-grokbot-gallery-to-updates.ts --apply
 *
 * Run the database migration that adds update.externalId before --apply.
 * This script intentionally validates every allowlisted source record before
 * connecting to Prisma or writing anything. Never run it against a stale copy
 * of data/product-gallery.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import type { GalleryStoryRecord } from '../app/lib/gallery-stories';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

type MigrationSpec = { id: number; externalId: string };
type MigratedPair = { galleryId: number; updateId: number; title: string; externalId: string };

const MIGRATIONS: readonly MigrationSpec[] = [
  { id: 40, externalId: 'grok-2026-11-18-erp-three-mistakes' },
  { id: 38, externalId: 'grok-2026-11-17-cs-three-mistakes' },
  { id: 36, externalId: 'grok-2026-11-12-geo-doubao-wrong-contact' },
  { id: 34, externalId: 'grok-2026-11-12-ai-digital-dividend' },
  { id: 32, externalId: 'grok-soft-ai-five-modes-20261031' },
  { id: 31, externalId: 'grok-next2-kb-private-20261031' },
  { id: 30, externalId: 'grok-soft-ai-workflow-20261031' },
];
const ALLOWED_IDS = new Set(MIGRATIONS.map(({ id }) => id));
const APPLY = process.argv.includes('--apply');
const unexpectedArgs = process.argv.slice(2).filter((arg) => arg !== '--apply');
if (unexpectedArgs.length) throw new Error(`不支持的参数：${unexpectedArgs.join(', ')}`);

const runtimeRoot = process.cwd().endsWith(path.join('.next', 'standalone'))
  ? path.resolve(process.cwd(), '..', '..')
  : process.cwd();
const galleryFile = path.join(runtimeRoot, 'data', 'product-gallery.json');
const redirectFile = path.join(runtimeRoot, 'app', 'lib', 'gallery-path-redirects.json');

function loadGalleryFile(): GalleryStoryRecord[] {
  if (!fs.existsSync(galleryFile)) throw new Error(`Gallery 数据文件不存在：${galleryFile}`);
  const raw = JSON.parse(fs.readFileSync(galleryFile, 'utf8')) as unknown;
  if (!Array.isArray(raw)) throw new Error('Gallery 数据文件必须是数组');
  return raw as GalleryStoryRecord[];
}

function validateSources(stories: GalleryStoryRecord[]) {
  const byId = new Map(stories.map((story) => [story.id, story]));
  for (const spec of MIGRATIONS) {
    const story = byId.get(spec.id);
    if (!story) throw new Error(`中止：缺少 /gallery/${spec.id}，当前数据文件不是已核实的生产副本`);
    if (story.source !== 'grokbot') throw new Error(`中止：/gallery/${spec.id} source 不是 grokbot`);
    if (story.externalId !== spec.externalId) {
      throw new Error(`中止：/gallery/${spec.id} externalId 不匹配`);
    }
    if (!story.title?.trim() || !story.description?.trim() || !story.content?.trim() || !story.image?.trim()) {
      throw new Error(`中止：/gallery/${spec.id} 缺少标题、摘要、正文或 PC 封面`);
    }
    if (!/^\d{4}-\d{2}-\d{2}/.test(story.createdAt || '')) {
      throw new Error(`中止：/gallery/${spec.id} createdAt 无法映射为日期`);
    }
  }
  return byId;
}

function tagsFor(story: GalleryStoryRecord) {
  return Array.isArray(story.highlights) ? JSON.stringify(story.highlights) : null;
}

function printPairs(pairs: MigratedPair[], label: string) {
  console.log(`\n${label}`);
  console.table(pairs.map((pair) => ({
    oldUrl: `https://www.weilai.wang/gallery/${pair.galleryId}`,
    newUrl: `https://www.weilai.wang/updates/${pair.updateId}`,
    externalId: pair.externalId,
    title: pair.title,
  })));
}

function atomicWriteJson(file: string, value: unknown) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = `${file}.backup.${stamp}`;
  const temp = `${file}.tmp-${process.pid}`;
  fs.copyFileSync(file, backup);
  fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  fs.renameSync(temp, file);
  console.log(`已写入：${file}`);
  console.log(`备份：${backup}`);
}

async function main() {
  const stories = loadGalleryFile();
  const byId = validateSources(stories);
  console.log(`已严格校验 ${MIGRATIONS.length} 篇白名单文章；其他 Gallery ID 不在处理范围。`);
  console.log(`模式：${APPLY ? 'APPLY（将写库和文件）' : 'DRY-RUN（不会写库或文件）'}`);

  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const existing = await prisma.update.findMany({
      where: { externalId: { in: MIGRATIONS.map(({ externalId }) => externalId) } },
    });
    const existingByExternalId = new Map(existing.map((item) => [item.externalId, item]));

    if (!APPLY) {
      console.table(MIGRATIONS.map((spec) => {
        const story = byId.get(spec.id)!;
        const found = existingByExternalId.get(spec.externalId);
        return {
          galleryId: spec.id,
          action: found ? `reuse update ${found.id}` : 'create update',
          externalId: spec.externalId,
          pinnedNow: story.isPinned === true,
          title: story.title,
        };
      }));
      console.log('\nDRY-RUN 完成：没有写数据库、Gallery JSON 或重定向映射。');
      return;
    }

    const pairs = await prisma.$transaction(async (tx) => {
      const migrated: MigratedPair[] = [];
      for (const spec of MIGRATIONS) {
        const story = byId.get(spec.id)!;
        const found = await tx.update.findUnique({ where: { externalId: spec.externalId } });
        const item = found
          ? await tx.update.update({
              where: { externalId: spec.externalId },
              data: {
                title: found.title?.trim() ? undefined : story.title,
                content: found.content?.trim() ? undefined : story.description,
                body: found.body?.trim() ? undefined : story.content,
                coverImage: found.coverImage?.trim() ? undefined : story.image,
                miniProgramImage: found.miniProgramImage?.trim() ? undefined : (story.miniProgramImage || null),
                tags: found.tags?.trim() ? undefined : tagsFor(story),
                date: found.date?.trim() ? undefined : story.createdAt.slice(0, 10),
                type: found.type?.trim() ? undefined : 'blue',
                isSticky: false,
              },
            })
          : await tx.update.create({
              data: {
                externalId: spec.externalId,
                title: story.title,
                content: story.description,
                body: story.content,
                coverImage: story.image,
                miniProgramImage: story.miniProgramImage || null,
                tags: tagsFor(story),
                date: story.createdAt.slice(0, 10),
                type: 'blue',
                isSticky: false,
              },
            });
        migrated.push({ galleryId: story.id, updateId: item.id, title: item.title || story.title, externalId: spec.externalId });
        await tx.contentredirect.upsert({
          where: { sourcePath: `/gallery/${story.id}` },
          update: { targetPath: `/updates/${item.id}` },
          create: { sourcePath: `/gallery/${story.id}`, targetPath: `/updates/${item.id}` },
        });
      }
      return migrated;
    });

    const pairByGalleryId = new Map(pairs.map((pair) => [pair.galleryId, pair]));
    const nextStories = stories.map((story) => {
      if (!ALLOWED_IDS.has(story.id)) return story;
      const pair = pairByGalleryId.get(story.id);
      if (!pair) throw new Error(`内部错误：/gallery/${story.id} 没有对应 update`);
      return { ...story, isVisible: false, isPinned: false, redirectTo: `/updates/${pair.updateId}` };
    });
    stories.forEach((story, index) => {
      if (!ALLOWED_IDS.has(story.id) && JSON.stringify(story) !== JSON.stringify(nextStories[index])) {
        throw new Error(`安全检查失败：脚本试图修改非白名单 /gallery/${story.id}`);
      }
    });

    const currentRedirects = fs.existsSync(redirectFile)
      ? JSON.parse(fs.readFileSync(redirectFile, 'utf8')) as Record<string, string>
      : {};
    for (const pair of pairs) currentRedirects[`/gallery/${pair.galleryId}`] = `/updates/${pair.updateId}`;

    atomicWriteJson(galleryFile, nextStories);
    atomicWriteJson(redirectFile, currentRedirects);

    const { submitIndexNow } = await import('../app/lib/index-now');
    for (const pair of pairs) await submitIndexNow(`https://www.weilai.wang/updates/${pair.updateId}`);
    printPairs(pairs, '迁移完成：新旧 URL 对照');
    console.log('/gallery/32 已设置 isVisible=false、isPinned=false，将从首页“服务与案例”轮播下架。');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
