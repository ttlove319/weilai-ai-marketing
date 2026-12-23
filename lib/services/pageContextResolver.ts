import { prisma } from '@/app/lib/prisma';
import { readGalleryStories } from '@/app/lib/gallery-stories';

export type ResolvedPageContext = {
  path: string;
  title: string;
  kind: string;
  summary: string;
  content: string;
  source: 'structured' | 'client' | 'none';
};

function stripText(input: string): string {
  return String(input || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]\(([^)]*)\)/g, '$1')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clip(input: string, max = 1400): string {
  const text = stripText(input);
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}

function normalizePath(page?: string | null): string {
  if (!page) return '';
  try {
    if (page.startsWith('http')) {
      const u = new URL(page);
      return u.pathname || '/';
    }
  } catch {}
  const p = page.split('?')[0].split('#')[0].trim();
  if (!p) return '/';
  return p.startsWith('/') ? p : `/${p}`;
}

async function resolveStructured(pathname: string): Promise<ResolvedPageContext | null> {
  const gallery = pathname.match(/^\/gallery\/(\d+)\/?$/);
  if (gallery) {
    const id = Number(gallery[1]);
    const stories = await readGalleryStories().catch(() => []);
    const story = stories.find((item) => item.id === id && item.isVisible);
    if (!story) return null;
    const body = clip([story.description, ...(story.highlights || []), story.content || ''].join('\n'));
    return {
      path: pathname,
      title: story.title,
      kind: 'gallery',
      summary: clip(story.description, 220),
      content: body,
      source: 'structured',
    };
  }

  const hot = pathname.match(/^\/hot\/(\d+)\/?$/);
  if (hot) {
    const id = Number(hot[1]);
    const row = await prisma.hotarticle.findFirst({
      where: { id, status: 'published', deletedAt: null },
      select: { id: true, title: true, summary: true, content: true },
    }).catch(() => null);
    if (!row) return null;
    return {
      path: pathname,
      title: row.title,
      kind: 'hot',
      summary: clip(row.summary || '', 220),
      content: clip(`${row.summary || ''}\n${row.content || ''}`),
      source: 'structured',
    };
  }

  const thoughts = pathname.match(/^\/thoughts\/([^/]+)\/?$/);
  if (thoughts) {
    const slug = decodeURIComponent(thoughts[1]);
    const row = await prisma.thought.findFirst({
      where: { OR: [{ slug }, { id: Number.isFinite(Number(slug)) ? Number(slug) : -1 }] },
      select: { title: true, summary: true, content: true, slug: true },
    }).catch(() => null);
    if (!row) return null;
    return {
      path: pathname,
      title: row.title,
      kind: 'thoughts',
      summary: clip(row.summary || '', 220),
      content: clip(`${row.summary || ''}\n${row.content || ''}`),
      source: 'structured',
    };
  }

  const updates = pathname.match(/^\/updates\/(\d+)\/?$/);
  if (updates) {
    const id = Number(updates[1]);
    const row = await prisma.update.findUnique({
      where: { id },
      select: { id: true, title: true, content: true, body: true, type: true },
    }).catch(() => null);
    if (!row) return null;
    return {
      path: pathname,
      title: row.title || `动态 #${row.id}`,
      kind: 'updates',
      summary: clip(row.content || row.body || '', 220),
      content: clip(`${row.content || ''}\n${row.body || ''}`),
      source: 'structured',
    };
  }

  return null;
}

/** Resolve current page content for customer-service grounding. Prefer structured sources; fall back to client DOM excerpt. */
export async function resolvePageContext(input: {
  page?: string | null;
  pageTitle?: string | null;
  pageSummary?: string | null;
}): Promise<ResolvedPageContext> {
  const path = normalizePath(input.page);
  if (!path || path === '/') {
    return {
      path: path || '/',
      title: String(input.pageTitle || '首页').trim() || '首页',
      kind: 'home',
      summary: '',
      content: '',
      source: 'none',
    };
  }

  const structured = await resolveStructured(path);
  if (structured?.content) return structured;

  const clientSummary = clip(String(input.pageSummary || ''), 1400);
  if (clientSummary.length >= 40) {
    return {
      path,
      title: String(input.pageTitle || structured?.title || path).trim() || path,
      kind: structured?.kind || 'page',
      summary: clip(clientSummary, 220),
      content: clientSummary,
      source: 'client',
    };
  }

  if (structured) return structured;

  return {
    path,
    title: String(input.pageTitle || path).trim() || path,
    kind: 'page',
    summary: '',
    content: '',
    source: 'none',
  };
}

export function formatPageContextForPrompt(page: ResolvedPageContext): string {
  if (!page.content) {
    return page.path && page.path !== '/'
      ? `当前页面路径：${page.path}；标题：${page.title || '未知'}。暂未取到可用正文，不要编造页面细节。`
      : '访客在首页或未提供详情页路径。';
  }
  return [
    `当前页面路径：${page.path}`,
    `类型：${page.kind}`,
    `标题：${page.title}`,
    `来源：${page.source}`,
    `正文要点（已截断，仅供回答当前页相关问题）：`,
    page.content,
  ].join('\n');
}
