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

function cssPath(el: any, $: cheerio.CheerioAPI) {
  const segments: string[] = []
  let node: any | undefined = el
  while (node && node.type === 'tag') {
    const $node = $(node)
    const tag = node.tagName?.toLowerCase() || 'div'
    const id = $node.attr('id')
    const classList = getStableClasses($node)
    let segment = id ? `#${cssEscape(id)}` : `${tag}${classList}`
    
    // Check if this selector is unique enough in the whole document
    if (id) {
        // IDs are supposed to be unique
        segments.unshift(segment)
        break
    }
    
    // Add nth-child if needed for uniqueness among siblings
    const parent = node.parent
    if (parent && parent.type === 'tag') {
      const $parent = $(parent)
      const siblings = $parent.children().filter((_, s) => (s as any).name === (node as any).name)
      if (siblings.length > 1) {
         // Only add nth-child if it's not the only child of that tag type
         // But for content container, we usually prefer class names over nth-child if possible
         if (!classList && siblings.length > 1) {
            const index = $parent.children().index(node)
            segment += `:nth-child(${index + 1})`
         }
      }
    }
    segments.unshift(segment)
    node = parent as any | undefined
    if (node && node.type === 'root') break
  }
  return segments.join(' > ')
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
    if (!htmlSnippet.trim()) {
      return NextResponse.json({ error: 'Missing htmlSnippet' }, { status: 400 })
    }
    
    const $ = cheerio.load(htmlSnippet)
    
    // Heuristics to find the content container
    // 1. Look for tags with many <p> children
    // 2. Look for tags with high text content length
    // 3. Look for common class names/ids
    
    let bestCandidate: any | null = null
    let maxScore = 0
    
    $('*').each((_, el) => {
        if (el.type !== 'tag') return
        const $el = $(el)
        
        // Skip common non-content tags
        if (['script', 'style', 'nav', 'header', 'footer', 'svg', 'path', 'button', 'input', 'select'].includes(el.tagName.toLowerCase())) return
        
        let score = 0
        const textLen = $el.text().trim().length
        const pCount = $el.find('p').length
        const imgCount = $el.find('img').length
        
        // Base score on text length
        if (textLen > 100) score += Math.min(textLen / 10, 100)
        
        // Boost for paragraphs (strong signal for article content)
        score += pCount * 20
        
        // Boost for images mixed with text
        if (textLen > 200) score += imgCount * 10
        
        // Boost for common naming conventions
        const id = $el.attr('id') || ''
        const cls = $el.attr('class') || ''
        const combined = (id + ' ' + cls).toLowerCase()
        
        if (/article|content|post|entry|detail|news|txt/.test(combined)) score += 50
        if (/sidebar|menu|nav|comment|footer|header|ad|related/.test(combined)) score -= 50
        
        // Penalize if it contains too many links relative to text (likely a link list, not content)
        const linkTextLen = $el.find('a').text().length
        if (textLen > 0 && linkTextLen / textLen > 0.5) score -= 50
        
        if (score > maxScore) {
            maxScore = score
            bestCandidate = el
        }
    })
    
    if (bestCandidate) {
        // Optimization: if the best candidate is inside <body> and is the only direct child or wrapper, 
        // we might want to return a selector relative to the snippet provided.
        // But usually we want a selector that works on the full page.
        // Since we only have the snippet, we try to generate a stable selector from it.
        // Users often paste the "Main Content Div" itself.
        
        // If the snippet IS the content div (e.g. user pasted <div class="content">...</div>),
        // then $('body').children().first() is likely the candidate.
        
        const rootChild = $('body').children().first().get(0)
        
        let selector = ''
        if (rootChild === bestCandidate) {
            // The user pasted the content div itself
             const $node = $(bestCandidate)
             const tag = bestCandidate.tagName.toLowerCase()
             const id = $node.attr('id')
             const classList = getStableClasses($node)
             if (id) selector = `#${cssEscape(id)}`
             else if (classList) selector = `${tag}${classList}`
             else selector = tag // Fallback, might be too generic but best we can do
        } else {
             // The candidate is nested
             selector = cssPath(bestCandidate, $)
             // Clean up selector: remove 'html > body >' prefix if present since cheerio adds it
             selector = selector.replace(/^html > body > /, '')
        }
        
        return NextResponse.json({ selector })
    }
    
    return NextResponse.json({ error: 'Could not identify content container' }, { status: 404 })
  } catch (e: any) {
    return NextResponse.json({ error: 'Auto select failed', detail: e?.message || String(e) }, { status: 500 })
  }
}