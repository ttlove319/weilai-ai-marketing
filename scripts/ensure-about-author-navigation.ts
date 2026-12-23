import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config({ path: process.env.ENV_FILE || '.env.local', quiet: true });

const prisma = new PrismaClient();

async function ensureNavigation(position: 'main' | 'footer') {
  const existing = await prisma.navigation.findFirst({
    where: { href: '/about/author', position, parentId: null },
    orderBy: { id: 'asc' },
  });

  if (existing) {
    return prisma.navigation.update({
      where: { id: existing.id },
      data: { label: '关于我', href: '/about/author', position, parentId: null },
    });
  }

  const last = await prisma.navigation.findFirst({
    where: { position, parentId: null },
    orderBy: { order: 'desc' },
    select: { order: true },
  });

  return prisma.navigation.create({
    data: {
      label: '关于我',
      href: '/about/author',
      position,
      parentId: null,
      order: (last?.order || 0) + 1,
      updatedAt: new Date(),
    },
  });
}

async function main() {
  const [mainItem, footerItem] = await Promise.all([
    ensureNavigation('main'),
    ensureNavigation('footer'),
  ]);
  console.log(`Navigation ready: main #${mainItem.id}, footer #${footerItem.id}`);
}

main()
  .catch((error) => {
    console.error('Failed to ensure about-author navigation:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
