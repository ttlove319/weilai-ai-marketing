
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Fixing future timestamps...');
  
  // Update articles where createdAt > NOW (approximately)
  // Since we know the offset is roughly 8 hours, we can just subtract 8 hours from all records 
  // created in the last 24 hours that seem to be in the future relative to system time.
  // But SQL DATE_SUB is safer.
  
  // Check how many are affected
  const futureArticles = await prisma.$queryRaw`SELECT count(*) as count FROM HotArticle WHERE createdAt > NOW()`;
  console.log('Future articles count:', futureArticles);

  // Fix: subtract 8 hours from createdAt and updatedAt for recent articles
  // We assume all recent articles were inserted with CURRENT_TIMESTAMP which used CST local time
  // but we want them to represent UTC time for Prisma.
  
  await prisma.$executeRawUnsafe(`
    UPDATE HotArticle 
    SET createdAt = DATE_SUB(createdAt, INTERVAL 8 HOUR), 
        updatedAt = DATE_SUB(updatedAt, INTERVAL 8 HOUR) 
    WHERE createdAt > DATE_SUB(NOW(), INTERVAL 2 DAY)
  `);
  
  console.log('Fixed timestamps.');
}

main()
  .catch(e => console.error(e))
  .finally(async () => await prisma.$disconnect());
