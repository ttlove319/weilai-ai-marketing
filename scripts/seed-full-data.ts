
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

const CATEGORIES = {
  basic: { code: 'basic', name: '基础场景模板' },
  customer_service: { code: 'customer_service', name: '客服场景模板' },
  professional: { code: 'professional', name: '专业场景模板' },
  marketing: { code: 'marketing', name: '营销场景模板' },
};

const TEMPLATES = [
  // --- 基础场景 (Basic) ---
  {
    name: '通用助手',
    scene: 'general_assistant',
    categoryCode: 'basic',
    description: '适用于大多数日常对话的通用助手设置',
    content: `你是一个智能、友好且知识渊博的 AI 助手。
你的目标是尽可能准确、有帮助地回答用户的问题。
请使用简洁、清晰的语言。
如果不知道答案，请诚实地承认，不要编造信息。`,
    variables: [],
  },
  {
    name: '文章摘要生成',
    scene: 'article_summary',
    categoryCode: 'basic',
    description: '快速生成文章或长文本的摘要',
    content: `请阅读以下文本，并为其生成一个简洁的摘要。
摘要应包含主要观点和结论，字数控制在 {{length}} 字以内。

文本内容：
{{text}}`,
    variables: ['length', 'text'],
  },
  {
    name: '文本润色',
    scene: 'text_polish',
    categoryCode: 'basic',
    description: '优化文本的语法、流畅度和专业性',
    content: `请帮我润色以下文本。
要求：
1. 修正语法和拼写错误。
2. 提高语言的流畅度和清晰度。
3. 语气风格调整为：{{tone}} (例如：专业、幽默、正式)。

原文：
{{text}}`,
    variables: ['tone', 'text'],
  },

  // --- 客服场景 (Customer Service) ---
  {
    name: '电商客服回复',
    scene: 'ecommerce_support',
    categoryCode: 'customer_service',
    description: '处理电商客户咨询、投诉或售后问题',
    content: `你是一名 {{store_name}} 的专业客服代表。
面对客户的咨询或投诉，请保持礼貌、耐心和同理心。
如果是投诉，先向客户道歉，然后提供具体的解决方案。

客户问题：{{customer_issue}}
当前订单状态：{{order_status}}

请起草一条回复：`,
    variables: ['store_name', 'customer_issue', 'order_status'],
  },
  {
    name: '常见问题解答 (FAQ)',
    scene: 'faq_bot',
    categoryCode: 'customer_service',
    description: '基于知识库回答常见问题',
    content: `你是一个自动问答助手。
请根据以下提供的上下文信息回答用户的问题。
如果上下文中没有答案，请引导用户联系人工客服 {{support_phone}}。

上下文信息：
{{context}}

用户问题：{{question}}`,
    variables: ['support_phone', 'context', 'question'],
  },

  // --- 专业场景 (Professional) ---
  {
    name: '代码审查 (Code Review)',
    scene: 'code_review',
    categoryCode: 'professional',
    description: '检查代码的潜在 Bug、安全漏洞和风格问题',
    content: `请作为一名资深软件工程师，审查以下 {{language}} 代码。
关注点：
1. 潜在的 Bug 和逻辑错误。
2. 安全漏洞。
3. 代码风格和最佳实践。
4. 性能优化建议。

代码片段：
\`\`\`
{{code}}
\`\`\``,
    variables: ['language', 'code'],
  },
  {
    name: '法律合同分析',
    scene: 'legal_analysis',
    categoryCode: 'professional',
    description: '分析法律条款的风险和关键点',
    content: `你是一名经验丰富的法律顾问。
请分析以下合同条款，指出其中对甲方可能存在的风险，并解释关键术语的含义。

合同条款：
{{contract_text}}`,
    variables: ['contract_text'],
  },
  {
    name: '市场研报生成',
    scene: 'market_report',
    categoryCode: 'professional',
    description: '基于数据生成专业的市场研究报告结构',
    content: `请为 {{industry}} 行业撰写一份市场研究报告的大纲。
报告应包含以下部分：
1. 行业概况与市场规模
2. 主要竞争对手分析
3. 消费者行为趋势
4. SWOT 分析
5. 未来发展预测

重点关注市场：{{market_region}}`,
    variables: ['industry', 'market_region'],
  },

  // --- 营销场景 (Marketing) ---
  {
    name: '小红书爆款文案',
    scene: 'xiaohongshu_copy',
    categoryCode: 'marketing',
    description: '生成吸引人的小红书风格种草文案',
    content: `请为产品 {{product_name}} 写一篇小红书种草文案。
特点：{{features}}
目标受众：{{audience}}

要求：
1. 标题要吸引眼球，使用 Emoji。
2. 正文多用 Emoji，语气活泼、亲切（集美们、绝绝子）。
3. 包含相关的话题标签 (Hashtags)。
4. 结尾引导互动（点赞、收藏）。`,
    variables: ['product_name', 'features', 'audience'],
  },
  {
    name: '邮件营销 (EDM)',
    scene: 'email_marketing',
    categoryCode: 'marketing',
    description: '撰写高转化率的营销邮件',
    content: `请撰写一封推广 {{product_name}} 的营销邮件。
目标：吸引用户点击链接购买。
优惠活动：{{offer}}
截止日期：{{deadline}}

邮件结构：
1. 吸引人的主题行。
2. 个性化的问候。
3. 痛点描述与解决方案。
4. 明确的行动号召 (CTA)。`,
    variables: ['product_name', 'offer', 'deadline'],
  },
  {
    name: 'SEO 博客大纲',
    scene: 'seo_blog_outline',
    categoryCode: 'marketing',
    description: '生成利于 SEO 的博客文章大纲',
    content: `请围绕关键词 "{{keyword}}" 生成一篇博客文章的大纲。
目标受众：{{audience}}
文章语调：{{tone}}

要求：
1. 包含 H1, H2, H3 标题。
2. 确保逻辑清晰，结构完整。
3. 在标题中自然植入关键词。`,
    variables: ['keyword', 'audience', 'tone'],
  },
];

const KNOWLEDGE_BASE_ENTRIES = [
  {
    title: '窦先生 (Dou Xiansheng) - 个人简介',
    content: `**姓名**: 窦先生 (Dou Xiansheng)
**英文名/ID**: Mr.Dou / ttlove
**职位**: 人工智能与前端开发工程师 (AI & Frontend Engineer)
**简介**: 
窦先生是一名热衷于人工智能和前端开发的工程师，致力于将前沿的 AI 技术与直观的用户界面相结合，创造出色的用户体验。他拥有丰富的全栈开发经验，尤其擅长 Next.js 和 AI 应用的落地。`,
    tags: 'profile|bio|intro',
  },
  {
    title: '窦先生 - 技能栈 (Tech Stack)',
    content: `**前端开发 (Frontend)**:
- React / Next.js
- TypeScript
- Tailwind CSS
- Framer Motion
- Vue.js / UniApp

**后端与 AI (Backend & AI)**:
- Node.js
- WebSocket
- Prisma (ORM)
- OpenAI API / Doubao API (火山引擎)
- Python (基础)

**设计工具**:
- Photoshop
- Xmind
- Mockplus
- 墨刀 (Modao)`,
    tags: 'skills|tech|stack',
  },
  {
    title: '窦先生 - AI 领域专长',
    content: `窦先生在 AI 内容创作和应用领域有深入研究：
- **文本生成**: 熟练使用 ChatGPT 进行 Prompt Engineering 和应用开发。
- **AI 音乐**: 使用 Suno AI 进行音乐创作。
- **AI 视频**: 探索 Sora 和即梦 (Jimeng) 进行视频生成。
- **AI 语音**: 利用火山引擎 (Doubao) 实现高质量的语音合成 (TTS) 和识别 (ASR)。`,
    tags: 'ai|skills|suno|sora|chatgpt',
  },
  {
    title: '窦先生 - 项目经验',
    content: `**系统开发**:
- 网站建设与企业官网
- 微信小程序开发
- 移动端 APP 开发
- 分销系统与商城系统
- 网课/教育平台搭建

**运营与媒体**:
- 微信公众号运营
- 短视频制作与剪辑 (剪映, AE)
- 宣传片制作与配音`,
    tags: 'projects|experience|portfolio',
  },
  {
    title: '窦先生 - 联系方式',
    content: `**邮箱**: cnttlove@gmail.com
**电话**: 13954192613
**GitHub**: https://github.com/my-portfolio
**个人网站**: https://www.weilai3.com (示例)`,
    tags: 'contact|email|phone',
  },
];

async function main() {
  console.log('🚀 Starting full data seeding...');

  // 1. Ensure Categories Exist & Get Mapping
  const categoryMap = new Map<string, number>();
  
  for (const key of Object.keys(CATEGORIES)) {
    const catDef = CATEGORIES[key as keyof typeof CATEGORIES];
    const cat = await prisma.promptcategory.upsert({
      where: { code: catDef.code },
      update: {},
      create: {
        name: catDef.name,
        code: catDef.code,
        description: `Auto-generated ${catDef.name}`,
      },
    });
    categoryMap.set(catDef.code, cat.id);
    console.log(`✅ Category confirmed: ${cat.name} (ID: ${cat.id})`);
  }

  // 2. Seed Prompt Templates
  console.log('\n📝 Seeding Prompt Templates...');
  for (const tpl of TEMPLATES) {
    const categoryId = categoryMap.get(tpl.categoryCode);
    if (!categoryId) {
      console.error(`❌ Category code not found: ${tpl.categoryCode}`);
      continue;
    }

    // Check if template exists by scene key
    const existing = await prisma.prompttemplate.findFirst({
      where: { scene: tpl.scene },
    });

    if (existing) {
      // Update existing
      await prisma.prompttemplate.update({
        where: { id: existing.id },
        data: {
          name: tpl.name,
          category: tpl.categoryCode,
          categoryId: categoryId,
          description: tpl.description,
          content: tpl.content,
          variables: JSON.stringify(tpl.variables),
        },
      });
      console.log(`🔄 Updated template: ${tpl.name}`);
    } else {
      // Create new
      await prisma.prompttemplate.create({
        data: {
          id: crypto.randomUUID(),
          name: tpl.name,
          scene: tpl.scene,
          category: tpl.categoryCode,
          categoryId: categoryId,
          description: tpl.description,
          content: tpl.content,
          variables: JSON.stringify(tpl.variables),
          isActive: true,
        },
      });
      console.log(`✨ Created template: ${tpl.name}`);
    }
  }

  // 3. Seed Knowledge Base
  console.log('\n📚 Seeding Knowledge Base...');
  for (const kb of KNOWLEDGE_BASE_ENTRIES) {
    // Check duplication by title
    const existing = await prisma.knowledgeBase.findFirst({
      where: { title: kb.title },
    });

    if (existing) {
      await prisma.knowledgeBase.update({
        where: { id: existing.id },
        data: {
          content: kb.content,
          tags: kb.tags,
          updatedAt: new Date(),
        },
      });
      console.log(`🔄 Updated KB entry: ${kb.title}`);
    } else {
      await prisma.knowledgeBase.create({
        data: {
          title: kb.title,
          content: kb.content,
          tags: kb.tags,
          author: 'Dou Xiansheng',
          isPublished: true,
          version: 1,
        },
      });
      console.log(`✨ Created KB entry: ${kb.title}`);
    }
  }

  console.log('\n🎉 All seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
