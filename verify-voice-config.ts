
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

async function verifyConfig() {
  console.log('Verifying Voice System Configuration...');
  
  try {
    const settings = await prisma.settings.findFirst();
    
    console.log('\n--- Database Settings ---');
    if (settings) {
      console.log('Doubao API Key:', settings.doubaoApiKey ? 'Configured (Masked)' : 'Missing');
      console.log('Doubao API Secret:', settings.doubaoApiSecret ? 'Configured (Masked)' : 'Missing');
      console.log('Doubao App ID:', settings.doubaoAppId ? 'Configured' : 'Missing');
      console.log('Coze API Key:', settings.csCozeApiKey ? 'Configured (Masked)' : 'Missing');
      console.log('Coze Bot ID:', settings.csCozeBotId ? 'Configured' : 'Missing');
    } else {
      console.log('No settings found in database.');
    }

    console.log('\n--- Environment Variables (.env.local) ---');
    console.log('DOUBAO_API_KEY:', process.env.DOUBAO_API_KEY ? 'Configured (Masked)' : 'Missing');
    console.log('DOUBAO_API_SECRET:', process.env.DOUBAO_API_SECRET ? 'Configured (Masked)' : 'Missing');
    console.log('DOUBAO_APP_ID:', process.env.DOUBAO_APP_ID ? 'Configured' : 'Missing');
    console.log('NEXT_PUBLIC_DOBAO_API_KEY:', process.env.NEXT_PUBLIC_DOBAO_API_KEY ? 'Configured (Masked)' : 'Missing');
    
    // Check if we have enough config to test
    const hasDoubao = (settings?.doubaoApiKey || process.env.DOUBAO_API_KEY) && (settings?.doubaoAppId || process.env.DOUBAO_APP_ID);
    const hasCoze = (settings?.csCozeApiKey && settings?.csCozeBotId);
    
    if (hasDoubao) {
        console.log('\n✅ Doubao configuration found. You can try to run the application.');
    } else if (hasCoze) {
        console.log('\n✅ Coze configuration found. You can try to run the application.');
    } else {
        console.log('\n❌ No valid API configuration found for Doubao or Coze.');
    }

  } catch (error) {
    console.error('Error verifying config:', error);
  } finally {
    await prisma.$disconnect();
  }
}

verifyConfig();
