import { prisma } from './prisma';
import { ContentData } from '../types';
import { cache } from 'react';
import { processHtmlContent } from './image-downloader';
import { isInstalled } from './is-installed';

export const getContent = cache(async function getContent(): Promise<ContentData> {
  const emptyContent: ContentData = {
    hero: { title: "未来已来", subtitle: "AI 门户系统" },
    home: { paragraphs: ["系统加载中..."] },
    intro: { paragraphs: ["系统加载中..."] },
    updates: [],
    thoughts: [],
    skills: { frontend: [], backend: [] },
    contact: { email: "", github: "", githubLink: "" }
  };

  // Consistent with prisma.ts: if installed, trust the DB connection
  if (!isInstalled()) {
      const dbUrl = process.env.DATABASE_URL || '';
      if (!dbUrl || dbUrl.includes('your_db_user') || dbUrl.includes('placeholder')) {
        return emptyContent;
      }
  }

  try {
    const [
      hero,
      home,
      intro,
      updates,
      userUpdates,
      thoughts,
      frontendSkills,
      backendSkills,
      contact
    ] = await Promise.all([
      prisma.hero.findFirst(),
      prisma.home.findFirst(),
      prisma.intro.findFirst(),
      prisma.update.findMany({ where: { redirectTo: null }, orderBy: { date: 'desc' }, take: 50 }),
      prisma.userpost.findMany({ 
          where: { categoryId: 'updates', status: 'published' },
          orderBy: { createdAt: 'desc' },
          take: 50
      }),
      prisma.thought.findMany({ where: { redirectTo: null }, orderBy: { date: 'desc' }, take: 5 }),
      prisma.skill.findMany({ where: { category: 'frontend' } }),
      prisma.skill.findMany({ where: { category: 'backend' } }),
      prisma.contact.findFirst()
    ]);

    if (!hero || !home || !intro || !contact) {
      return emptyContent;
    }

    return {
      hero: {
        title: hero.title,
        subtitle: hero.subtitle,
      },
      home: {
      paragraphs: (() => {
        try {
          return home.paragraphs ? JSON.parse(home.paragraphs) : ["内容加载中..."];
        } catch (e) {
          console.error('Error parsing home.paragraphs:', e, 'Value:', home.paragraphs);
          return ["内容格式错误"];
        }
      })(),
    },
    intro: {
      paragraphs: (() => {
        try {
          return intro.paragraphs ? JSON.parse(intro.paragraphs) : ["内容加载中..."];
        } catch (e) {
          console.error('Error parsing intro.paragraphs:', e, 'Value:', intro.paragraphs);
          return ["内容格式错误"];
        }
      })(),
      name: intro.name || undefined,
      avatar: intro.avatar || undefined,
    },
      updates: [
        ...updates.map(u => ({
            id: u.id,
            date: u.date,
            title: u.title || undefined,
            content: u.content,
            body: u.body || undefined,
            type: u.type,
            isSticky: u.isSticky,
            tags: u.tags,
            videoUrl: u.videoUrl,
            coverImage: (u as any).coverImage || undefined,
        })),
        ...userUpdates.map(u => ({
            id: 300000 + u.id,
            date: u.createdAt.toISOString().split('T')[0],
            title: u.title,
            content: u.content.substring(0, 100),
            body: u.content,
            type: 'purple', // Distinguish user updates
            isSticky: u.isTop,
            tags: null,
            coverImage: u.coverImage || undefined,
        }))
      ].sort((a: any, b: any) => {
         if (!!a.isSticky !== !!b.isSticky) return a.isSticky ? -1 : 1;
         return new Date(b.date).getTime() - new Date(a.date).getTime();
      }),
      thoughts: thoughts.map(t => ({
        id: t.id,
        title: t.title,
        slug: t.slug,
        summary: t.summary,
        content: t.content,
        coverImage: t.coverImage,
        date: t.date,
        isSticky: t.isSticky,
        tags: t.tags,
      })),
      skills: {
        frontend: frontendSkills.map(s => s.name),
        backend: backendSkills.map(s => s.name),
      },
      contact: {
        email: contact.email,
        github: contact.github,
        githubLink: contact.githubLink,
        qrCode: contact.qrCode || undefined,
      },
    };
  } catch (error) {
    console.error('Error fetching content:', error);
    return emptyContent;
  }
});

export async function updateContent(newContent: ContentData): Promise<void> {
    // Update Hero
    await prisma.hero.updateMany({
        data: {
            title: newContent.hero.title,
            subtitle: newContent.hero.subtitle,
        }
    });

    // Update Home
    await prisma.home.updateMany({
        data: { paragraphs: JSON.stringify(newContent.home.paragraphs) }
    });

    // Update Intro
    await prisma.intro.updateMany({
        data: { 
            paragraphs: JSON.stringify(newContent.intro.paragraphs),
            name: newContent.intro.name,
            avatar: newContent.intro.avatar
        }
    });

    // Update in place so stable IDs, externalId and redirect tombstones survive admin edits.
    for (const u of newContent.updates) {
        // Handle UserPost Update
        if (u.id && u.id >= 300000) {
            const realId = u.id - 300000;
            // Update UserPost if needed
            let body = u.body;
            try {
                if (body) body = await processHtmlContent(body);
            } catch (e) {
                console.error('Error processing update body images:', e);
            }

            await prisma.userpost.update({
                where: { id: realId },
                data: {
                    title: u.title || "Untitled",
                    content: body || u.content, // Body takes precedence if available
                    isTop: u.isSticky
                }
            });
            continue; // Skip creating Update record
        }

        let content = u.content;
        try {
            if (content) content = await processHtmlContent(content);
        } catch (e) {
            console.error('Error processing update content images:', e);
        }

        let body = u.body;
        try {
            if (body) body = await processHtmlContent(body);
        } catch (e) {
            console.error('Error processing update body images:', e);
        }

        const updateData = {
                date: u.date,
                title: u.title,
                content: content,
                body: body,
                type: u.type,
                isSticky: u.isSticky || false,
                tags: u.tags,
                videoUrl: u.videoUrl,
                coverImage: (u as any).coverImage || null
        };
        if (u.id) await prisma.update.update({ where: { id: u.id }, data: updateData });
        else await prisma.update.create({ data: updateData });
    }

    // Update Skills: Replace all
    await prisma.skill.deleteMany({});
    for (const s of newContent.skills.frontend) {
        await prisma.skill.create({ data: { category: 'frontend', name: s } });
    }
    for (const s of newContent.skills.backend) {
        await prisma.skill.create({ data: { category: 'backend', name: s } });
    }

    // Update Contact
    await prisma.contact.updateMany({
        data: {
            email: newContent.contact.email,
            github: newContent.contact.github,
            githubLink: newContent.contact.githubLink,
            qrCode: newContent.contact.qrCode,
        }
    });
}
