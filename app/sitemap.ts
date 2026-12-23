import { MetadataRoute } from 'next'
import { getPublicSettings } from './lib/settings'
import { prisma } from './lib/prisma'
import { getHotTags } from './actions/get-hot-tags'
import { readGalleryStories } from './lib/gallery-stories'

export const revalidate = 3600

const validPastDate = (value: string | Date | null | undefined) => {
  if (!value) return undefined

  const date = new Date(value)
  const now = Date.now()
  return !Number.isNaN(date.getTime()) && date.getTime() <= now ? date : undefined
}

const latestDate = (dates: Array<Date | undefined>) => {
  const validDates = dates.filter((date): date is Date => Boolean(date))
  return validDates.length
    ? new Date(Math.max(...validDates.map((date) => date.getTime())))
    : undefined
}

const parseTags = (tags: string | null) => {
  if (!tags) return []

  try {
    const parsed = JSON.parse(tags)
    return Array.isArray(parsed)
      ? parsed.filter((tag): tag is string => typeof tag === 'string' && Boolean(tag.trim())).map((tag) => tag.trim())
      : []
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let settings;
  try {
    settings = await getPublicSettings();
  } catch (e) {
    console.error('Failed to get settings for sitemap:', e);
    settings = { siteUrl: 'https://www.weilai.wang' };
  }
  
  const baseUrl = settings.siteUrl || 'https://www.weilai.wang'

  // Dynamic routes: Hot Articles (Latest 1000)
  const articleRoutes: MetadataRoute.Sitemap = [];
  const articleDates: Date[] = []
  const tagDates = new Map<string, Date>()
  try {
    const articles = await prisma.hotarticle.findMany({
      where: { status: 'published' },
      select: { id: true, tags: true, updatedAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    })

    articleRoutes.push(...articles.map((article) => {
      const lastModified = validPastDate(article.updatedAt) || validPastDate(article.createdAt)
      if (lastModified) {
        articleDates.push(lastModified)
        parseTags(article.tags).forEach((tag) => {
          const current = tagDates.get(tag)
          if (!current || current < lastModified) tagDates.set(tag, lastModified)
        })
      }

      return {
        url: `${baseUrl}/hot/${article.id}`,
        lastModified,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      }
    }))
  } catch (e) {
    console.error('Failed to fetch articles for sitemap:', e);
  }
  
  // Dynamic routes: Updates (Latest 100)
  const updateRoutes: MetadataRoute.Sitemap = [];
  const updateDates: Date[] = []
  try {
    const updates = await prisma.update.findMany({
        where: { id: { notIn: [4081, 4082, 4083] }, redirectTo: null },
        select: { id: true, tags: true, date: true },
        orderBy: { date: 'desc' },
        take: 100
    })

    updateRoutes.push(...updates.map((update) => {
      const lastModified = validPastDate(update.date)
      if (lastModified) {
        updateDates.push(lastModified)
        parseTags(update.tags).forEach((tag) => {
          const current = tagDates.get(tag)
          if (!current || current < lastModified) tagDates.set(tag, lastModified)
        })
      }

      return {
        url: `${baseUrl}/updates/${update.id}`,
        lastModified,
        changeFrequency: 'monthly' as const,
        priority: 0.5
      }
    }))
  } catch (e) {
    console.error('Failed to fetch updates for sitemap:', e);
  }

  // Dynamic routes: Thoughts (Latest 100)
  const thoughtRoutes: MetadataRoute.Sitemap = [];
  const thoughtDates: Date[] = []
  try {
    const thoughts = await prisma.thought.findMany({
        where: { redirectTo: null },
        select: { slug: true, tags: true, date: true },
        orderBy: { date: 'desc' },
        take: 100
    })

    thoughtRoutes.push(...thoughts.map((thought) => {
      const lastModified = validPastDate(thought.date)
      if (lastModified) {
        thoughtDates.push(lastModified)
        parseTags(thought.tags).forEach((tag) => {
          const current = tagDates.get(tag)
          if (!current || current < lastModified) tagDates.set(tag, lastModified)
        })
      }

      return {
        url: `${baseUrl}/thoughts/${thought.slug}`,
        lastModified,
        changeFrequency: 'monthly' as const,
        priority: 0.5
      }
    }))
  } catch (e) {
    console.error('Failed to fetch thoughts for sitemap:', e);
  }

  const pageDates = new Map<string, Date>()
  try {
    const pages = await prisma.singlepage.findMany({
      where: { slug: { in: ['about-platform', 'contact-me', 'about-author', 'editorial-policy', 'ai-image-editor'] } },
      select: { slug: true, updatedAt: true },
    })
    pages.forEach((page) => {
      const date = validPastDate(page.updatedAt)
      if (date) pageDates.set(page.slug, date)
    })
  } catch (e) {
    console.error('Failed to fetch single-page dates for sitemap:', e)
  }

  // Fixed content-revision dates are explicit and stable; unlike request time they do not change on every sitemap fetch.
  const aboutRevision = validPastDate('2026-10-27T14:50:10+08:00')
  const policyRevision = validPastDate('2026-10-27T14:33:00+08:00')
  const linksRevision = validPastDate('2026-11-05T22:55:00+08:00')
  const toolRevision = validPastDate('2026-09-03T19:24:26+08:00')

  const galleryStories = (await readGalleryStories().catch(() => [])).filter((story) => story.isVisible)
  const galleryDates = galleryStories.map((story) => validPastDate(story.updatedAt) || validPastDate(story.createdAt))
  const galleryRoutes: MetadataRoute.Sitemap = galleryStories.map((story) => ({
    url: `${baseUrl}/gallery/${story.id}`,
    lastModified: validPastDate(story.updatedAt) || validPastDate(story.createdAt),
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  // Static route dates come from the page source mtime and the content each listing renders.
  const routes: MetadataRoute.Sitemap = [
    { route: '', lastModified: latestDate([...articleDates, ...updateDates, ...thoughtDates, ...galleryDates]) },
    { route: '/en', lastModified: validPastDate('2026-10-28T10:00:00+08:00') },
    { route: '/hot', lastModified: latestDate(articleDates) },
    { route: '/about', lastModified: latestDate([pageDates.get('about-platform'), aboutRevision]) },
    { route: '/contact', lastModified: pageDates.get('contact-me') },
    { route: '/about/author', lastModified: pageDates.get('about-author') },
    { route: '/editorial-policy', lastModified: pageDates.get('editorial-policy') || policyRevision },
    { route: '/links', lastModified: linksRevision },
    { route: '/tools/ai-image-editor', lastModified: pageDates.get('ai-image-editor') || toolRevision },
    { route: '/updates', lastModified: latestDate(updateDates) },
    { route: '/thoughts', lastModified: latestDate(thoughtDates) },
    { route: '/gallery', lastModified: latestDate(galleryDates) },
  ].map(({ route, lastModified }) => ({
    url: `${baseUrl}${route}`,
    lastModified,
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : route === '/en' ? 0.9 : 0.8,
  }))

  // Dynamic routes: Tags
  const tagRoutes: MetadataRoute.Sitemap = [];
  try {
    const tags = await getHotTags(50)
    // 仅把真实挂在文章、动态或想法上的标签写入 sitemap；默认推荐且没有内容的标签不生成标签页 URL。
    const renderableTags = tags.filter((tag) => tagDates.has(tag))
    tagRoutes.push(...renderableTags.map((tag) => ({
      url: `${baseUrl}/tags/${encodeURIComponent(tag)}`,
      lastModified: tagDates.get(tag),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })))
  } catch (e) {
    console.error('Failed to fetch tags for sitemap:', e);
  }

  return [...routes, ...galleryRoutes, ...articleRoutes, ...updateRoutes, ...thoughtRoutes, ...tagRoutes]
}
