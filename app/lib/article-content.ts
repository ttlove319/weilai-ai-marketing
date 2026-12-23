import DOMPurify from 'isomorphic-dompurify';

const RICH_HTML_TAG = /<\/?(?:p|div|br|strong|b|em|i|u|s|h[1-6]|ul|ol|li|blockquote|a|img|figure|figcaption|pre|code|hr|table|thead|tbody|tr|th|td)(?:\s[^>]*)?>/i;

const SANITIZE_OPTIONS = {
  ALLOWED_TAGS: [
    'p', 'div', 'br', 'strong', 'b', 'em', 'i', 'u', 's',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'figure', 'figcaption',
    'pre', 'code', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
  ],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'title'],
  FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'svg', 'math'],
  FORBID_ATTR: ['style', 'class', 'id'],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  ALLOW_UNKNOWN_PROTOCOLS: false,
};

export function containsRichHtml(content: string | null | undefined): boolean {
  return !!content && RICH_HTML_TAG.test(content);
}

export function sanitizeArticleHtml(content: string | null | undefined): string {
  if (!content) return '';

  return DOMPurify.sanitize(content, SANITIZE_OPTIONS)
    // App editors commonly leave placeholder blocks behind. Keep at most one normal line break.
    .replace(/<(div|p)>\s*(?:&nbsp;|\u00a0|<br\s*\/?\s*>)*\s*<\/\1>/gi, '<br>')
    .replace(/(?:<br>\s*){3,}/gi, '<br><br>');
}

export function articleContentToPlainText(content: string | null | undefined): string {
  if (!content) return '';

  let source = containsRichHtml(content)
    ? sanitizeArticleHtml(content)
        .replace(/<img\b[^>]*\balt=(?:"([^"]*)"|'([^']*)')[^>]*>/gi, ' $1$2 ')
        .replace(/<br\s*\/?\s*>/gi, '\n')
        .replace(/<\/(?:p|div|h[1-6]|li|blockquote|pre|tr)>/gi, '\n')
    : content
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\s{0,3}#{1,6}\s+/gm, '')
        .replace(/^\s*(?:>|[-*+]\s+|\d+[.)]\s+)/gm, '');

  source = DOMPurify.sanitize(source, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });

  return source
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function articleMetaDescription(
  content: string | null | undefined,
  maxLength = 160,
): string {
  const plain = articleContentToPlainText(content).replace(/\s+/g, ' ').trim();
  return plain.length > maxLength ? `${plain.slice(0, maxLength).trim()}…` : plain;
}
