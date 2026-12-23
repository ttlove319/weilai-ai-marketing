import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // 1. Fetch manual banners
    const manualBanners = await prisma.banner.findMany({
      where: { isVisible: true },
      orderBy: { order: 'asc' },
    });

    // 2. Fetch pinned posts with cover images
    const pinnedPosts = await prisma.userpost.findMany({
      where: {
        isTop: true,
        coverImage: { not: null },
        // Only show published posts. Assuming 'published' or 'active' is the status.
        // If status field is strictly 'published', use that.
        // If status can be anything, maybe check if it's NOT 'pending' or 'draft'.
        // For safety, let's assume 'published'.
        status: 'published'
      },
      orderBy: { createdAt: 'desc' },
      take: 5
    });

    // 3. Transform to BannerItem format
    const bannerItems = [
      ...manualBanners.map(b => ({
        id: `banner-${b.id}`,
        title: b.title,
        subtitle: b.subtitle || '',
        image: b.image,
        link: b.link || '#',
        type: 'manual',
        order: b.order,
        animationDuration: b.animationDuration ?? 6,
        playSound: b.playSound ?? false,
        tagHeading: b.tagHeading,
        tags: Array.isArray(b.tags) ? b.tags.filter((tag): tag is string => typeof tag === 'string') : [],
        tagLink: b.tagLink
      })),
      ...pinnedPosts.map(p => ({
        id: `post-${p.id}`,
        title: p.title,
        subtitle: p.content.substring(0, 100).replace(/[#*`]/g, '') + '...', // Simple excerpt
        image: p.coverImage!,
        link: `/posts/${p.id}`,
        type: 'post',
        order: 100, // Pinned posts come after manual banners by default, unless manual banners have higher order
        animationDuration: 6,
        playSound: false,
        tagHeading: null,
        tags: [],
        tagLink: null
      }))
    ];

    // 4. Sort by order
    bannerItems.sort((a, b) => a.order - b.order);

    return NextResponse.json(bannerItems);
  } catch (error) {
    // console.error('Error fetching banners:', error);
    return NextResponse.json({ error: 'Failed to fetch banners' }, { status: 500 });
  }
}
