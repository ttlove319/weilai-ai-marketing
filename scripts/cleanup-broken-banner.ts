import { prisma } from '@/app/lib/prisma';

async function cleanupBrokenBanners() {
  const brokenUrl = '/uploads/upload-1770558440079-99647861.mp4';
  
  console.log(`Checking for banners with broken URL: ${brokenUrl}`);
  
  const banners = await prisma.banner.findMany({
    where: {
      image: brokenUrl
    }
  });

  console.log(`Found ${banners.length} broken banners.`);

  if (banners.length > 0) {
    const { count } = await prisma.banner.deleteMany({
      where: {
        image: brokenUrl
      }
    });
    console.log(`Deleted ${count} broken banners.`);
  }
}

cleanupBrokenBanners()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
