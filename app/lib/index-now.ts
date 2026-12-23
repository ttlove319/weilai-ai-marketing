import { prisma } from '@/app/lib/prisma';
import { decrypt } from '@/app/lib/crypto';

export async function submitIndexNow(url: string) {
  try {
    const settings = await prisma.settings.findFirst({ select: { bingToken: true } });
    const key = settings?.bingToken ? decrypt(settings.bingToken).trim() : '';
    if (!key) return;
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: 'www.weilai.wang',
        key,
        keyLocation: `https://www.weilai.wang/${encodeURIComponent(key)}.txt`,
        urlList: [url],
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      console.warn(`[IndexNow] submit failed (${response.status}) for ${url}`);
    }
  } catch (error) {
    console.warn('[IndexNow] submit skipped:', error);
  }
}
