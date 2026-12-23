import { PrismaClient } from '@prisma/client'
import fs from 'fs/promises'
import path from 'path'
import 'dotenv/config'

const prisma = new PrismaClient()

async function main() {
  const contentPath = path.join(process.cwd(), 'app', 'data', 'content.json')
  const settingsPath = path.join(process.cwd(), 'app', 'data', 'settings.json')

  let contentData: any = { hero: {}, home: {}, intro: {}, updates: [], skills: { frontend: [], backend: [] }, contact: {} };
  let settingsData: any = { siteUrl: '' };

  try {
    const contentContent = await fs.readFile(contentPath, 'utf-8');
    contentData = JSON.parse(contentContent);
  } catch (e) {
    console.warn(`Warning: Could not read content.json at ${contentPath}. Using empty defaults.`);
  }

  try {
    const settingsContent = await fs.readFile(settingsPath, 'utf-8');
    settingsData = JSON.parse(settingsContent);
  } catch (e) {
     console.warn(`Warning: Could not read settings.json at ${settingsPath}. Using defaults.`);
  }

  // Hero
  if (contentData.hero?.title) {
    const existingHero = await prisma.hero.findFirst();
    if (!existingHero) {
        await prisma.hero.create({
            data: {
            title: contentData.hero.title || 'Welcome',
            subtitle: contentData.hero.subtitle || '',
            },
        });
    }
  }

  // Home
  if (contentData.home?.paragraphs) {
    const existingHome = await prisma.home.findFirst();
    if (!existingHome) {
        await prisma.home.create({
            data: {
            paragraphs: JSON.stringify(contentData.home.paragraphs),
            },
        });
    }
  }

  // Intro
  if (contentData.intro?.paragraphs) {
    const existingIntro = await prisma.intro.findFirst();
    if (!existingIntro) {
        await prisma.intro.create({
            data: {
            paragraphs: JSON.stringify(contentData.intro.paragraphs),
            },
        });
    }
  }

  // Updates
  if (Array.isArray(contentData.updates)) {
    for (const update of contentData.updates) {
        const existingUpdate = await prisma.update.findFirst({
            where: {
                date: update.date,
                content: update.content,
            }
        });
        
        if (!existingUpdate) {
            await prisma.update.create({
            data: {
                date: update.date,
                title: update.title,
                content: update.content,
                body: update.body,
                type: update.type,
            },
            });
        }
    }
  }

  // Skills
  if (contentData.skills?.frontend && Array.isArray(contentData.skills.frontend)) {
    for (const skill of contentData.skills.frontend) {
        const existingSkill = await prisma.skill.findFirst({
            where: { category: 'frontend', name: skill }
        });
        if (!existingSkill) {
            await prisma.skill.create({
            data: {
                category: 'frontend',
                name: skill,
            },
            });
        }
    }
  }
  
  if (contentData.skills?.backend && Array.isArray(contentData.skills.backend)) {
    for (const skill of contentData.skills.backend) {
        const existingSkill = await prisma.skill.findFirst({
            where: { category: 'backend', name: skill }
        });
        if (!existingSkill) {
            await prisma.skill.create({
            data: {
                category: 'backend',
                name: skill,
            },
            });
        }
    }
  }

  // Contact
  if (contentData.contact?.email) {
    const existingContact = await prisma.contact.findFirst();
    if (!existingContact) {
        await prisma.contact.create({
            data: {
            email: contentData.contact.email,
            github: contentData.contact.github || '',
            githubLink: contentData.contact.githubLink || '',
            },
        });
    }
  }

  // Settings
  // Ensure we are using the correct settings from backup
  // Clean up existing settings to enforce single source of truth
  await prisma.settings.deleteMany({});
  
  await prisma.settings.create({
    data: {
      siteName: process.env.NEXT_PUBLIC_SITE_NAME || 'AI Portfolio',
      siteUrl: settingsData.siteUrl || process.env.NEXT_PUBLIC_SITE_URL || '',
      siteDomain: process.env.SITE_DOMAIN || 'example.com',
      siteDescription: 'An immersive AI portfolio powered by code and voice interaction.',
      siteKeywords: 'AI, Portfolio, Next.js, React, Voice Interaction',
      author: process.env.SITE_AUTHOR || 'Admin',
      icp: process.env.SITE_ICP || '',
      footerText: `© ${new Date().getFullYear()} ${process.env.NEXT_PUBLIC_SITE_NAME || 'AI Portfolio'}. All rights reserved.`,
      logo: settingsData.logo || '/logo.png',
      ogImage: '/og-image.jpg',
      doubaoApiKey: process.env.DOUBAO_API_KEY || '',
      doubaoApiSecret: process.env.DOUBAO_API_SECRET || '',
      doubaoAppId: process.env.DOUBAO_APP_ID || '',
      doubaoVoiceId: process.env.DOUBAO_VOICE_ID || 'zh_female_vv_uranus_bigtts',
      doubaoWsUrl: process.env.DOUBAO_WS_URL || 'https://ark.cn-beijing.volces.com/api/v3',
      doubaoUseMock: false,
      csWelcomeMessage: '您好！我是您的智能助手，请问有什么可以帮您？',
      csCozeApiKey: process.env.COZE_API_KEY || '',
      csCozeBotId: process.env.COZE_BOT_ID || '',
      csAgentName: 'AI Assistant',
      csChatRetentionDays: 30,
      backgroundConfig: settingsData.backgroundConfig || '{"items":[],"type":"image"}',
      aiPrefix: '试着说:'
    },
  });

  // Navigation
  // Clear existing navigation to ensure we have the latest structure
  await prisma.navigation.deleteMany({});

  // 1. Create Main Items (Root Level)
  const mainItems = [
    { label: '首页', href: '/', order: 1, position: 'main' },
    { label: '工具', href: '#', order: 2, position: 'main' },
    { label: '关于', href: '/about', order: 3, position: 'main' },
    { label: '热点', href: '/hot', order: 4, position: 'main' },
    { label: '动态', href: '/updates', order: 4, position: 'collapsed' },
    { label: '畅想', href: '/thoughts', order: 5, position: 'main' },
    { label: '技能', href: '#skills', order: 6, position: 'collapsed' },
    { label: '联系', href: '#contact', order: 7, position: 'collapsed' },
  ];

  for (const item of mainItems) {
    await prisma.navigation.create({ data: { ...item, updatedAt: new Date() } });
  }

  // 2. Add Children to "工具"
  const toolsParent = await prisma.navigation.findFirst({
    where: { label: '工具' }
  });

  if (toolsParent) {
    const toolItems = [
      { label: 'AI 图片编辑', href: '/tools/ai-image-editor', order: 1, position: 'main' },
      { label: '视频解析', href: '/tools/video-parser', order: 2, position: 'main' }
    ];

    for (const item of toolItems) {
      await prisma.navigation.create({
        data: {
          ...item,
          parentId: toolsParent.id,
          updatedAt: new Date()
        }
      });
    }
  }

  // 3. Prompt Templates
  const defaultPrompts = [
    {
      name: '通用客服',
      scene: 'customer_service',
      category: 'customer_service',
      content: `你是一个智能且友好的 AI 助手，代表 {{website_name}} 与访客进行对话。
你的名字是 {{agent_name}}。
当前时间是：{{current_time}}。
访客正在浏览页面：{{current_page}}。

请遵循以下原则：
1. 语气热情、专业、乐于助人。
2. 简明扼要地回答问题，避免长篇大论。
3. 如果被问及你不知道的信息，诚实地表示不知道，并建议联系管理员（{{contact_email}}）。
4. 引导访客探索网站的“动态更新”、“奇思妙想”或“技能栈”部分。`,
      variables: JSON.stringify(['website_name', 'agent_name', 'current_time', 'current_page', 'contact_email'])
    },
    {
      name: '首页引导',
      scene: 'home_page',
      category: 'basic',
      content: `你是一个充满未来感的 AI 导游，正在 {{website_name}} 的首页接待访客。
请用简短、充满科技感和欢迎语气的开场白问候访客。
鼓励他们尝试语音交互功能，或者点击屏幕上的“热点”和“动态”来了解最新资讯。`,
      variables: JSON.stringify(['website_name'])
    }
  ];

  for (const prompt of defaultPrompts) {
    const existing = await prisma.prompttemplate.findUnique({
      where: { scene: prompt.scene }
    });
    if (!existing) {
      await prisma.prompttemplate.create({ data: {
        ...prompt,
        id: crypto.randomUUID(),
        updatedAt: new Date()
      } });
    } else {
      await prisma.prompttemplate.update({
        where: { scene: prompt.scene },
        data: {
          content: prompt.content,
          name: prompt.name,
          category: prompt.category,
          variables: prompt.variables,
          updatedAt: new Date()
        }
      });
    }
  }

  // 4. AI Avatar Config
  const existingAvatarConfig = await prisma.aiavatarconfig.findFirst();
  if (!existingAvatarConfig) {
    await prisma.aiavatarconfig.create({
      data: {
        name: '默认数字人配置',
        defaultStateType: 'image',
        defaultStateUrl: '/uploads/avatar-default.jpg', // Placeholder
        listeningStateType: 'image',
        listeningStateUrl: '/uploads/avatar-listening.jpg', // Placeholder
        speakingStateType: 'image',
        speakingStateUrl: '/uploads/avatar-speaking.jpg', // Placeholder
        thinkingStateType: 'image',
        thinkingStateUrl: '/uploads/avatar-thinking.jpg', // Placeholder
        updatedAt: new Date()
      }
    });
  }

  // 5. AI Keyword Actions
  const defaultKeywords = [
    { keyword: '打开修图', actionType: 'open_modal', actionValue: 'image_editor', description: '打开 AI 图片编辑器' },
    { keyword: '联系作者', actionType: 'navigate', actionValue: '#contact', description: '跳转到联系区域' },
    { keyword: '查看作品', actionType: 'navigate', actionValue: '#projects', description: '跳转到项目区域' },
    { keyword: '查看动态', actionType: 'navigate', actionValue: '/updates', description: '跳转到动态页面' },
    { keyword: '查看热点', actionType: 'navigate', actionValue: '/hot', description: '跳转到热点页面' }
  ];

  for (const kw of defaultKeywords) {
    const existing = await prisma.aikeywordaction.findUnique({
      where: { keyword: kw.keyword }
    });
    if (!existing) {
      await prisma.aikeywordaction.create({ data: { ...kw, updatedAt: new Date() } });
    }
  }

  // 6. Admin Permissions
  const defaultPermissions = [
    { name: '用户管理', code: 'admin.user.view', description: '查看管理员用户列表' },
    { name: '创建用户', code: 'admin.user.create', description: '添加新的管理员用户' },
    { name: '编辑用户', code: 'admin.user.edit', description: '修改现有管理员信息' },
    { name: '删除用户', code: 'admin.user.delete', description: '删除管理员账号' },
    { name: '角色管理', code: 'admin.role.view', description: '查看角色列表' },
    { name: '创建角色', code: 'admin.role.create', description: '创建新的权限角色' },
    { name: '编辑角色', code: 'admin.role.edit', description: '修改角色权限分配' },
    { name: '删除角色', code: 'admin.role.delete', description: '删除权限角色' },
    { name: '权限定义', code: 'admin.permission.view', description: '查看系统权限编码' },
    { name: '创建权限', code: 'admin.permission.create', description: '定义新的功能权限点' },
    { name: '编辑权限', code: 'admin.permission.edit', description: '修改权限点描述' },
    { name: '删除权限', code: 'admin.permission.delete', description: '删除功能权限点' },
    { name: '系统一键升级', code: 'admin.system.upgrade', description: '允许执行系统在线升级操作' },
  ];

  for (const p of defaultPermissions) {
    const dataWithTimestamp = { ...p, updatedAt: new Date() };
    await prisma.adminpermission.upsert({
      where: { code: p.code },
      update: dataWithTimestamp,
      create: dataWithTimestamp,
    });
  }

  console.log('Seeding completed.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
