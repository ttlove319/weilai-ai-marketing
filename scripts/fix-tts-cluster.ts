
import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
    console.log('Fixing Podcast Cluster ID...');

    // Try 'volc.tts_logic.benchmark' which is commonly used for Doubao/MegaTTS voices
    // Or 'volc.tts_logic.d_customer_service' or 'volc.tts_logic.d_novel'
    // But 'volc.tts_logic.default' is usually for Standard TTS.
    // Since the voice is 'zh_female_wanwanxiaohe_moon_bigtts', it likely needs 'volc.tts_logic.benchmark' (or similar).
    
    // However, if the user hasn't created a project/cluster, they might need to use the default one *after enabling the service*.
    // But if they get 403 on default, let's try benchmark.
    
    const newCluster = 'volc.tts_logic.benchmark';

    const existing = await prisma.settings.findFirst();

    if (existing) {
        await prisma.settings.update({
            where: { id: existing.id },
            data: {
                podcastCluster: newCluster
            }
        });
        console.log(`Updated podcastCluster to: ${newCluster}`);
    } else {
        console.log('No settings found to update.');
    }

    const verify = await prisma.settings.findFirst();
    console.log('Verification Podcast Cluster:', verify?.podcastCluster);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
