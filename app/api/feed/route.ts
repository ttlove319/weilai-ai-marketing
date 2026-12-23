import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { readGalleryStories } from '@/app/lib/gallery-stories';

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')       // Remove complete HTML tags
    .replace(/<[^>]*$/gm, '')     // Remove truncated tags at line end
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractImages(content: string | null): string[] {
  if (!content) return [];
  const images: string[] = [];
  
  // Match HTML img tags
  const htmlRegex = /<img[^>]+src="([^">]+)"/g;
  let match;
  while ((match = htmlRegex.exec(content)) !== null) {
    if (match[1] && !images.includes(match[1])) {
      images.push(match[1]);
    }
  }
  
  // Match Markdown images
  const mdRegex = /!\[.*?\]\((.*?)\)/g;
  while ((match = mdRegex.exec(content)) !== null) {
    if (match[1] && !images.includes(match[1])) {
      images.push(match[1]);
    }
  }
  
  return images;
}

function getSecureUrl(url: string | null): string | undefined {
  if (!url) return undefined;
  if (url.includes('tasxeofyu.hd-bkt.clouddn.com') && url.startsWith('http://')) {
      return `/api/video-proxy?url=${encodeURIComponent(url)}`;
  }
  if (url.startsWith('http://')) {
    return url.replace('http://', 'https://');
  }
  return url;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '10');
  const q = searchParams.get('q');
  
  // To ensure correct global sorting, we need to fetch enough items from each source
  // This is a simplified aggregation strategy
  const fetchLimit = page * limit;

  try {
    const hotArticleWhere: any = { status: 'published', deletedAt: null };
    const updateWhere: any = { redirectTo: null };
    const thoughtWhere: any = { redirectTo: null };
    const userPostWhere: any = { status: 'published' };

    if (q) {
      hotArticleWhere.OR = [
        { title: { contains: q } }
      ];
      updateWhere.OR = [
        { title: { contains: q } }
      ];
      thoughtWhere.OR = [
        { title: { contains: q } }
      ];
      userPostWhere.OR = [
        { title: { contains: q } }
      ];
    }

    const [hotArticles, updates, thoughts, userPosts, galleryStories, visitorCounts] = await Promise.all([
      // 1. Hot Articles
      prisma.hotarticle.findMany({
        where: hotArticleWhere,
        orderBy: [
          { isSticky: 'desc' },
          { createdAt: 'desc' }
        ],
        take: fetchLimit,
        select: {
          id: true,
          title: true,
          summary: true,
          content: true,
          coverImage: true,
          author: true,
          createdAt: true,
          publishedAt: true,
          isSticky: true
        }
      }),
      // 2. Updates
      prisma.update.findMany({
        where: updateWhere,
        orderBy: [
          { isSticky: 'desc' },
          { date: 'desc' }
        ],
        take: fetchLimit,
        select: {
          id: true,
          title: true,
          content: true,
          date: true,
          coverImage: true,
          videoUrl: true,
          isSticky: true
        }
      }),
      // 3. Thoughts
      prisma.thought.findMany({
        where: thoughtWhere,
        orderBy: [
          { isSticky: 'desc' },
          { date: 'desc' }
        ],
        take: fetchLimit,
        select: {
          id: true,
          title: true,
          summary: true,
          content: true,
          coverImage: true,
          date: true,
          slug: true,
          isSticky: true
        }
      }),
      // 4. User Posts
      prisma.userpost.findMany({
        where: userPostWhere,
        orderBy: [
          { isTop: 'desc' },
          { createdAt: 'desc' }
        ],
        take: fetchLimit,
        include: {
          user: {
            select: {
              nickname: true,
              avatar: true
            }
          }
        }
      }),
      readGalleryStories(),
      // Aggregate page visits once for all feed types. This avoids N+1 queries.
      prisma.visitor.groupBy({
        by: ['path'],
        where: {
          OR: [
            { path: { startsWith: '/hot/' } },
            { path: { startsWith: '/updates/' } },
            { path: { startsWith: '/thoughts/' } },
            { path: { startsWith: '/gallery/' } }
          ]
        },
        _count: { _all: true }
      })
    ]);

    const viewCountByPath = new Map(
      visitorCounts.map(item => [item.path, item._count._all])
    );

    // Normalize data
    const normalizedHotArticles = hotArticles.map(item => {
      const extractedImages = extractImages(item.content);
      return {
        id: `hot-${item.id}`,
        title: item.title,
        excerpt: stripHtml(item.summary || item.content?.substring(0, 100) || ''),
        author: {
          name: item.author || 'Weilai Team',
          avatar: ''
        },
        category: '热点',
        publishDate: item.publishedAt ? new Date(item.publishedAt).toISOString() : item.createdAt.toISOString(),
        timestamp: item.publishedAt ? new Date(item.publishedAt).getTime() : new Date(item.createdAt).getTime(),
        imageUrl: item.coverImage || extractedImages[0] || undefined,
        images: extractedImages,
        readTime: '5 min', // Estimate or calculate
        views: viewCountByPath.get(`/hot/${item.id}`) || 0,
        link: `/hot/${item.id}`,
        isSticky: item.isSticky
      };
    });

    const normalizedUpdates = updates.map(item => {
      const extractedImages = extractImages(item.content);
      return {
        id: `update-${item.id}`,
        title: item.title || 'System Update',
        excerpt: stripHtml(item.content || ''),
        author: {
          name: 'System',
          avatar: ''
        },
        category: '动态',
        publishDate: new Date(item.date).toISOString(),
        timestamp: new Date(item.date).getTime(),
        readTime: '2 min',
        views: viewCountByPath.get(`/updates/${item.id}`) || 0,
        imageUrl: getSecureUrl(item.coverImage) || getSecureUrl(extractedImages[0]) || undefined,
        videoUrl: getSecureUrl(item.videoUrl) || undefined,
        images: extractedImages,
        link: `/updates/${item.id}`,
        isSticky: item.isSticky
      };
    });

    const normalizedThoughts = thoughts.map(item => {
      const extractedImages = extractImages(item.content);
      return {
        id: `thought-${item.id}`,
        title: item.title,
        excerpt: stripHtml(item.summary || item.content.substring(0, 100)),
        author: {
          name: 'Thinker',
          avatar: ''
        },
        category: '畅想',
        publishDate: new Date(item.date).toISOString(),
        timestamp: new Date(item.date).getTime(),
        imageUrl: item.coverImage || extractedImages[0] || undefined,
        images: extractedImages,
        readTime: '8 min',
        views: viewCountByPath.get(`/thoughts/${item.slug || item.id}`) || 0,
        link: `/thoughts/${item.slug || item.id}`,
        isSticky: item.isSticky
      };
    });

    const normalizedUserPosts = userPosts.map(item => {
      const extractedImages = extractImages(item.content);
      return {
        id: `post-${item.id}`,
        title: item.title,
        excerpt: stripHtml(item.content.substring(0, 100)),
        author: {
          name: item.user.nickname || 'User',
          avatar: item.user.avatar || ''
        },
        category: '动态', // Group user posts under dynamic/updates or keep as user post
        publishDate: item.createdAt.toISOString(),
        timestamp: item.createdAt.getTime(),
        imageUrl: item.coverImage || extractedImages[0] || undefined,
        images: extractedImages,
        readTime: '3 min',
        views: viewCountByPath.get(`/hot/${100000 + item.id}`) || 0,
        link: `/hot/${100000 + item.id}`,
        isSticky: item.isTop
      };
    });

    // Normal published 图文动态 are part of the article stream. Only pinned
    // items remain in the service-and-case carousel at the top of the homepage.
    const normalizedGalleryStories = galleryStories
      .filter((item) => item.isVisible && !item.isPinned)
      .filter((item) => !q || item.title.includes(q) || item.description.includes(q) || item.highlights.some((tag) => tag.includes(q)))
      .map((item) => ({
        id: `gallery-${item.id}`,
        title: item.title,
        excerpt: item.description,
        content: item.content || '',
        author: { name: '未来已来', avatar: '' },
        category: '案例',
        publishDate: item.createdAt,
        timestamp: new Date(item.createdAt).getTime(),
        imageUrl: getSecureUrl(item.image),
        images: [item.image],
        miniProgramImage: item.miniProgramImage ? getSecureUrl(item.miniProgramImage) : undefined,
        readTime: '3 min',
        views: viewCountByPath.get(`/gallery/${item.id}`) || 0,
        link: `/gallery/${item.id}`,
        isSticky: false,
      }));

    const normalizedStaticPages = q
      ? [
          {
            id: 'page-about',
            title: '关于未来已来',
            excerpt: '了解未来已来 AI 门户的平台使命、愿景与人工智能应用落地服务。',
            keywords: ['关于我们', '关于平台', '未来已来', '平台介绍', '平台使命'],
            link: '/about',
          },
          {
            id: 'page-about-author',
            title: '关于我｜豆宝平',
            excerpt: '认识豆宝平（豆宝平AI），AI 全栈开发者与 AIGC 创作者。',
            keywords: ['关于我', '关于作者', '豆宝平', '豆宝平AI', '作者介绍'],
            link: '/about/author',
          },
        ]
          .filter((item) => {
            const keyword = q.trim().toLowerCase();
            return [item.title, item.excerpt, ...item.keywords].some((value) => value.toLowerCase().includes(keyword));
          })
          .map(({ keywords: _keywords, ...item }) => ({
            ...item,
            author: { name: '未来已来', avatar: '' },
            category: '页面',
            publishDate: new Date().toISOString(),
            timestamp: Date.now(),
            images: [] as string[],
            readTime: '1 min',
            views: 0,
            isSticky: false,
          }))
      : [];

    // Combine and sort
    const allItems = [
      ...normalizedHotArticles,
      ...normalizedUpdates,
      ...normalizedThoughts,
      ...normalizedUserPosts,
      ...normalizedGalleryStories,
      ...normalizedStaticPages
    ].sort((a, b) => {
      // Sort by sticky first (descending), then by timestamp (descending)
      if (a.isSticky !== b.isSticky) {
        return a.isSticky ? -1 : 1;
      }
      return b.timestamp - a.timestamp;
    });

    // Paginate
    const start = (page - 1) * limit;
    const paginatedItems = allItems.slice(start, start + limit);
    const hasMore = allItems.length > start + limit;

    // Remove timestamp from response if not needed by frontend type, but it's harmless
    const responseItems = paginatedItems.map(({ timestamp, ...item }) => item);

    return NextResponse.json({
      data: responseItems,
      hasMore,
      page
    });

  } catch (error) {
    // console.error('Feed fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch feed' }, { status: 500 });
  }
}
