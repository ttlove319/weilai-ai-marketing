/** Canonical redirects for legacy /updates/:id URLs (keep in sync with middleware). */
export const UPDATE_PATH_REDIRECTS: Record<string, string> = {
  '/updates/3991': '/gallery/24',
  '/updates/4081': '/updates/4077',
  '/updates/4082': '/updates/4078',
  '/updates/4083': '/updates/4079',
};

/** Source update IDs that permanently redirect; hide from list/sitemap to avoid dead clicks. */
export const UPDATE_REDIRECT_SOURCE_IDS: number[] = [3991, 4081, 4082, 4083];

export function canonicalUpdatePath(id: number | string | null | undefined): string | null {
  if (id == null || id === '') return null;
  const n = typeof id === 'number' ? id : Number(id);
  if (!Number.isFinite(n)) return null;
  const raw = `/updates/${n}`;
  return UPDATE_PATH_REDIRECTS[raw] || raw;
}
