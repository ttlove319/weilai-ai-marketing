import { NextResponse } from 'next/server'
import * as cheerio from 'cheerio'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const url = searchParams.get('url')
  if (!url) return NextResponse.json({ error: 'Missing url' }, { status: 400 })
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    const html = await res.text()
    const $ = cheerio.load(html)
    $('script').remove()
    const u = new URL(url)
    const baseHref = `${u.origin}${u.pathname.endsWith('/') ? u.pathname : u.pathname + '/'}`
    const absolutize = (href: string | undefined) => {
      if (!href) return ''
      try {
        return new URL(href, baseHref).toString()
      } catch {
        return href
      }
    }
    // Inline external stylesheets
    const links = $('link[rel="stylesheet"]')
    const maxStyles = Math.min(links.length, 15)
    for (let i = 0; i < maxStyles; i++) {
      const el = links.eq(i)
      const href = absolutize(el.attr('href'))
      try {
        const cssRes = await fetch(href, { headers: { 'User-Agent': 'Mozilla/5.0' } })
        if (!cssRes.ok) continue
        let cssText = await cssRes.text()
        // Rewrite url(...) inside CSS to absolute
        cssText = cssText.replace(/url\((['"]?)([^'")]+)\1\)/g, (_m, q, p) => {
          const trimmed = p.trim()
          if (/^(data:|https?:)/i.test(trimmed)) return `url(${q}${trimmed}${q})`
          return `url(${q}${absolutize(trimmed)}${q})`
        })
        // Replace link with style
        el.replaceWith(`<style data-inlined="true">${cssText}</style>`)
      } catch {
        // Ignore single stylesheet fetch errors
      }
    }
    // Inject base for relative links in HTML
    const baseTag = `<base href="${baseHref}">`
    const out = $.html().replace('<head>', `<head>${baseTag}`)
    return new NextResponse(out, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch preview' }, { status: 500 })
  }
}
