import { prisma } from '@/app/lib/prisma';
import Link from 'next/link';
import { Flame } from 'lucide-react';

interface PopularListProps {
    type: 'hot' | 'update' | 'thought';
    title?: string;
}

export default async function PopularList({ type, title = "热门推荐" }: PopularListProps) {
    const prefix = type === 'hot' ? '/hot/' : type === 'update' ? '/updates/' : '/thoughts/';
    
    // 1. Get top visited paths for this type (last 30 days)
    let topPaths = [];
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    try {
        topPaths = await prisma.visitor.groupBy({
            by: ['path'],
            where: {
                path: {
                    startsWith: prefix
                },
                visitTime: {
                    gte: thirtyDaysAgo
                }
            },
            _count: {
                path: true
            },
            orderBy: {
                _count: {
                    path: 'desc'
                }
            },
            take: 5
        });
    } catch (e) {
        // console.error('[PopularList] Failed to fetch top paths:', e);
        return null;
    }

    if (topPaths.length === 0) return null;

    // 2. Extract IDs/Slugs and fetch Titles
    const items = [];
    for (const p of topPaths) {
        const idStr = p.path.replace(prefix, '');
        if (!idStr) continue;

        let itemData = null;
        try {
            if (type === 'hot') {
                const id = parseInt(idStr);
                if (!isNaN(id)) {
                    // 用 findFirst + 状态过滤，避免已下线文章仍出现在「热门」榜里（点进去 404）
                    itemData = await prisma.hotarticle.findFirst({
                        where: { id, status: 'published', deletedAt: null },
                        select: { title: true }
                    });
                }
            } else if (type === 'update') {
                const id = parseInt(idStr);
                if (!isNaN(id)) {
                    itemData = await prisma.update.findUnique({
                        where: { id },
                        select: { title: true }
                    });
                }
            } else if (type === 'thought') {
                // Thoughts use slug
                itemData = await prisma.thought.findUnique({
                    where: { slug: idStr },
                    select: { title: true }
                });
            }

            if (itemData && itemData.title) {
                items.push({
                    title: itemData.title,
                    path: p.path,
                    count: p._count.path
                });
            }
        } catch (e) {
            // console.error('Error fetching popular item:', e);
        }
    }

    if (items.length === 0) return null;

    return (
        <div 
            className="bg-[#0f1d4a] backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden mb-6"
            suppressHydrationWarning
        >
            <div className="px-6 pt-4 pb-2" suppressHydrationWarning>
                <h3 
                    className="text-2xl font-bold text-white flex items-center gap-2"
                    suppressHydrationWarning
                >
                    <Flame size={18} className="text-red-500" />
                    {title}
                </h3>
            </div>
            <div className="flex flex-col max-h-[400px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-gradient-to-b [&::-webkit-scrollbar-thumb]:from-purple-500 [&::-webkit-scrollbar-thumb]:to-blue-500 [&::-webkit-scrollbar-thumb]:rounded-full" suppressHydrationWarning>
                {items.map((item) => (
                    <Link 
                        key={item.path} 
                        href={item.path}
                        prefetch={false}
                        className="block group relative px-6 py-4 hover:bg-gradient-to-r hover:from-purple-500/10 hover:to-blue-500/10 transition-all border-t border-white/5 first:border-t-0"
                        suppressHydrationWarning
                    >
                        <h4 className="text-gray-300 group-hover:text-purple-400 transition-colors font-medium mb-2 line-clamp-2 text-lg" suppressHydrationWarning>
                            {item.title}
                        </h4>
                        <div 
                            className="text-sm text-gray-500"
                            suppressHydrationWarning
                        >
                            {item.count} 次阅读
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
