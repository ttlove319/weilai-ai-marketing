import { prisma } from './prisma'
import { isInstalled } from './is-installed'
import crypto from 'node:crypto'
import * as cheerio from 'cheerio'
import fs from 'node:fs'
import path from 'node:path'
import { downloadImage, resolveUrl, randomUA, processContentImages as processImages } from './image-downloader'
import { validateUrl } from './ssrf'

const prismaClient = prisma

type CrawlSelectors = {
  list: string
  item: {
    root?: string
    title: string
    url: string
    cover?: string
    summary?: string
    date?: string
    content?: string
  }
  resolveUrlBase?: string
}

function buildHeaders(referer?: string) {
  return {
    'User-Agent': randomUA(),
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    ...(referer ? { Referer: referer } : {}),
  }
}

function cleanBaseUrl(raw?: string) {
  return (raw ?? '').replace(/[`'"]/g, '').trim()
}

async function fetchHtml(url: string, maxRetries = 3, timeoutMs = 15000) {
  // Validate URL for SSRF protection
  if (!(await validateUrl(url))) {
    throw new Error(`Unsafe URL blocked: ${url}`);
  }

  let lastError: unknown
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), timeoutMs)
      const res = await fetch(url, {
        headers: buildHeaders(url),
        signal: controller.signal,
      })
      clearTimeout(timeout)
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      return await res.text()
    } catch (e) {
      lastError = e
      const delay = Math.min(1000 * 2 ** attempt, 8000)
      await new Promise(r => setTimeout(r, delay + Math.random() * 500))
    }
  }
  throw lastError
}

function cleanText(s?: string) {
  return (s ?? '').replace(/\s+/g, ' ').trim()
}

function computeHash(title: string, sourceUrl?: string) {
  return crypto.createHash('sha256').update(`${title}::${sourceUrl ?? ''}`).digest('hex')
}

function parseDate(text: string | undefined | null): Date | undefined {
  if (!text) return undefined;
  text = text.trim();
  if (!text) return undefined;

  // 1. Relative time
  const now = new Date();
  // Handle "Just now"
  if (text === '刚刚' || text.match(/^just now$/i)) return now;
  
  const secMatch = text.match(/(\d+)\s*(?:秒|second|sec)s?\s*(?:前|ago)/i);
  if (secMatch) return new Date(now.getTime() - parseInt(secMatch[1]) * 1000);
  
  const minMatch = text.match(/(\d+)\s*(?:分|分钟|minute|min)s?\s*(?:前|ago)/i);
  if (minMatch) return new Date(now.getTime() - parseInt(minMatch[1]) * 60 * 1000);
  
  const hourMatch = text.match(/(\d+)\s*(?:小时|hour|hr)s?\s*(?:前|ago)/i);
  if (hourMatch) return new Date(now.getTime() - parseInt(hourMatch[1]) * 60 * 60 * 1000);
  
  const dayMatch = text.match(/(\d+)\s*(?:天|日|day)s?\s*(?:前|ago)/i);
  if (dayMatch) return new Date(now.getTime() - parseInt(dayMatch[1]) * 24 * 60 * 60 * 1000);

  if (text.includes('昨天') || text.match(/^yesterday$/i)) {
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
  }
  if (text.includes('前天')) {
      return new Date(now.getTime() - 48 * 60 * 60 * 1000);
  }

  // 2. Standard & Chinese Date Extraction
  const clean = text.replace(/发布于|时间|日期|published|at|on|updated/gi, '').trim();
  
  const regex = /(\d{4})[-./年](\d{1,2})[-./月](\d{1,2})(?:日)?(?:\s+(\d{1,2})[:：](\d{1,2})(?:[:：](\d{1,2}))?)?/;
  const match = clean.match(regex);
  if (match) {
      const year = parseInt(match[1]);
      const month = parseInt(match[2]) - 1;
      const day = parseInt(match[3]);
      const hour = match[4] ? parseInt(match[4]) : 0;
      const minute = match[5] ? parseInt(match[5]) : 0;
      const second = match[6] ? parseInt(match[6]) : 0;
      const d = new Date(year, month, day, hour, minute, second);
      if (!isNaN(d.getTime())) return d;
  }
  
  // 3. Fallback to Date.parse
  const d = new Date(clean);
  if (!isNaN(d.getTime())) return d;

  return undefined;
}

async function processContentImages($: any, $content: any, pageUrl: string) {
  // 1. Crawler specific cleanup
  $content.find('script, style, iframe, .ad, .advertisement, input, button, form, .share, .related, .recommend, .copyright').remove()
  
  // 2. Use shared image processing
  await processImages($, $content, pageUrl);
}

export async function runTask(taskId: number) {
  if (!isInstalled()) return { success: 0, skipped: true, reason: 'system not installed' }
  const rows = await prismaClient.$queryRaw<Array<any>>`SELECT * FROM CrawlTask WHERE id = ${taskId} LIMIT 1`
  const task = rows[0]
  if (!task || !task.enabled) {
    return { success: 0, skipped: true, reason: 'task not found or disabled' }
  }
  if (!task.sourceUrl) {
    return { success: 0, skipped: true, reason: 'sourceUrl not set' }
  }
  let selectors: CrawlSelectors
  try {
    selectors = JSON.parse(task.selectors) as CrawlSelectors
  } catch (e) {
    return { success: 0, skipped: true, reason: 'invalid selectors json' }
  }
  selectors.resolveUrlBase = cleanBaseUrl(selectors.resolveUrlBase)
  let html: string
  try {
    html = await fetchHtml(task.sourceUrl)
  } catch (e: any) {
    await prismaClient.$executeRawUnsafe('UPDATE CrawlTask SET errorCount = errorCount + 1 WHERE id = ?', task.id)
    return { success: 0, error: e?.message || String(e) }
  }

  const isRss = html.trim().startsWith('<?xml') || html.includes('<rss') || html.includes('<feed')
  const $ = cheerio.load(html, { xmlMode: isRss })
  
  type CrawlerItem = {
    title: string
    url: string
    coverImage?: string
    summary?: string
    publishedAt?: Date
    content?: string
  }

  const items: CrawlerItem[] = []

  const itemRootSelector = selectors.item.root
  const scope = selectors.list ? $(selectors.list) : (isRss ? $('channel') : $('body'))

  if (task.listExcludeSelectors) {
    const excludes = task.listExcludeSelectors.split(/[,，]/).map((s: string) => s.trim()).filter((s: string) => s)
    let removedCount = 0
    excludes.forEach((sel: string) => {
        try {
            const found = scope.find(sel)
            removedCount += found.length
            found.remove()
        } catch {}
    })
    console.log(`[Crawler] Removed ${removedCount} elements from list based on exclude selectors`)
  }
  
  let targets = itemRootSelector ? scope.find(itemRootSelector) : scope.find('a, article, li, div')
  if (!itemRootSelector && isRss) {
     targets = scope.find('item')
  }
  if (task.listExcludeSelectors && targets.length === 0) {
     const $fresh = cheerio.load(html, { xmlMode: isRss })
     const freshScope = selectors.list ? $fresh(selectors.list) : (isRss ? $fresh('channel') : $fresh('body'))
     targets = itemRootSelector ? freshScope.find(itemRootSelector) : freshScope.find('a, article, li, div')
     if (!itemRootSelector && isRss) {
        targets = freshScope.find('item')
     }
  }
  
  if (task.limit && task.limit > 0) {
    targets = targets.slice(0, task.limit)
  }
  
  const basicItems: typeof items = []
  
  targets.each((_, el) => {
    const $el = $(el)
    let title = cleanText(
      selectors.item.title ? $el.find(selectors.item.title).text() : $el.text()
    )
    title = title.replace(/^#\d+\s*/, '')
    
    let url = selectors.item.url ? $el.find(selectors.item.url).attr('href') : $el.attr('href')
    if (!url) {
      const parentAnchor = $el.parents('a').first()
      if (parentAnchor && parentAnchor.length > 0) {
        url = parentAnchor.attr('href') || url
      }
    }
    url = (url || '').trim()
    
    if (!url && isRss) {
       url = selectors.item.url ? $el.find(selectors.item.url).text() : $el.find('link').text()
    }

    if (!title || !url) return
    url = resolveUrl(selectors.resolveUrlBase ?? task.sourceUrl ?? undefined, url)
    
    let coverImage: string | undefined
    if (selectors.item.cover) {
        const $cover = $el.find(selectors.item.cover)
        coverImage = $cover.attr('data-original') || $cover.attr('data-src') || $cover.attr('src')
    }
    
    if (coverImage) {
        coverImage = resolveUrl(selectors.resolveUrlBase ?? task.sourceUrl ?? undefined, (coverImage || '').trim())
    }
    const summary = selectors.item.summary ? cleanText($el.find(selectors.item.summary).text()) : undefined
    
    let content: string | undefined
    if (isRss && (selectors.item as any).content) {
        content = $el.find((selectors.item as any).content).text()
    }

    const dateText = selectors.item.date ? cleanText($el.find(selectors.item.date).text()) : undefined
    let publishedAt: Date | undefined
    if (dateText) {
      publishedAt = parseDate(dateText)
    }
    basicItems.push({ title, url, coverImage, summary, publishedAt, content })
  })

  const newItems: CrawlerItem[] = []
  const updateItems: (CrawlerItem & { id: number })[] = []
  
  for (const it of basicItems) {
    const hash = computeHash(it.title, it.url)
    
    let existingRec: { id: number; content: string | null } | null = null
    const existingByHash = await prismaClient.$queryRaw<Array<{ id: number; content: string | null }>>`SELECT id, content FROM HotArticle WHERE hash = ${hash} LIMIT 1`
    
    if (existingByHash.length > 0) {
      existingRec = existingByHash[0]
    } else if (it.url) {
      const existingByUrl = await prismaClient.$queryRaw<Array<{ id: number; content: string | null }>>`SELECT id, content FROM HotArticle WHERE sourceUrl = ${it.url} LIMIT 1`
      if (existingByUrl.length > 0) {
        existingRec = existingByUrl[0]
        await prismaClient.$executeRawUnsafe('UPDATE HotArticle SET hash = ? WHERE id = ?', hash, existingRec.id)
      }
    }
    
    if (!existingRec) {
      newItems.push(it)
    } else if (!existingRec.content || existingRec.content.length < 50) {
      if (it.content && it.content.length > 50) {
         updateItems.push({ ...it, id: existingRec.id })
      } else {
         updateItems.push({ ...it, id: existingRec.id })
      }
    }
  }

  const fetchContent = async (url: string): Promise<{ content: string; publishedAt?: Date }> => {
    try {
      await new Promise(r => setTimeout(r, 500 + Math.random() * 500))
      const detailHtml = await fetchHtml(url)
      const $detail = cheerio.load(detailHtml)
      
      let detailPublishedAt: Date | undefined;
      const dateMetaSelectors = [
          'meta[property="article:published_time"]',
          'meta[name="pubdate"]',
          'meta[name="publish-date"]',
          'meta[name="date"]',
          'time[datetime]',
          'meta[itemprop="datePublished"]'
      ];
      
      for (const sel of dateMetaSelectors) {
          const val = $detail(sel).attr('content') || $detail(sel).attr('datetime');
          if (val) {
              const d = parseDate(val);
              if (d) {
                  detailPublishedAt = d;
                  break;
              }
          }
      }

      const userContentSelector = selectors.item.content
      
      const contentSelectors = [
        ...(userContentSelector ? [userContentSelector] : []),
        'article', 
        '.article-content', 
        '.post-content', 
        '.entry-content', 
        '#content', 
        '.content', 
        'main', 
        '#news_content', 
        '.news_content', 
        '.detail-content',
        '.rich_media_content', 
        '.news-detail',
        '.article-detail',
        '.detail-box'
      ]
      
      let $content: any = null
      
      for (const sel of contentSelectors) {
        const el = $detail(sel)
        if (el.length > 0) {
          if (el.text().trim().length > 50 || el.find('p').length > 0) {
            $content = el
            break
          }
        }
      }
      
      if (!$content) {
         const body = $detail('body').clone()
         body.find('script, style, nav, header, footer, .sidebar, .menu, .nav, .ad, .advertisement, .comment, .comments').remove()
         $content = body
      }

      if ($content && cleanText($content.text()).length < 50) {
         const nuxtPayload = $detail('script[data-nuxt-data="nuxt-app"]').html() || ''
         const descMatch = nuxtPayload.match(/\"description\":\s*(\"[\s\S]*?\")/m)
         if (descMatch) {
           try {
             const desc = JSON.parse(descMatch[1])
               .replace(/\\u003C/g, '<')
               .replace(/\\u003E/g, '>')
               .replace(/\\u0026/g, '&')
             if (desc && desc.length > 50) {
               $content = cheerio.load(`<div>${desc}</div>`)('div')
             }
           } catch {}
         }
      }

      if ($content) {
          if (task.excludeSelectors) {
            const excludes = task.excludeSelectors.split(/[,，]/).map((s: string) => s.trim()).filter((s: string) => s)
            excludes.forEach((sel: string) => {
                try {
                    $content.find(sel).remove()
                } catch {}
            })
          }

          await processContentImages($detail, $content, url)
          
          return { content: $content.html() || '', publishedAt: detailPublishedAt }
      }
      return { content: '', publishedAt: detailPublishedAt }
    } catch (e) {
      console.error('Fetch content error:', e)
      return { content: '' }
    }
  }

  for (const it of newItems) {
    let content = it.content
    if (!content) {
       const res = await fetchContent(it.url)
       content = res.content
       if (!it.publishedAt && res.publishedAt) {
           it.publishedAt = res.publishedAt
       }
    } else {
        try {
            const $ = cheerio.load(content, { xmlMode: false })
            const $content = $('body')
            await processContentImages($, $content, it.url)
            content = $content.html() || ''
        } catch (e) {
            console.error('Error processing content for', it.url, e)
        }
    }

    if (it.coverImage && (it.coverImage.startsWith('http') || it.coverImage.startsWith('//'))) {
        let coverUrl = it.coverImage
        if (coverUrl.startsWith('//')) {
            coverUrl = 'https:' + coverUrl
        }
        
        const localCover = await downloadImage(coverUrl, task.sourceUrl ?? undefined)
        if (localCover) {
            it.coverImage = localCover
        }
    }

    items.push({ ...it, content }) 
  }

  for (const it of updateItems) {
    let content = it.content
    if (!content) {
       const res = await fetchContent(it.url)
       content = res.content
    } else {
        try {
            const $ = cheerio.load(content, { xmlMode: false })
            const $content = $('body')
            await processContentImages($, $content, it.url)
            content = $content.html() || ''
        } catch (e) {
            console.error('Error processing content for', it.url, e)
        }
    }

    if (it.coverImage && (it.coverImage.startsWith('http') || it.coverImage.startsWith('//'))) {
        let coverUrl = it.coverImage
        if (coverUrl.startsWith('//')) coverUrl = 'https:' + coverUrl
        
        const localCover = await downloadImage(coverUrl, task.sourceUrl ?? undefined)
        if (localCover) {
            await prismaClient.$executeRawUnsafe(
                'UPDATE HotArticle SET coverImage = ? WHERE id = ?',
                localCover,
                it.id
            )
        }
    }

    if (content && content.length > 50) {
      await prismaClient.$executeRawUnsafe(
        'UPDATE HotArticle SET content = ?, updatedAt = ? WHERE id = ?',
        content,
        new Date().toISOString().slice(0, 19).replace('T', ' '),
        it.id
      )
    }
  }

  let success = 0
  for (const it of items) {
    const hash = computeHash(it.title, it.url)
    
    const existing = await prismaClient.$queryRaw<Array<{ id: number }>>`SELECT id FROM HotArticle WHERE hash = ${hash} LIMIT 1`
    if (existing.length > 0) continue

    const publishedAt = it.publishedAt ? it.publishedAt.toISOString().slice(0, 19).replace('T', ' ') : null
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await prismaClient.$executeRawUnsafe(
      `INSERT INTO HotArticle (title, source, sourceUrl, summary, content, coverImage, publishedAt, status, hash, category, createdAt, updatedAt, taskId)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, 'hot', ?, ?, ?)`,
      it.title,
      task.sourceDomain ?? null,
      it.url,
      it.summary ?? null,
      it.content ?? null,
      it.coverImage ?? null,
      publishedAt,
      hash,
      now,
      now,
      task.id ?? null
    )
    
    success++
  }

  await prismaClient.$executeRawUnsafe('UPDATE CrawlTask SET lastRun = ?, successCount = successCount + ? WHERE id = ?', new Date().toISOString().slice(0, 19).replace('T', ' '), success, task.id)
  return { success, totalParsed: items.length }
}

export async function runAllEnabledTasks() {
  if (!isInstalled()) return []
  const tasks = await prismaClient.$queryRaw<Array<{ id: number }>>`SELECT id FROM CrawlTask WHERE enabled = 1`
  const results = []
  for (const t of tasks) {
    results.push(await runTask(t.id))
    await new Promise(r => setTimeout(r, 500))
  }
  return results
}
