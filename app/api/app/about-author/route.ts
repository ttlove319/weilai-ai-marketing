import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET() {
    try {
        // Try to fetch from singlepage table first (same as PC /about/author)
        const page = await prisma.singlepage.findUnique({
            where: { slug: 'about-author' },
        });

        if (page) {
            // Parse features
            let features: any[] = [];
            try {
                features = page.features 
                    ? (typeof page.features === 'string' ? JSON.parse(page.features) : page.features) 
                    : [];
            } catch (e) {
                console.error('Error parsing features:', e);
            }

            // Helper to find feature value by title
            const getVal = (title: string) => features.find(f => f?.title === title || (title === '背景音乐' && f?.title === '音乐'))?.description;

            const name = getVal('姓名') || page.title;
            const avatar = getVal('头像');
            const musicUrl = getVal('背景音乐');
            
            // For bio, prefer '个人简介' feature, fallback to content (stripped of HTML)
            let bio = getVal('个人简介');
            if (!bio && page.content) {
                bio = page.content.replace(/<[^>]+>/g, '').slice(0, 150) + '...';
            }

            const history = getVal('开发历程') || '';
            const contact = getVal('联系方式') || '';

            return NextResponse.json({
                name,
                avatar: avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
                bio: bio || '暂无简介',
                history,
                contact,
                musicUrl
            });
        }

        // Fallback to previous logic if singlepage not found
        const settings = await prisma.settings.findFirst();
        const contact = await prisma.contact.findFirst();
        const admin = await prisma.adminuser.findFirst({
            orderBy: { id: 'asc' }
        });

        return NextResponse.json({
            name: settings?.author || admin?.name || 'Mr. Dou',
            avatar: admin?.avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
            bio: settings?.siteDescription || '我是一名热衷于人工智能和前端开发的工程师。致力于将前沿的 AI 技术与直观的用户界面相结合，创造出色的用户体验。',
            history: '从零开始构建，历经多次迭代，最终打造出这个集成了最新 AI 技术的智能平台。', 
            contact: contact ? `Email: ${contact.email}` : '欢迎通过邮件或社交媒体与我联系，交流技术心得或合作机会。'
        });

    } catch (e) {
        console.error('Fetch author info error:', e);
        return NextResponse.json({ error: 'Failed to fetch author info' }, { status: 500 });
    }
}
