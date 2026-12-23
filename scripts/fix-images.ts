import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';
import http from 'http';
import * as cheerio from 'cheerio';

const prisma = new PrismaClient();

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
];

function randomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function buildHeaders(referer?: string) {
  return {
    'User-Agent': randomUA(),
    'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'Sec-Fetch-Dest': 'image',
    'Sec-Fetch-Mode': 'no-cors',
    'Sec-Fetch-Site': 'cross-site',
    ...(referer ? { Referer: referer } : {}),
  };
}

async function downloadImage(url: string, referer?: string): Promise<string | null> {
    if (!url || !url.startsWith('http')) return null;
    
    try {
        const hash = crypto.createHash('md5').update(url).digest('hex');
        // We don't know extension yet, but we can guess or get from header
        // Let's try to fetch first
        
        return new Promise((resolve) => {
            const client = url.startsWith('https') ? https : http;
            const options = {
                headers: buildHeaders(referer)
            };
            
            const req = client.get(url, options, (res) => {
                if (res.statusCode !== 200) {
                    resolve(null);
                    return;
                }
                
                const contentType = res.headers['content-type'] || 'image/jpeg';
                let ext = '.jpg';
                if (contentType.includes('png')) ext = '.png';
                else if (contentType.includes('gif')) ext = '.gif';
                else if (contentType.includes('webp')) ext = '.webp';
                else if (contentType.includes('svg')) ext = '.svg';
                
                const filename = `${hash}${ext}`;
                const relativePath = `/uploads/crawled/${filename}`;
                const localPath = path.join(process.cwd(), 'public', 'uploads', 'crawled', filename);
                
                // Ensure directory exists
                const dir = path.dirname(localPath);
                if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
                
                // If exists and large enough, reuse
        if (fs.existsSync(localPath) && fs.statSync(localPath).size > 100) {
            return relativePath;
        }

        const file = fs.createWriteStream(localPath);
        res.pipe(file);
        
        file.on('finish', () => {
            file.close();
            try {
                if (fs.statSync(localPath).size >= 100) {
                    resolve(relativePath);
                } else {
                    fs.unlinkSync(localPath);
                    resolve(null);
                }
            } catch {
                resolve(null);
            }
        });
            });
            
            req.on('error', (e) => {
                resolve(null);
            });
            
            req.setTimeout(15000, () => {
                req.destroy();
                resolve(null);
            });
        });
    } catch (e) {
        return null;
    }
}

async function main() {
    console.log('Start fixing images...');
    
    const articles = await prisma.hotarticle.findMany({
        where: {
            OR: [
                { coverImage: { startsWith: 'http' } },
                { content: { contains: 'http' } } // rough check
            ]
        }
    });

    console.log(`Found ${articles.length} candidates.`);
    
    let processed = 0;

    for (const article of articles) {
        let changed = false;
        
        // 1. Fix Cover Image
        if (article.coverImage && (article.coverImage.startsWith('http') || article.coverImage.startsWith('//'))) {
            let coverUrl = article.coverImage;
            if (coverUrl.startsWith('//')) coverUrl = 'https:' + coverUrl;
            
            console.log(`[${article.id}] Downloading cover: ${coverUrl}`);
            const localCover = await downloadImage(coverUrl, article.sourceUrl || undefined);
            if (localCover) {
                article.coverImage = localCover;
                changed = true;
            }
        }

        // 2. Fix Content Images
        if (article.content && (article.content.includes('<img') && (article.content.includes('http:') || article.content.includes('https:')))) {
            const $ = cheerio.load(article.content, { xmlMode: false });
            const $body = $('body');
            const imgs = $body.find('img');
            
            if (imgs.length > 0) {
                console.log(`[${article.id}] Checking ${imgs.length} content images...`);
                const imgPromises: Promise<void>[] = [];
                
                imgs.each((_, el) => {
                    const $img = $(el);
                    const src = $img.attr('src');
                    if (src && (src.startsWith('http') || src.startsWith('//'))) {
                        let imgUrl = src;
                        if (imgUrl.startsWith('//')) imgUrl = 'https:' + imgUrl;
                        
                        const p = downloadImage(imgUrl, article.sourceUrl || undefined).then(localUrl => {
                            if (localUrl) {
                                $img.attr('src', localUrl);
                                $img.removeAttr('loading');
                                $img.removeAttr('srcset');
                                changed = true;
                            }
                        });
                        imgPromises.push(p);
                    }
                });
                
                if (imgPromises.length > 0) {
                    await Promise.all(imgPromises);
                    if (changed) {
                        article.content = $body.html();
                    }
                }
            }
        }

        if (changed) {
            await prisma.hotarticle.update({
                where: { id: article.id },
                data: {
                    coverImage: article.coverImage,
                    content: article.content
                }
            });
            console.log(`[${article.id}] Updated.`);
        }
        
        processed++;
        if (processed % 10 === 0) console.log(`Processed ${processed}/${articles.length}`);
    }

    console.log('Done.');
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
