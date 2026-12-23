
import { prisma } from '../app/lib/prisma';

async function main() {
  console.log('--- Checking Update 1493 ---');
  try {
    const update = await prisma.update.findUnique({
      where: { id: 1493 },
    });
    if (update) {
      console.log('Update 1493 found:');
      console.log('Title:', update.title);
      console.log('Video URL:', update.videoUrl);
      console.log('Cover Image:', update.coverImage);
    } else {
      console.log('Update 1493 not found.');
    }
  } catch (error) {
    console.error('Error fetching update 1493:', error);
  }

  console.log('\n--- Checking Homepage Banners ---');
  try {
    // Assuming 'banner' table exists or data comes from settings/other table.
    // Based on Banner.tsx, it fetches from /api/home/banner.
    // Let's check if there is a 'Banner' model.
    // If not, I'll just check 'settings' or 'home_config' if they exist.
    // But since I saw 'banner' in schema.prisma list earlier (from search), I assume it exists.
    
    // However, I don't have the schema definition handy. I'll try to use prisma.banner if it exists.
    // If it fails, I'll catch it.
    
    // Actually, let's just query raw or try standard findMany if 'banner' is a model.
    // In search result, 'banner' was listed in schema.prisma.
    
    // @ts-ignore
    if (prisma.banner) {
         // @ts-ignore
        const banners = await prisma.banner.findMany({
            where: { isVisible: true }, // Assuming typical field, or just findMany
        });
        console.log(`Found ${banners.length} banners.`);
        banners.forEach((b: any) => {
            console.log(`Banner ID: ${b.id}, Image/Video: ${b.image}, Title: ${b.title}`);
        });
    } else {
        console.log("Prisma 'banner' model not accessible via client directly or doesn't exist.");
    }

  } catch (error) {
    console.error('Error fetching banners:', error);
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
