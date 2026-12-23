
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  try {
    const count = await prisma.appuser.count();
    console.log(`Total users: ${count}`);
    
    const users = await prisma.appuser.findMany({
      take: 5,
      select: {
        id: true,
        username: true,
        nickname: true,
        email: true,
        status: true // Correct field
      }
    });
    console.log('Sample users:', JSON.stringify(users, null, 2));
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
