import { MetadataRoute } from 'next'
import { getPublicSettings } from './lib/settings'

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const isDev = process.env.NODE_ENV === 'development'

  // 本地开发环境：禁止所有搜索引擎爬虫访问，防止开发站点被误收录
  if (isDev) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    }
  }

  // 生产环境：正常 SEO 规则
  const settings = await getPublicSettings()
  const baseUrl = settings.siteUrl || 'https://www.weilai.wang'

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/'],
      },
      {
        userAgent: 'Baiduspider',
        allow: '/',
        disallow: ['/admin/', '/api/'],
      },
      // AI / answer-engine crawlers (GEO): explicitly allowed on public content
      {
        userAgent: [
          'GPTBot',
          'OAI-SearchBot',
          'ChatGPT-User',
          'ClaudeBot',
          'Claude-SearchBot',
          'Claude-User',
          'PerplexityBot',
          'Perplexity-User',
          'Google-Extended',
          'Applebot-Extended',
          'Bytespider',
        ],
        allow: '/',
        disallow: ['/admin/', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  }
}
