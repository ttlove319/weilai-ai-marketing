import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { validateUrl } from './ssrf';

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36',
];

export function randomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

export function buildImageHeaders(referer?: string) {
  return {
    'User-Agent': randomUA(),
    'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    'Sec-Fetch-Dest': 'image',
    'Sec-Fetch-Mode': 'no-cors',
    'Sec-Fetch-Site': 'cross-site',
    ...(referer ? { Referer: referer } : {}),
  };
}

export function resolveUrl(base: string | undefined, href: string) {
  try {
    if (!base) return href;
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

export async function downloadImage(url: string, referer?: string): Promise<string | null> {
  // Handle Base64 images
  if (url.startsWith('data:image/')) {
      try {
          const matches = url.match(/^data:image\/([a-zA-Z+]+);base64,(.+)$/);
          if (!matches) return null;
          
          const ext = '.' + matches[1].replace('jpeg', 'jpg').replace('svg+xml', 'svg');
          const buffer = Buffer.from(matches[2], 'base64');
          
          const filename = `${crypto.createHash('md5').update(buffer).digest('hex')}${ext}`;
          const publicPath = `/uploads/crawled/${filename}`;
          const localPath = path.join(process.cwd(), 'public', 'uploads', 'crawled', filename);
          
          const dir = path.dirname(localPath);
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          
          if (!fs.existsSync(localPath)) {
             fs.writeFileSync(localPath, buffer);
          }
          
          return publicPath;
      } catch (e) {
          console.error('Failed to save base64 image:', e);
          return null;
      }
  }

  // Handle Remote URLs
  if (!url.startsWith('http')) return null;

  // Validate URL for SSRF protection
  if (!(await validateUrl(url))) {
    console.error('Blocked unsafe image URL:', url);
    return null;
  }

  const maxRetries = 2;
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout
      
      const res = await fetch(url, { 
        headers: buildImageHeaders(referer),
        signal: controller.signal
      });
      
      clearTimeout(timeout);

      if (!res.ok) {
        if (res.status === 404) return null; // Don't retry 404
        throw new Error(`HTTP ${res.status}`);
      }
      
      const buffer = await res.arrayBuffer();
      const contentType = res.headers.get('content-type') || 'image/jpeg';
      let ext = '.jpg';
      if (contentType.includes('png')) ext = '.png';
      else if (contentType.includes('gif')) ext = '.gif';
      else if (contentType.includes('webp')) ext = '.webp';
      else if (contentType.includes('svg')) ext = '.svg';
      
      const filename = `${crypto.createHash('md5').update(url).digest('hex')}${ext}`;
      const publicPath = `/uploads/crawled/${filename}`;
      const localPath = path.join(process.cwd(), 'public', 'uploads', 'crawled', filename);
      
      // Ensure directory exists
      const dir = path.dirname(localPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      // Check if file already exists to avoid re-downloading
      if (fs.existsSync(localPath)) {
          // Verify it's not empty/corrupt
          if (fs.statSync(localPath).size > 100) {
              return publicPath;
          }
      }
      
      const buf = Buffer.from(buffer);
      if (ext === '.png' && buf.length >= 24) {
        const w = buf.readUInt32BE(16);
        const h = buf.readUInt32BE(20);
        if (w * h <= 4) return null;
      }
      if (buf.length < 100 && ext !== '.svg') return null;
      
      fs.writeFileSync(localPath, buf);
      return publicPath;
    } catch (e) {
      lastError = e;
      if (attempt < maxRetries) {
          await new Promise(r => setTimeout(r, 1000));
      }
    }
  }
  
  console.error('Download image failed after retries:', url, lastError);
  return null;
}

export async function processHtmlContent(html: string, pageUrl?: string): Promise<string> {
    if (!html) return '';
    const $ = cheerio.load(html, { xmlMode: false });
    const $content = $('body');
    
    await processContentImages($, $content, pageUrl);
    
    return $content.html() || html;
}

export async function processContentImages($: any, $content: any, pageUrl?: string) {
  // 1. Remove unwanted elements inside content (Optional, maybe specific to crawler?)
  // For general usage, we might want to keep these, but for crawler we removed them.
  // Let's keep it minimal here: just handle images.
  // $content.find('script, style, iframe, .ad, .advertisement, input, button, form, .share, .related, .recommend, .copyright').remove()
  
  // 2. Resolve relative URLs for images and links
  const imgPromises: Promise<void>[] = [];
  
  $content.find('img').each((_: any, img: any) => {
      const $img = $(img);
      const src = $img.attr('src') || $img.attr('data-src') || $img.attr('data-original');
      if (src) {
          // Skip already local images
          if (src.startsWith('/uploads/') || (pageUrl && src.includes(pageUrl) && !src.startsWith('http'))) {
              // already local or relative to self (not processed here)
          } else {
              const absoluteSrc = resolveUrl(pageUrl, src);
              
              const p = downloadImage(absoluteSrc, pageUrl).then((localUrl: string | null) => {
                  if (localUrl) {
                      $img.attr('src', localUrl);
                  } else {
                      $img.attr('src', absoluteSrc);
                  }
                  // Clean up attributes
                  $img.removeAttr('loading');
                  $img.removeAttr('srcset');
                  $img.removeAttr('data-src');
                  $img.removeAttr('data-original');
                  // Standardize style
                  $img.css('max-width', '100%');
                  $img.css('height', 'auto');
                  $img.css('display', 'block');
                  // $img.css('margin', '10px 0'); // Let CSS handle margin
              });
              imgPromises.push(p);
          }
      }
  });

  if (imgPromises.length > 0) {
      await Promise.all(imgPromises);
  }

  // Handle links if pageUrl is provided
  if (pageUrl) {
      $content.find('a').each((_: any, a: any) => {
          const $a = $(a);
          const href = $a.attr('href');
          if (href) {
              $a.attr('href', resolveUrl(pageUrl, href));
              $a.attr('target', '_blank');
          }
      });
  }

  // Basic cleanup
  $content.find('*').removeAttr('onclick').removeAttr('onload');
}
