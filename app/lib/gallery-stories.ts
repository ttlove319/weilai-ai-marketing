import { copyFile, mkdir, readFile, rename, writeFile } from 'fs/promises';
import path from 'path';

export type GalleryStoryRecord = {
  id: number;
  externalId?: string;
  source?: string;
  redirectTo?: string;
  title: string;
  description: string;
  content?: string;
  altText: string;
  highlights: string[];
  image: string;
  miniProgramImage?: string;
  order: number;
  isVisible: boolean;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
};

// The standalone server changes its working directory to .next/standalone.
// Keep editable content outside that generated tree so a rebuild cannot replace it.
const runtimeRoot = process.cwd().endsWith(path.join('.next', 'standalone'))
  ? path.resolve(process.cwd(), '..', '..')
  : process.cwd();
const dataFile = path.join(runtimeRoot, 'data', 'product-gallery.json');

export async function readGalleryStories(): Promise<GalleryStoryRecord[]> {
  try {
    const raw = await readFile(dataFile, 'utf8');
    const items = JSON.parse(raw);
    return Array.isArray(items)
      ? items
          .map((item): GalleryStoryRecord => ({ ...item, isPinned: item.isPinned !== false }))
          .sort((a, b) => {
            const timeDiff = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            return timeDiff || b.id - a.id;
          })
      : [];
  } catch (error: any) {
    if (error?.code === 'ENOENT') return [];
    throw error;
  }
}

export async function writeGalleryStories(items: GalleryStoryRecord[]) {
  await mkdir(path.dirname(dataFile), { recursive: true });
  const tempFile = `${dataFile}.tmp`;
  try {
    await copyFile(dataFile, `${dataFile}.backup`);
  } catch (error: any) {
    if (error?.code !== 'ENOENT') throw error;
  }
  await writeFile(tempFile, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
  await rename(tempFile, dataFile);
}

export function normalizeGalleryStory(input: any, previous?: GalleryStoryRecord): GalleryStoryRecord {
  const now = new Date().toISOString();
  const highlights = Array.isArray(input.highlights)
    ? input.highlights
    : String(input.highlights || '').split(/[，,#\s]+/);
  return {
    id: previous?.id || Number(input.id) || 0,
    externalId: String(input.externalId ?? previous?.externalId ?? '').trim() || undefined,
    source: String(input.source ?? previous?.source ?? '').trim() || undefined,
    // Redirects are migration-controlled. Publishing/admin updates preserve them
    // but cannot create or replace them through ordinary story payloads.
    redirectTo: previous?.redirectTo,
    title: String(input.title || '').trim(),
    description: String(input.description || '').trim(),
    content: String(input.content ?? previous?.content ?? '').trim(),
    altText: String(input.altText || input.title || '').trim(),
    highlights: highlights.map((item: any) => String(item).trim()).filter(Boolean).slice(0, 8),
    image: String(input.image || '').trim(),
    miniProgramImage: String(input.miniProgramImage ?? previous?.miniProgramImage ?? '').trim(),
    order: Number.isFinite(Number(input.order)) ? Number(input.order) : previous?.order || 0,
    isVisible: input.isVisible === undefined ? previous?.isVisible ?? true : Boolean(input.isVisible),
    // Existing records were all carousel items. Keep them pinned when this
    // field is first introduced, while new publishing also defaults to pinned.
    isPinned: input.isPinned === undefined ? previous?.isPinned ?? true : Boolean(input.isPinned),
    createdAt: previous?.createdAt || now,
    updatedAt: now,
  };
}

export function validateGalleryStory(item: GalleryStoryRecord) {
  if (!item.title) return '标题不能为空';
  if (!item.description) return '摘要不能为空';
  if (!item.image) return '图片不能为空';
  return null;
}
