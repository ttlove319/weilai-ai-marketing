
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const posts = await prisma.userpost.findMany({
    take: 5,
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      user: true,
    }
  });

  console.log('Recent 5 posts:');
  posts.forEach(post => {
    console.log(`[${post.id}] ${post.title} (Author: ${post.user?.nickname || post.user?.username || 'Unknown'}, Created: ${post.createdAt})`);
  });
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
