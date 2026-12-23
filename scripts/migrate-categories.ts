
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting migration of legacy categories to categoryId...');

  const templates = await prisma.prompttemplate.findMany({
    where: {
      categoryId: null,
    },
  });

  console.log(`Found ${templates.length} templates needing migration.`);

  const categories = await prisma.promptcategory.findMany();
  const categoryMap = new Map(categories.map(c => [c.code, c.id]));

  for (const template of templates) {
    if (template.category) {
      const newId = categoryMap.get(template.category);
      if (newId) {
        await prisma.prompttemplate.update({
          where: { id: template.id },
          data: { categoryId: newId },
        });
        console.log(`Updated template "${template.name}" (${template.id}): category "${template.category}" -> categoryId ${newId}`);
      } else {
        console.warn(`Warning: No matching category found for code "${template.category}" in template "${template.name}"`);
        // Fallback to 'basic' if available?
        const basicId = categoryMap.get('basic');
        if (basicId) {
             await prisma.prompttemplate.update({
              where: { id: template.id },
              data: { categoryId: basicId, category: 'basic' }, // Also update the string code
            });
            console.log(`Updated template "${template.name}" (${template.id}) to default "basic" category`);
        }
      }
    }
  }

  console.log('Migration completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
