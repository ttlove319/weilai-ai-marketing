import DOMPurify from 'isomorphic-dompurify';

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_TAGS: ['iframe'], // Allow iframes for embeds if needed, adjust as necessary
    ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
  });
}
