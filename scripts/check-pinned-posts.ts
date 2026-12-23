
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('Checking Pinned UserPosts...');
  
  const pinnedPosts = await prisma.userpost.findMany({
    where: {
      isTop: true,
      coverImage: { not: null }
    }
  });

  console.log(`Found ${pinnedPosts.length} pinned posts.`);

  const publicDir = path.join(process.cwd(), 'public');

  for (const post of pinnedPosts) {
    if (!post.coverImage) continue;

    let imagePath = post.coverImage;
    console.log(`[Post #${post.id}] Title: ${post.title}`);
    console.log(` - Cover: ${imagePath}`);
    
    // Check if it's a local upload
    if (imagePath.startsWith('/uploads/') || imagePath.startsWith('uploads/')) {
      // Normalize path
      if (imagePath.startsWith('/')) {
        imagePath = imagePath.substring(1); 
      }
      
      const fullPath = path.join(publicDir, imagePath);
      
      if (!fs.existsSync(fullPath)) {
        console.log(`   [MISSING] File not found: ${fullPath}`);
      } else {
        console.log(`   [OK] File exists.`);
      }
    } else {
        console.log(`   [SKIP] External or other path.`);
    }
  }
  
  console.log('-------------------');
  console.log('Checking Enabled Banners (Double Check)...');
  const banners = await prisma.banner.findMany({
      where: { isVisible: true }
  });
  for (const b of banners) {
      console.log(`[Banner #${b.id}] Title: ${b.title}, Image: ${b.image}`);
  }
}

main()
  .catch(e => console.error(e))
  .finally(async () => await prisma.$disconnect());
