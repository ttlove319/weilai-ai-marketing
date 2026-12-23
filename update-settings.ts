
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

async function updateSettings() {
  console.log('Restoring Database Settings to original credentials...');
  
  const doubaoApiKey = process.env.DOUBAO_API_KEY;
  const doubaoAppId = process.env.DOUBAO_APP_ID;
  const doubaoApiSecret = process.env.DOUBAO_API_SECRET || ''; // Likely empty for original config
  
  const cozeApiKey = process.env.COZE_API_KEY;
  const cozeBotId = process.env.COZE_BOT_ID;

  if (!doubaoApiKey) {
      console.error('Missing DOUBAO_API_KEY in .env.local');
      return;
  }

  try {
    // Check if settings exist
    const existing = await prisma.settings.findFirst();

    const updateData = {
        doubaoApiKey: doubaoApiKey,
        doubaoAppId: doubaoAppId,
        doubaoApiSecret: doubaoApiSecret,
        // We revert to browser mode as safe default, or keep existing if not specified. 
        // But since we want to restore, let's reset to a safe state.
        doubaoUseMock: false, 
        csCozeApiKey: cozeApiKey,
        csCozeBotId: cozeBotId,
    };

    if (existing) {
        await prisma.settings.update({
            where: { id: existing.id },
            data: updateData
        });
        console.log('✅ Settings restored successfully!');
    } else {
        await prisma.settings.create({
            data: {
                siteName: "AI Portfolio",
                siteDescription: "My AI Portfolio",
                siteKeywords: "AI, Portfolio",
                author: "Admin",
                ...updateData
            }
        });
        console.log('✅ Settings created (restored)!');
    }

  } catch (error) {
    console.error('Error updating settings:', error);
  } finally {
    await prisma.$disconnect();
  }
}

updateSettings();
