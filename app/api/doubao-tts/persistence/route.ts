
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { generateTTS } from '@/app/lib/doubao-tts';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { guardPaidApi } from '@/app/lib/paid-api-guard';

export async function POST(request: NextRequest) {
    try {
        const guarded = await guardPaidApi(request, {
            scope: 'doubao-tts-persistence',
            allowPublicWeb: true,
            publicLimits: [
                { name: 'minute', limit: 10, windowMs: 60_000 },
                { name: 'day', limit: 100, windowMs: 86_400_000 },
            ],
            authenticatedLimits: [
                { name: 'minute', limit: 10, windowMs: 60_000 },
                { name: 'day', limit: 50, windowMs: 86_400_000 },
            ],
        });
        if (guarded.response) return guarded.response;

        let text, articleId;
        try {
            const body = await request.json();
            text = body.text;
            articleId = body.articleId;
        } catch (e) {
            // If request.json() fails, it's likely an empty body or aborted request.
            return NextResponse.json({ error: 'Invalid JSON body or request aborted' }, { status: 400 });
        }

        if (typeof text !== 'string' || !text.trim() || text.length > 4_000 || !articleId) {
            return NextResponse.json({ error: 'Missing text or articleId' }, { status: 400 });
        }

        const textHash = crypto.createHash('sha256').update(text).digest('hex');
        const audioDir = path.join(process.cwd(), 'public', 'audio', 'tts');
        const filename = `${textHash}.mp3`;
        const filePath = path.join(audioDir, filename);
        // Use API route to serve audio to avoid static file serving latency in dev mode
        const publicUrl = `/api/audio/tts/${filename}`;

        // 1. Check DB and File
        const existingRecord = await prisma.podcastplayback.findFirst({
            where: {
                articleId: String(articleId),
                textHash: textHash,
                status: 'completed'
            }
        });

        if (existingRecord) {
            if (fs.existsSync(filePath)) {
                return NextResponse.json({ 
                    url: publicUrl, 
                    duration: existingRecord.duration,
                    fromCache: true 
                });
            } else {
                // DB says exists, but file missing. Delete DB record and regenerate.
                await prisma.podcastplayback.deleteMany({
                    where: {
                        articleId: String(articleId),
                        textHash: textHash
                    }
                });
            }
        }

        // 匿名访客只能读取已生成缓存，不能触发新的计费任务。
        if (!guarded.access.isAdmin) {
            return NextResponse.json({ error: 'Audio is not pre-generated' }, { status: 404 });
        }

        // 2. Generate Audio
        const audioBuffer = await generateTTS(text);

        // 3. Save to File
        if (!fs.existsSync(audioDir)) {
            fs.mkdirSync(audioDir, { recursive: true });
        }
        fs.writeFileSync(filePath, audioBuffer);

        // 4. Save to DB
        // Calculate duration approx: MP3 24khz/32kbps? 
        // 1 byte approx 8/bitrate * duration? 
        // Let's just store file size or null for now.
        // Actually, we can update duration later if needed.
        
        await prisma.podcastplayback.upsert({
            where: {
                articleId_textHash: {
                    articleId: String(articleId),
                    textHash: textHash
                }
            },
            update: {
                status: 'completed',
                audioUrl: publicUrl,
                updatedAt: new Date()
            },
            create: {
                articleId: String(articleId),
                textHash: textHash,
                status: 'completed',
                audioUrl: publicUrl
            }
        });

        return NextResponse.json({ 
            url: publicUrl, 
            fromCache: false 
        });

    } catch (error: any) {
        console.error('[TTS Persistence] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
