import { prisma } from '../app/lib/prisma';

const exactPrefix = '你是专业AI商业视觉设计提示词优化引擎';
const execute = process.argv.includes('--execute');
const confirmed = process.argv.includes('--confirm=DELETE_AI_IMAGE_PLANNER');

async function main() {
  const conversations = await prisma.conversation.findMany({
    include: {
      visitor: { select: { id: true, ip: true } },
      message: { where: { role: 'user' }, orderBy: { createdAt: 'asc' }, take: 1 },
    },
    orderBy: { createdAt: 'asc' },
  });
  const matches = conversations.filter(item => item.message[0]?.content.trimStart().startsWith(exactPrefix));

  console.table(matches.map(item => ({
    id: item.id,
    createdAt: item.createdAt.toISOString(),
    visitorIp: item.visitor?.ip || '',
    firstMessage: item.message[0]?.content.replace(/\s+/g, ' ').slice(0, 120) || '',
  })));
  console.log(`匹配会话数量：${matches.length}`);

  if (!execute) {
    console.log('当前为只读预览。确认后使用 --execute --confirm=DELETE_AI_IMAGE_PLANNER 执行。');
    return;
  }
  if (!confirmed) throw new Error('执行删除必须同时提供 --confirm=DELETE_AI_IMAGE_PLANNER');
  if (matches.length === 0) return;

  const conversationIds = matches.map(item => item.id);
  const visitorIds = [...new Set(matches.map(item => item.visitorId).filter((id): id is number => id !== null))];
  await prisma.$transaction(async tx => {
    await tx.conversation.deleteMany({ where: { id: { in: conversationIds } } });
    for (const visitorId of visitorIds) {
      const remaining = await tx.conversation.count({ where: { visitorId } });
      if (remaining === 0) await tx.visitor.delete({ where: { id: visitorId } });
    }
  });
  console.log(`已删除精确匹配的会话：${conversationIds.length}`);
}

main().finally(() => prisma.$disconnect());
