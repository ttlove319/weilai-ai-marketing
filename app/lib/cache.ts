// server utilities

import { cookies } from 'next/headers';
import { unstable_noStore as noStore, revalidateTag } from 'next/cache';

export enum CacheTag {
  SiteContent = 'site-content',
  Navigation = 'navigation',
  VisitorStats = 'visitor-stats',
  ArticleStats = 'article-stats',
  IpGeolocation = 'ip-geolocation',
}

export async function shouldBypassCache(): Promise<boolean> {
  try {
    const c = await cookies();
    const flag = c.get('dev_nocache')?.value;
    if (flag === '1') return true;
  } catch {}
  if (process.env.DEV_DISABLE_CACHE === 'true') return true;
  return false;
}

export async function noStoreIfNeeded(): Promise<void> {
  if (await shouldBypassCache()) {
    noStore();
  }
}

export async function buildFetchOptions(opts?: {
  revalidate?: number;
  tags?: string[];
}): Promise<RequestInit & { next?: { revalidate?: number; tags?: string[] } }> {
  if (await shouldBypassCache()) {
    return { cache: 'no-store' };
  }
  const next = {
    revalidate: opts?.revalidate,
    tags: opts?.tags,
  };
  return { next };
}

export async function invalidateByTags(tags: string[]): Promise<void> {
  for (const t of tags) {
    (revalidateTag as any)(t);
  }
}
