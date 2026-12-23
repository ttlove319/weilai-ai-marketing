
import { updateSettings, getSettings } from '../app/lib/settings';
import { prisma } from '../app/lib/prisma';

async function main() {
    console.log('Updating Podcast Settings...');
    
    // Get current settings to preserve other fields
    const current = await getSettings(false); // false = return decrypted
    
    const newSettings = {
        ...current,
        podcast: {
            appId: process.env.PODCAST_APP_ID || process.env.DOUBAO_APP_ID || '',
            accessToken: process.env.PODCAST_ACCESS_TOKEN || process.env.DOUBAO_API_KEY || '',
            secretKey: process.env.PODCAST_SECRET_KEY || process.env.DOUBAO_API_SECRET || '',
            cluster: process.env.PODCAST_CLUSTER || 'volc.tts_logic.default'
        }
    };

    if (!newSettings.podcast.appId || !newSettings.podcast.accessToken) {
        console.error('Error: Missing credentials in environment variables.');
        console.error('Please set PODCAST_APP_ID, PODCAST_ACCESS_TOKEN, and PODCAST_SECRET_KEY in .env file.');
        process.exit(1);
    }

    await updateSettings(newSettings);
    console.log('Settings updated successfully!');
}

main()
    .then(() => process.exit(0))
    .catch((e) => {
        console.error(e);
        process.exit(1);
    });
