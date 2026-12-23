import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { CUSTOMER_SERVICE_PROMPT, PLATFORM_INTRO_PROMPT, serviceCards } from '../lib/services/customerServiceKnowledge';

const prisma = new PrismaClient();

async function upsertPrompt(scene: string, name: string, content: string, variables: string[]) {
  await prisma.prompttemplate.upsert({
    where: { scene },
    create: { id: crypto.randomUUID(), scene, name, category: 'customer_service', content, variables: JSON.stringify(variables), isActive: true, isSystem: true, version: '2.5.0' },
    update: { name, category: 'customer_service', content, variables: JSON.stringify(variables), isActive: true, version: '2.5.0' },
  });
}

async function main() {
  const variables = ['website_name','agent_name','current_time','current_page','platform_intro','memory_context','lead_context','service_catalog','case_library','kb_context','site_articles','page_content','user_query'];
  await upsertPrompt('customer_service', '官网业务咨询顾问', CUSTOMER_SERVICE_PROMPT, variables);
  await upsertPrompt('home_page', '首页业务咨询顾问', `${CUSTOMER_SERVICE_PROMPT}\n\n当前访客位于首页。首次回复可以有一句温柔自然的欢迎，但必须优先回答问题；不要固定欢迎语、服务清单或生硬转化追问，语气保持高情商、可爱但不油腻。`, variables);
  await upsertPrompt('platform_intro', '平台业务介绍', PLATFORM_INTRO_PROMPT, []);

  for (const card of serviceCards) {
    const title = `服务卡｜${card.title}`;
    const content = [
      `简介：${card.summary}`, `适合谁：${card.suitableFor}`, `参考价：${card.referencePrice}`,
      `影响价格因素：${card.priceFactors.join('、')}`, `常规工期：${card.timeline}`,
      `交付物：${card.deliverables.join('、')}`, `售后边界：${card.supportBoundary}`,
      `相关站内路径：https://www.weilai.wang${card.path}`,
    ].join('\n');
    const existing = await prisma.knowledgeBase.findFirst({ where: { title } });
    if (existing) await prisma.knowledgeBase.update({ where: { id: existing.id }, data: { content, tags: JSON.stringify(['客服服务卡', ...card.keywords]), isPublished: true, author: '未来已来 / 豆宝平' } });
    else await prisma.knowledgeBase.create({ data: { title, content, tags: JSON.stringify(['客服服务卡', ...card.keywords]), isPublished: true, author: '未来已来 / 豆宝平' } });
  }
  console.log(`Synced 3 prompts and ${serviceCards.length} service cards.`);
}

main().finally(() => prisma.$disconnect());
