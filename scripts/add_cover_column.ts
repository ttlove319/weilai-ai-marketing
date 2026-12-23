
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Adding coverImage column to update table...');
  try {
    await prisma.$executeRawUnsafe(`ALTER TABLE \`update\` ADD COLUMN \`coverImage\` TEXT NULL;`);
    console.log('Column added successfully.');
  } catch (e: any) {
    if (e.message.includes("Duplicate column name")) {
      console.log('Column already exists.');
    } else {
      console.error('Error adding column:', e);
    }
  }
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
