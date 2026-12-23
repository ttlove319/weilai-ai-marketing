
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'dev-only-placeholder-encryption-key'; // Must be 32 chars
const IV_LENGTH = 16; // For AES, this is always 16

function getEncryptionKey() {
    // Ensure key is 32 bytes
    const key = process.env.ENCRYPTION_KEY || process.env.NEXT_PUBLIC_ENCRYPTION_KEY || 'dev-only-placeholder-encryption-key';
    return crypto.createHash('sha256').update(String(key)).digest('base64').substr(0, 32);
}

export function encrypt(text: string): string {
  if (!text) return text;
  try {
      const iv = crypto.randomBytes(IV_LENGTH);
      const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(getEncryptionKey()), iv);
      let encrypted = cipher.update(text);
      encrypted = Buffer.concat([encrypted, cipher.final()]);
      return iv.toString('hex') + ':' + encrypted.toString('hex');
  } catch (e) {
      console.error('Encryption error:', e);
      return text;
  }
}

export function decrypt(text: string): string {
  if (!text) return text;
  // Check if text is in iv:encrypted format
  const textParts = text.split(':');
  if (textParts.length < 2) return text; // Not encrypted or legacy format

  try {
      const iv = Buffer.from(textParts.shift()!, 'hex');
      const encryptedText = Buffer.from(textParts.join(':'), 'hex');
      const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(getEncryptionKey()), iv);
      let decrypted = decipher.update(encryptedText);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return decrypted.toString();
  } catch (e) {
      console.error('Decryption error:', e);
      return text;
  }
}
