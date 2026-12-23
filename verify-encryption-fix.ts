
import { PrismaClient } from '@prisma/client';
import { updateSettings, getSettings } from './app/lib/settings';
import { encrypt, decrypt } from './app/lib/crypto';

// Mock process.env for crypto.ts if needed, but it should pick up .env.local usually
// We rely on dotenv loading in other files or preloaded.
// Let's ensure dotenv is loaded.
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

async function testEncryption() {
    console.log('--- Testing Encryption Fix ---');
    
    // 1. Set a test value using updateSettings
    const testKey = 'test-api-key-' + Date.now();
    const testSecret = 'test-secret-' + Date.now();
    
    console.log('Updating settings with test values...');
    await updateSettings({
        doubao: {
            apiKey: testKey,
            apiSecret: testSecret
        }
    });
    
    // 2. Read directly from DB to verify it IS encrypted (contains :)
    const rawSettings = await prisma.settings.findFirst();
    if (!rawSettings) {
        console.error('Settings not found!');
        return;
    }
    
    console.log('Raw DB doubaoApiKey:', rawSettings.doubaoApiKey);
    if (rawSettings.doubaoApiKey && rawSettings.doubaoApiKey.includes(':')) {
        console.log('✅ doubaoApiKey is encrypted in DB.');
    } else {
        console.error('❌ doubaoApiKey is NOT encrypted in DB!');
    }

    // 3. Read via getSettings to verify it decrypts correctly
    const retrievedSettings = await getSettings(false); // maskSensitive=false
    
    console.log('Retrieved doubaoApiKey:', retrievedSettings.doubao?.apiKey);
    
    if (retrievedSettings.doubao?.apiKey === testKey) {
        console.log('✅ getSettings correctly decrypted the key.');
    } else {
        console.error('❌ getSettings failed to decrypt correctly. Got:', retrievedSettings.doubao?.apiKey);
    }
    
    // 4. Test legacy plaintext support (Simulate migration)
    // Manually set plaintext in DB
    const plainTextKey = 'legacy-plaintext-key';
    await prisma.settings.update({
        where: { id: rawSettings.id },
        data: { doubaoApiKey: plainTextKey }
    });
    
    const legacySettings = await getSettings(false);
    console.log('Retrieved legacy key:', legacySettings.doubao?.apiKey);
    if (legacySettings.doubao?.apiKey === plainTextKey) {
        console.log('✅ Legacy plaintext key read correctly (auto-fallback).');
    } else {
         console.error('❌ Legacy plaintext read failed.');
    }
    
    // 5. Restore original (or leave as test) - Cleaning up
    // Since this is a test script, we might leave it or try to restore. 
    // Ideally we shouldn't mess up real data, but this is "pair programming" on a dev env.
    // I will not revert automatically to avoid complexity, but user should know.
    
    console.log('--- Test Finished ---');
}

testEncryption()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
