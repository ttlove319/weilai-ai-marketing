import { Article } from '../types';

export function extractPodcastTextFromArticle(article: Article, maxLength: number = 5000): string {
  const html = article.content || '';
  if (!html) {
    return article.title || '';
  }

  if (typeof document === 'undefined') {
    return html.slice(0, maxLength);
  }

  const container = document.createElement('div');
  container.innerHTML = html;

  const removable = container.querySelectorAll('script, style, noscript, iframe, pre, code, table, img, figure, svg, canvas, video, audio');
  removable.forEach(node => node.parentNode && node.parentNode.removeChild(node));

  const brs = container.querySelectorAll('br');
  brs.forEach(br => br.replaceWith(document.createTextNode('\n')));
  const paragraphs = container.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li');
  paragraphs.forEach(p => {
    const suffix = p.tagName.toLowerCase() === 'li' ? '\n' : '\n\n';
    p.appendChild(document.createTextNode(suffix));
  });

  let text = container.textContent || '';
  text = text.replace(/\u00a0/g, ' ');
  text = text.replace(/https?:\/\/\S+/gi, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  text = text.replace(/(\.)([A-Za-z])/g, '$1 $2');
  text = text.replace(/([，、；：])[^\s]/g, '$1 ');

  if (!text) {
    return article.title || '';
  }

  if (text.length > maxLength) {
    return text.slice(0, maxLength);
  }

  return text;
}
