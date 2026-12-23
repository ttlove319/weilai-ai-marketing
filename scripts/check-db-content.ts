
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkData() {
  console.log('--- Checking Database Content ---');

  // 1. Check Settings for Logo
  try {
    const settings = await prisma.settings.findFirst();
    if (settings) {
      console.log(`[Settings] Found.`);
      console.log(`[Settings] Logo: ${settings.logo || '(empty)'}`);
      console.log(`[Settings] Site Name: ${settings.siteName}`);
    } else {
      console.log(`[Settings] NOT FOUND.`);
    }
  } catch (e) {
    console.error(`[Settings] Error:`, e);
  }

  // 2. Check Hot Articles
  try {
    const count = await prisma.hotarticle.count({
      where: { status: 'published' }
    });
    console.log(`[HotArticles] Total Published: ${count}`);

    const recent = await prisma.hotarticle.findMany({
      where: { status: 'published' },
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: { id: true, title: true, tags: true }
    });
    
    if (recent.length > 0) {
      console.log(`[HotArticles] Recent 3 articles:`);
      recent.forEach(a => console.log(` - [${a.id}] ${a.title} (Tags: ${a.tags?.substring(0, 30)}...)`));
    } else {
      console.log(`[HotArticles] No recent articles found.`);
    }
  } catch (e) {
    console.error(`[HotArticles] Error:`, e);
  }

  console.log('-------------------------------');
}

checkData()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
