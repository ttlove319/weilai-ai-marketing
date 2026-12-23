const SAFE_IMAGE_URL = /^(?:https?:\/\/|\/)/i;

function cleanImageUrl(value: string | undefined): string | null {
  if (!value) return null;
  const url = value.trim().replace(/^['"]|['"]$/g, '').replace(/&amp;/g, '&');
  return SAFE_IMAGE_URL.test(url) && !url.startsWith('//') ? url : null;
}

/** Extract the first safe site/HTTP image from HTML or Markdown article content. */
export function extractFirstArticleImage(content: string | null | undefined): string | null {
  if (!content) return null;
  const candidates: Array<{ index: number; url: string }> = [];
  const htmlPattern = /<img\b[^>]*?\bsrc\s*=\s*(?:["']([^"']+)["']|([^\s>]+))[^>]*>/gi;
  const markdownPattern = /!\[[^\]]*]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+["'][^"']*["'])?\s*\)/g;

  for (const match of content.matchAll(htmlPattern)) {
    const url = cleanImageUrl(match[1] || match[2]);
    if (url) candidates.push({ index: match.index, url });
  }
  for (const match of content.matchAll(markdownPattern)) {
    const url = cleanImageUrl(match[1] || match[2]);
    if (url) candidates.push({ index: match.index, url });
  }
  candidates.sort((a, b) => a.index - b.index);
  return candidates[0]?.url || null;
}

export function absoluteSiteImage(url: string | null | undefined, site = 'https://www.weilai.wang'): string | null {
  if (!url) return null;
  return url.startsWith('/') ? `${site}${url}` : url;
}
