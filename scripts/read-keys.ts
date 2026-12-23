
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

function getEncryptionKey() {
    const key = process.env.ENCRYPTION_KEY || process.env.NEXT_PUBLIC_ENCRYPTION_KEY || 'dev-only-placeholder-encryption-key';
    return crypto.createHash('sha256').update(String(key)).digest('base64').substr(0, 32);
}

function decrypt(text: string): string {
    if (!text) return text;
    const textParts = text.split(':');
    if (textParts.length < 2) return text;
    try {
        const iv = Buffer.from(textParts.shift()!, 'hex');
        const encryptedText = Buffer.from(textParts.join(':'), 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(getEncryptionKey()), iv);
        let decrypted = decipher.update(encryptedText);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (e) {
        return text;
    }
}

async function main() {
    const settings = await prisma.settings.findFirst();
    if (settings && settings.podcastSecretKey) {
        console.log('AppId:', settings.podcastAppId ? decrypt(settings.podcastAppId) : 'N/A');
        console.log('SecretKey (Decrypted):', decrypt(settings.podcastSecretKey));
        console.log('AccessToken (Decrypted):', settings.podcastAccessToken ? decrypt(settings.podcastAccessToken) : 'N/A');
    } else {
        console.log('No podcast settings found');
    }
}

main().catch(console.error).finally(() => prisma.$disconnect());
