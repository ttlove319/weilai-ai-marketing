import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Start restoring "about-author" data...');

  const data = {
    title: '关于作者',
    slug: 'about-author',
    content: '<p>我是一名热衷于人工智能和前端开发的工程师。</p><p>致力于将前沿的 AI 技术与直观的用户界面相结合，创造出色的用户体验。</p>',
    features: JSON.stringify([
      { title: "姓名", description: "Mr.Dou" },
      { title: "头像", description: "/uploads/avatar-1768298049573-541970260.png" },
      { title: "背景音乐", description: "/uploads/avatar-1768298076814-63530378.mp3" },
      { title: "AI领域", description: "ChatGPT、Suno AI、Sora、Google AI Studio、即梦、AI文生图、AI视频、AI音乐、AI编程、其他..." },
      { title: "擅长软件", description: "Trae、Photoshop、AE、Xmind、Mockplus、墨刀、剪映、稿定、飞书、魔音工坊、其他..." },
      { title: "技能/产品/经验", description: "短视频、宣传片、配音、网站建设、微信公众号、小程序、APP、分销系统、商城系统、直销系统、网课系统、公域、私域、其他系统开发..." }
    ]),
    version: 1
  };

  const existing = await prisma.singlepage.findUnique({
    where: { slug: 'about-author' }
  });

  if (existing) {
    console.log('Updating existing record...');
    await prisma.singlepage.update({
      where: { slug: 'about-author' },
      data: {
        ...data,
        updatedAt: new Date()
      }
    });
  } else {
    console.log('Creating new record...');
    await prisma.singlepage.create({
      data: {
        ...data,
        createdAt: new Date('2026-01-10T22:21:31.000Z'),
        updatedAt: new Date('2026-01-13T09:54:38.539Z')
      }
    });
  }

  console.log('Restoration completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
