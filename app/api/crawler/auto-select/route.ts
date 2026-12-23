import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import * as cheerio from 'cheerio'

function cssEscape(input: string) {
  return input.replace(/([^\w-])/g, '\\$1')
}

function getStableClasses($node: cheerio.Cheerio<any>) {
  const raw = ($node.attr('class') || '')
    .split(/\s+/)
    .filter(Boolean)
  const filtered = raw.filter(c => !/[\\[\]:]/.test(c)).slice(0, 2)
  return filtered.map(c => `.${cssEscape(c)}`).join('')
}

function cssPath(el: any, $: cheerio.CheerioAPI, root?: any, skipNthChild = false) {
  const segments: string[] = []
  let node: any | undefined = el
  const rootNode = root
  while (node && node !== rootNode) {
    const $node = $(node)
    const tag = node.tagName?.toLowerCase() || 'div'
    const id = $node.attr('id')
    const classList = getStableClasses($node)
    let segment = id ? `#${cssEscape(id)}` : `${tag}${classList}`
    const parent = node.parent
    if (parent && parent.type === 'tag') {
      const $parent = $(parent)
      const siblings = $parent.children().filter((_, s) => (s as any).name === (node as any).name)
      if (!skipNthChild && siblings.length > 1) {
        const index = $parent.children().index(node)
        segment += `:nth-child(${index + 1})`
      }
    }
    segments.unshift(segment)
    node = parent as any | undefined
  }
  return segments.join(' > ')
}

function signature(el: any, $: cheerio.CheerioAPI) {
  const tag = el.tagName?.toLowerCase() || 'div'
  const classes = getStableClasses($(el))
  return `${tag}${classes ? classes : ''}`
}

function detectItemRoot(listEl: any, $: cheerio.CheerioAPI) {
  const allDesc = $(listEl).find('*').toArray()
  const groups = new Map<string, any[]>()
  for (const el of allDesc) {
    const sig = signature(el, $)
    const arr = groups.get(sig) || []
    arr.push(el)
    groups.set(sig, arr)
  }
  let bestGroup: any[] = []
  for (const arr of groups.values()) {
    if (arr.length >= 3 && arr.length > bestGroup.length) bestGroup = arr
  }
  if (bestGroup.length === 0) {
    // fallback: choose most common direct child tag
    const children = $(listEl).children().toArray()
    const tagCount = new Map<string, number>()
    for (const ch of children) {
      const tag = (ch as any).name || 'div'
      tagCount.set(tag, (tagCount.get(tag) || 0) + 1)
    }
    let topTag: string | null = null
    let max = 0
    for (const [tag, cnt] of tagCount.entries()) {
      if (cnt > max) { max = cnt; topTag = tag }
    }
    if (topTag && max >= 2) {
      const first = children.find(ch => (ch as any).name === topTag)
      if (first) return cssPath(first as any, $, listEl, true)
    }
  }
  const candidate = bestGroup[0]
  return candidate ? cssPath(candidate, $, listEl, true) : undefined
}

function pickText(itemEl: any, $: cheerio.CheerioAPI, cands: string[]) {
  for (const sel of cands) {
    const node = $(itemEl).find(sel).first()
    if (node.length) {
      const text = node.text().trim()
      if (text && text.length >= 6) return cssPath(node.get(0)!, $, itemEl, true)
    }
  }
  return undefined
}
function pickHref(itemEl: any, $: cheerio.CheerioAPI, cands: string[]) {
  for (const sel of cands) {
    const node = $(itemEl).find(sel).first()
    if (node.length) {
      const href = node.attr('href')
      if (href) return cssPath(node.get(0)!, $, itemEl, true)
    }
  }
  return undefined
}
function pickImg(itemEl: any, $: cheerio.CheerioAPI, cands: string[]) {
  for (const sel of cands) {
    const node = $(itemEl).find(sel).first()
    if (node.length) {
      const src = node.attr('src')
      if (src) return cssPath(node.get(0)!, $, itemEl, true)
    }
  }
  return undefined
}
function pickDate(itemEl: any, $: cheerio.CheerioAPI, cands: string[]) {
  const dateRegex = /(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?|\d{1,2}[:时]\d{2}|今天|昨日|昨天|分钟前|小时前)/
  for (const sel of cands) {
    const node = $(itemEl).find(sel).first()
    if (node.length) {
      const text = node.text().trim()
      if (dateRegex.test(text)) return cssPath(node.get(0)!, $, itemEl, true)
    }
  }
  return undefined
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const body = await req.json()
    const htmlSnippet: string = body.htmlSnippet || ''
    const sourceUrl: string | undefined = body.sourceUrl
    if (!htmlSnippet.trim()) {
      return NextResponse.json({ error: 'Missing htmlSnippet' }, { status: 400 })
    }
    const $ = cheerio.load(htmlSnippet)
    
    // Determine the list container from the snippet
    // Instead of using the root of the cheerio document (which is html/body),
    // we find the actual user-provided root element.
    let listEl = $('body').children().first().get(0) as any | undefined
    if (!listEl) {
       // fallback if body is empty or parsing failed
       listEl = $.root().children().filter((_, el) => (el as any).type === 'tag').get(0) as any | undefined
    }

    if (!listEl) {
      const wrapped = $(`<div data-wrapper="true">${htmlSnippet}</div>`)
      $('body').append(wrapped)
      listEl = wrapped.get(0) as any
    }

    // Generate list selector based on the listEl's own signature, NOT its path from html/body
    // We assume the snippet IS the list container, or the list container is the root of the snippet.
    const listSig = signature(listEl, $)
    // If listSig is just 'div' or 'ul', it might be too generic.
    // But we have no choice but to trust the user provided a specific enough container or we use its tag.
    // However, if the user provided <div class="news-list">, listSig is div.news-list.
    // We want to use THAT as the list selector.
    const listSelector = listSig || (listEl as any).name || 'div'

    const itemRootSel = detectItemRoot(listEl, $)
    const itemRootEl = itemRootSel ? $(listEl).find(itemRootSel).get(0) : $(listEl).find('article, li, div, a').get(0)
    if (!itemRootEl) {
      return NextResponse.json({ error: 'Cannot detect item container' }, { status: 422 })
    }
    const titleSel = pickText(itemRootEl, $, ['h1','h2','h3','.title','a'])
    const urlSel = pickHref(itemRootEl, $, ['a[href]'])
    const coverSel = pickImg(itemRootEl, $, ['img[src]'])
    let summarySel = pickText(itemRootEl, $, ['.summary','.desc','p'])
    if (summarySel && summarySel === titleSel) summarySel = undefined
    const dateSel = pickDate(itemRootEl, $, ['time','.date','.time','span'])
    const resolveUrlBase = (() => {
      try {
        if (!sourceUrl) return ''
        const u = new URL(sourceUrl)
        return `${u.origin}${u.pathname.endsWith('/') ? u.pathname : u.pathname + '/'}`
      } catch {
        return ''
      }
    })()
    const itemIsAnchor = (itemRootEl as any).name === 'a'
    let finalTitleSel = titleSel
    let finalUrlSel = urlSel
    if (itemIsAnchor) {
      if (!finalUrlSel || finalUrlSel === itemRootSel) {
        finalUrlSel = '' // empty means use the element's own href
      }
      if (!finalTitleSel) {
        const txt = ($(itemRootEl).text() || '').trim()
        if (txt.length >= 4) finalTitleSel = '' // empty means use element's own text
      }
    }
    const result = {
      list: listSelector,
      item: {
        root: itemRootSel,
        title: finalTitleSel,
        url: finalUrlSel,
        cover: coverSel,
        summary: summarySel,
        date: dateSel,
      },
      resolveUrlBase,
    }
    return NextResponse.json(result)
  } catch (e: any) {
    return NextResponse.json({ error: 'Auto select failed', detail: e?.message || String(e) }, { status: 500 })
  }
}
