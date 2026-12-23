const cheerio = require('cheerio');
const { URL } = require('url');

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return await res.text();
}

function cleanBaseUrl(raw) {
  return String(raw || '')
    .replace(/[`'"]/g, '')
    .trim();
}

function resolveUrl(base, href) {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

async function main() {
  const rule = {
    list: 'div.flex-1.leftPart',
    item: {
      root: 'div.grid.grid-cols-1 > a',
      content: 'div.mdBorderMain.mainRadius > div.articleContent',
    },
    resolveUrlBase: ' https://news.aibase.cn/news/ ',
  };

  const baseUrl = cleanBaseUrl(rule.resolveUrlBase);
  console.log('Base URL:', baseUrl);

  let html;
  try {
    html = await fetchText(baseUrl);
  } catch (e) {
    console.error('Fetch base URL failed:', e.message);
    return;
  }

  const $ = cheerio.load(html);
  const $list = $(rule.list);
  const items = [];

  if ($list.length) {
    $list.find(rule.item.root).each((_, el) => {
      const a = $(el).closest('a');
      const href = a.attr('href');
      if (href) {
        const url = resolveUrl(baseUrl, href);
        items.push(url);
      }
    });
  }

  console.log('Matched items via selectors:', items.length);
  if (items.length === 0) {
    console.log(
      'No items matched. The page is Nuxt-rendered; selectors likely apply after hydration.'
    );
    // Fallback: try to discover article detail URLs by scanning for "/news/{id}" in payload
    const origin = (() => {
      try {
        return new URL(baseUrl).origin;
      } catch {
        return 'https://news.aibase.cn';
      }
    })();
    const matches = html.match(/\/news\/(\d{4,6})/g) || [];
    const detailUrls = Array.from(new Set(matches)).map((p) =>
      resolveUrl(origin, p)
    );
    console.log('Discovered potential detail URLs from payload:', detailUrls.length);
    // Prefer unique and recent ones
    items.push(...detailUrls.slice(0, 5));
  }

  const results = [];
  for (const url of items.slice(0, 5)) {
    let page;
    try {
      page = await fetchText(url);
    } catch (e) {
      console.error('Fetch article failed:', url, e.message);
      continue;
    }
    const $p = cheerio.load(page);
    let content = $p(rule.item.content).text().trim();
    let title = $p('title').text().trim();

    if (!content) {
      // Attempt to extract from embedded Nuxt payload "description"
      const nuxtData = $p('script[data-nuxt-data="nuxt-app"]').html() || '';
      const descMatch = nuxtData.match(
        /\"description\":\\s*(\"[\\s\\S]*?\")/m
      );
      if (descMatch) {
        try {
          content = JSON.parse(descMatch[1])
            .replace(/\\u003C/g, '<')
            .replace(/\\u003E/g, '>')
            .replace(/\\u0026/g, '&')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\\s+/g, ' ')
            .trim();
        } catch {}
      }
      const titleMatch = nuxtData.match(/\"title\":\\s*(\"[\\s\\S]*?\")/m);
      if (titleMatch && !title) {
        try {
          title = JSON.parse(titleMatch[1]).trim();
        } catch {}
      }
    }

    results.push({
      url,
      title: title || '(no title)',
      contentLength: content.length,
      contentPreview: content.slice(0, 200),
    });
  }

  console.log(
    JSON.stringify(
      {
        baseUrl,
        selectorItemsCount: items.length,
        articlesTested: results.length,
        articles: results,
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
