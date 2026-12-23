
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = [
    { name: '基础场景模板', code: 'basic', description: '包含常用通用型Prompt模板' },
    { name: '客服场景模板', code: 'customer_service', description: '专门针对客户服务场景优化的模板' },
    { name: '专业场景模板', code: 'professional', description: 'AI面向市场化专业领域的Prompt模板' },
    { name: '营销场景模板', code: 'marketing', description: '营销推广相关的Prompt模板' },
  ];

  for (const cat of categories) {
    const existing = await prisma.promptcategory.findUnique({
      where: { code: cat.code },
    });

    if (!existing) {
      await prisma.promptcategory.create({
        data: cat,
      });
      console.log(`Created category: ${cat.name}`);
    } else {
      console.log(`Category exists: ${cat.name}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
