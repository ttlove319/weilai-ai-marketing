import { NextResponse } from 'next/server';
import { readdir, stat, unlink } from 'fs/promises';
import type { Dirent } from 'fs';
import path from 'path';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

async function getUsedImages() {
  const usedImages = new Set<string>();

  const addIfLocal = (url: string | null) => {
    if (url && typeof url === 'string' && url.includes('/uploads/')) {
        const parts = url.split('/uploads/');
        if (parts.length > 1) {
            const filename = parts[1].split(/[?#]/)[0];
            if (filename) usedImages.add(filename);
        }
    }
  };

  const extractFromHtml = (html: string | null) => {
    if (!html || typeof html !== 'string') return;
    const regex = /src=["']\/uploads\/([^"'\s]+)["']/g;
    let match;
    while ((match = regex.exec(html)) !== null) {
      const filename = match[1].split(/[?#]/)[0];
      if (filename) usedImages.add(filename);
    }
    const regex2 = /\/uploads\/([^\/"\s\)]+)/g;
    while ((match = regex2.exec(html)) !== null) {
        const filename = match[1].split(/[?#]/)[0];
        if (filename) usedImages.add(filename);
    }
  };

  const avatarConfigs = await prisma.aiavatarconfig.findMany();
  avatarConfigs.forEach(c => {
    addIfLocal(c.defaultStateUrl);
    addIfLocal(c.listeningStateUrl);
    addIfLocal(c.speakingStateUrl);
    addIfLocal(c.thinkingStateUrl);
  });

  const contacts = await prisma.contact.findMany();
  contacts.forEach(c => addIfLocal(c.qrCode));

  const articles = await prisma.hotarticle.findMany();
  articles.forEach(a => {
    addIfLocal(a.coverImage);
    extractFromHtml(a.content);
  });

  const intros = await prisma.intro.findMany();
  intros.forEach(i => addIfLocal(i.avatar));

  const settings = await prisma.settings.findMany();
  settings.forEach(s => {
    addIfLocal(s.logo);
    addIfLocal(s.ogImage);
  });

  const thoughts = await prisma.thought.findMany();
  thoughts.forEach(t => {
    addIfLocal(t.coverImage);
    extractFromHtml(t.content);
  });

  const updates = await prisma.update.findMany();
  updates.forEach(u => {
    extractFromHtml(u.content);
    extractFromHtml(u.body);
  });

  return usedImages;
}

function isSafeRelative(p: string) {
  if (!p) return true;
  const normalized = path.normalize(p).replace(/^(\.\.[/\\])+/, '');
  if (normalized.includes('..')) return false;
  if (path.isAbsolute(normalized)) return false;
  return true;
}

async function walkFiles(baseDir: string, relDir = ''): Promise<string[]> {
  const dirPath = path.join(baseDir, relDir);
  let entries: Dirent[] = [];
  try {
    entries = await readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const childRel = relDir ? path.join(relDir, entry.name) : entry.name;
    if (entry.isDirectory()) {
      const sub = await walkFiles(baseDir, childRel);
      files.push(...sub);
    } else {
      files.push(childRel);
    }
  }
  return files;
}

export async function GET(request: Request) {
  try {
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    const { searchParams } = new URL(request.url);
    const dirParam = (searchParams.get('dir') || '').replace(/^\//, '');
    if (!isSafeRelative(dirParam)) {
      return NextResponse.json({ error: 'Invalid directory' }, { status: 400 });
    }
    const targetDir = dirParam ? path.join(uploadDir, dirParam) : uploadDir;
    const baseUrl = `/uploads${dirParam ? `/${dirParam}` : ''}`;

    let entries: Dirent[] = [];
    try {
      entries = await readdir(targetDir, { withFileTypes: true });
    } catch {
      return NextResponse.json({ images: [], directories: [], dir: dirParam });
    }

    const usedImages = await getUsedImages();
    const imageFiles: {
      name: string;
      url: string;
      size: number;
      createdAt: Date;
      isUsed: boolean;
    }[] = [];
    const directories: { name: string; path: string }[] = [];

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const relName = dirParam ? path.join(dirParam, entry.name) : entry.name;
      const entryPath = path.join(targetDir, entry.name);
      if (entry.isDirectory()) {
        directories.push({
          name: entry.name,
          path: relName
        });
        continue;
      }
      try {
        const stats = await stat(entryPath);
        imageFiles.push({
          name: relName,
          url: `${baseUrl}/${entry.name}`,
          size: stats.size,
          createdAt: stats.birthtime,
          isUsed: usedImages.has(relName)
        });
      } catch {
        // ignore
      }
    }

    imageFiles.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return NextResponse.json({ images: imageFiles, directories, dir: dirParam });
  } catch (error) {
    console.error('List media error:', error);
    return NextResponse.json({ error: 'Failed to list media' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const filename = searchParams.get('filename');
        const action = searchParams.get('action');

        const uploadDir = path.join(process.cwd(), 'public', 'uploads');

        if (action === 'cleanup_unused') {
            const usedImages = await getUsedImages();
            const allFiles = await walkFiles(uploadDir);
            let deletedCount = 0;
            for (const rel of allFiles) {
                if (!usedImages.has(rel)) {
                    try {
                        await unlink(path.join(uploadDir, rel));
                        deletedCount++;
                    } catch {
                        // ignore delete error
                    }
                }
            }
            return NextResponse.json({ success: true, count: deletedCount });
        } else if (filename) {
            const rel = (filename || '').replace(/^\//, '');
            if (!isSafeRelative(rel)) {
                return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
            }
            try {
                await unlink(path.join(uploadDir, rel));
                return NextResponse.json({ success: true });
            } catch {
                return NextResponse.json({ error: 'File not found or cannot delete' }, { status: 404 });
            }
        }

        return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

    } catch (error) {
        console.error('Delete media error:', error);
        return NextResponse.json({ error: 'Failed to delete media' }, { status: 500 });
    }
}
