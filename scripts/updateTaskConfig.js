const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const taskId = 3;
  const newSelectors = {
    "list": "div.flex-1.leftPart",
    "item": {
      "root": "div.grid.grid-cols-1 > a",
      "content": "div.mdBorderMain.mainRadius > div.articleContent"
    },
    "resolveUrlBase": "https://news.aibase.cn/news/"
  };

  await prisma.$executeRawUnsafe(
    `UPDATE CrawlTask SET 
      listExcludeSelectors = NULL, 
      selectors = ?,
      updatedAt = CURRENT_TIMESTAMP 
     WHERE id = ?`,
    JSON.stringify(newSelectors),
    taskId
  );

  console.log('Task updated successfully');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
