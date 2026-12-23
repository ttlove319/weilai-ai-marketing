
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Checking PromptTemplates...');
  const templates = await prisma.prompttemplate.findMany({
    include: {
        categoryRel: true
    }
  });
  console.log(`Found ${templates.length} templates.`);
  if (templates.length > 0) {
    console.log('First template sample:', JSON.stringify(templates[0], null, 2));
  } else {
    console.log('No templates found.');
  }

  console.log('\nChecking PromptCategories...');
  const categories = await prisma.promptcategory.findMany();
  console.log(`Found ${categories.length} categories.`);
  console.log(JSON.stringify(categories, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
