import { prisma } from './prisma';
import { UPDATE_REDIRECT_SOURCE_IDS } from './update-redirects';

export type UpdatesPageParams = {
  page: number;
  perPage: number;
  tag?: string | null;
  search?: string | null;
};

type RawRow = {
  id: any;
  date: string;
  title: string | null;
  content: string;
  body: string | null;
  type: string;
  tags: string | null;
  videoUrl: string | null;
  isSticky: any;
  coverImage: string | null;
  sortDate: any;
};

const stripHtml = (s: string) => s.replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();

export async function getUpdatesPage(params: UpdatesPageParams): Promise<{ items: any[]; hasMore: boolean }> {
  console.log('[getUpdatesPage] Called with params:', params);
  const page = Number.isFinite(params.page) && params.page > 0 ? Math.floor(params.page) : 1;
  const perPageRaw = Number.isFinite(params.perPage) && params.perPage > 0 ? Math.floor(params.perPage) : 10;
  const perPage = Math.min(50, perPageRaw);
  const skip = (page - 1) * perPage;
  const take = perPage + 1;
  const tag = (params.tag || '').trim() || null;
  const search = (params.search || '').trim() || null;

  const searchLike = search ? `%${search}%` : null;
  const tagLike = tag ? `%\"${tag}\"%` : null;

  const updateWhereParts: string[] = [];
  const userWhereParts: string[] = [];
  updateWhereParts.push('u.redirectTo IS NULL');

  // Hide legacy duplicate rows that 301 elsewhere (same titles as canonical ids).
  if (UPDATE_REDIRECT_SOURCE_IDS.length) {
    updateWhereParts.push(`u.id NOT IN (${UPDATE_REDIRECT_SOURCE_IDS.join(',')})`);
  }

  if (tagLike) {
    updateWhereParts.push(`u.tags IS NOT NULL AND u.tags LIKE ?`);
  }
  if (searchLike) {
    updateWhereParts.push(`COALESCE(u.title, '') LIKE ?`);
    userWhereParts.push(`p.title LIKE ?`);
  }

  const updateWhereSql = updateWhereParts.length ? `WHERE ${updateWhereParts.join(' AND ')}` : '';
  const userWhereSqlBase = `WHERE p.status='published' AND p.categoryId='updates'`;
  const userWhereSql = userWhereParts.length ? `${userWhereSqlBase} AND ${userWhereParts.join(' AND ')}` : userWhereSqlBase;

  const updateSelect = `
    SELECT
      u.id AS id,
      u.date AS date,
      u.title AS title,
      SUBSTRING(u.content, 1, 200) AS content,
      NULL AS body,
      u.type AS type,
      u.tags AS tags,
      u.videoUrl AS videoUrl,
      u.isSticky AS isSticky,
      u.coverImage AS coverImage,
      COALESCE(STR_TO_DATE(u.date, '%Y-%m-%d'), '1970-01-01') AS sortDate
    FROM \`update\` u
    ${updateWhereSql}
  `;

  const userSelect = `
    SELECT
      (300000 + p.id) AS id,
      DATE_FORMAT(p.createdAt, '%Y-%m-%d') AS date,
      p.title AS title,
      SUBSTRING(p.content, 1, 200) AS content,
      NULL AS body,
      'purple' AS type,
      NULL AS tags,
      NULL AS videoUrl,
      p.isTop AS isSticky,
      p.coverImage AS coverImage,
      p.createdAt AS sortDate
    FROM userpost p
    ${userWhereSql}
  `;

  const sql = tag
    ? `
      ${updateSelect}
      ORDER BY isSticky DESC, sortDate DESC, id DESC
      LIMIT ? OFFSET ?
    `
    : `
      ${updateSelect}
      UNION ALL
      ${userSelect}
      ORDER BY isSticky DESC, sortDate DESC, id DESC
      LIMIT ? OFFSET ?
    `;

  const bindings: any[] = [];
  if (tagLike) bindings.push(tagLike);
  if (searchLike) bindings.push(searchLike);
  if (!tag && searchLike) bindings.push(searchLike);
  bindings.push(take, skip);

  const rows = (await prisma.$queryRawUnsafe(sql, ...bindings)) as RawRow[];
  const hasMore = rows.length > perPage;
  const sliced = rows.slice(0, perPage);
  const viewCounts = sliced.length
    ? await prisma.visitor.groupBy({
        by: ['path'],
        where: { path: { in: sliced.map((row) => `/updates/${Number(row.id)}`) } },
        _count: { _all: true }
      })
    : [];
  const viewCountByPath = new Map(viewCounts.map((entry) => [entry.path, entry._count._all]));

  const items = sliced.map((r) => {
    const id = Number(r.id);
    const isSticky = !!r.isSticky;
    const type = r.type;
    if (type === 'purple') {
      const clean = stripHtml(r.content || '');
      return {
        id,
        date: r.date,
        title: r.title,
        content: clean.substring(0, 160),
        body: r.body,
        type,
        tags: null,
        isSticky,
        coverImage: r.coverImage,
        views: viewCountByPath.get(`/updates/${id}`) || 0,
      };
    }
    return {
      id,
      date: r.date,
      title: r.title,
      content: stripHtml(r.content || '').substring(0, 160),
      body: r.body,
      type,
      tags: r.tags,
      videoUrl: r.videoUrl,
      isSticky,
      coverImage: r.coverImage,
      views: viewCountByPath.get(`/updates/${id}`) || 0,
    };
  });

  return { items, hasMore };
}
