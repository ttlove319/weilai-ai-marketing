
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { generatePodcast } from '@/lib/doubao/podcastGenerator';
import crypto from 'crypto';
import { guardPaidApi, isAllowedPublicSource } from '@/app/lib/paid-api-guard';
import { normalizePodcastDurationMinutes, PODCAST_PROFILE_VERSION } from '@/lib/doubao/podcastProfile';
import { podcastArticleIdAliases, podcastFileExists, selectPodcastPlayback } from '@/lib/doubao/podcastPlaybackLookup';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { text: rawText, articleId: rawArticleId, promptText: rawPromptText, mode: rawMode, trigger } = body;
        // Older mini-program releases sent trigger=true from trusted public
        // pages. Keep them playback-only: public requests never start paid TTS.
        const shouldTrigger = trigger === true && !isAllowedPublicSource(request);
        const durationMinutes = normalizePodcastDurationMinutes(body.durationMinutes);

        const guarded = await guardPaidApi(request, shouldTrigger ? {
            scope: 'doubao-podcast-generate',
            authenticatedLimits: [
                { name: 'hour', limit: 3, windowMs: 3_600_000 },
                { name: 'day', limit: 10, windowMs: 86_400_000 },
            ],
        } : {
            scope: 'doubao-podcast-lookup',
            allowPublicWeb: true,
            publicLimits: [
                { name: 'minute', limit: 30, windowMs: 60_000 },
                { name: 'day', limit: 500, windowMs: 86_400_000 },
            ],
            authenticatedLimits: [{ name: 'minute', limit: 60, windowMs: 60_000 }],
        });
        if (guarded.response) return guarded.response;
        if (shouldTrigger && !guarded.access.isAdmin) {
            return NextResponse.json({ error: '无播客生成权限' }, { status: 403 });
        }
        
        if (!rawText || !rawArticleId) {
            return NextResponse.json({ error: 'Missing text or articleId' }, { status: 400 });
        }

        const articleId = String(rawArticleId).trim().slice(0, 191);
        const text = String(rawText)
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 12000);
        const promptText = String(rawPromptText || '').trim().slice(0, 1000);
        const mode = ['summary', 'prompt', 'dialog'].includes(rawMode) ? rawMode : 'summary';
        if (!articleId || !text) {
            return NextResponse.json({ error: 'Invalid text or articleId' }, { status: 400 });
        }

        // Prompt/mode affect the generated programme, so they must be part of the cache key.
        const textHash = crypto.createHash('sha256')
            .update(JSON.stringify({ text, promptText, mode, durationMinutes, profile: PODCAST_PROFILE_VERSION }))
            .digest('hex');

        // Check DB for existing playback (graceful if table missing)
        let playback: any = null;
        try {
            playback = await prisma.podcastplayback.findUnique({
                where: {
                    articleId_textHash: { articleId, textHash }
                }
            });

            // Android may store gallery records as a numeric ID while older
            // mini-program releases query the same article as gallery-<id>.
            // Public requests are playback-only, so resolve both aliases and
            // ignore text-hash differences without starting a paid TTS job.
            if (!shouldTrigger) {
                const articlePlaybacks = await prisma.podcastplayback.findMany({
                    where: { articleId: { in: podcastArticleIdAliases(articleId) } },
                    orderBy: { updatedAt: 'desc' },
                    take: 20
                });
                const selected = selectPodcastPlayback(articlePlaybacks);
                if (selected.status === 'processing') {
                    return NextResponse.json({ status: 'processing', articleFallback: true });
                }
                if (selected.status === 'completed') {
                    return NextResponse.json({
                        status: 'completed',
                        audioUrl: selected.playback.audioUrl,
                        duration: selected.playback.duration || 0,
                        articleFallback: true
                    });
                }
                return NextResponse.json({ status: selected.status });
            }
        } catch (e: any) {
            console.error('[API] Podcast Playback Lookup Error:', e.code, e.message);
            return NextResponse.json({ error: 'Podcast storage unavailable' }, { status: 503 });
        }

        if (playback) {
            if (playback.status === 'completed') {
                if (podcastFileExists(playback.audioUrl)) {
                    return NextResponse.json({ status: 'completed', audioUrl: playback.audioUrl });
                }
                // A previous standalone rebuild may have removed the generated
                // file. Mark the cache entry invalid so a user-triggered request
                // regenerates it instead of returning a permanent 404 URL.
                await prisma.podcastplayback.update({
                    where: { articleId_textHash: { articleId, textHash } },
                    data: { status: 'failed', audioUrl: null, updatedAt: new Date() }
                });
                playback = { ...playback, status: 'failed', audioUrl: null };
            } else if (playback.status === 'processing') {
                 // Generation may legitimately take up to 10 minutes. Keep the
                 // stale threshold beyond that limit to avoid duplicate billable jobs.
                 const staleBefore = new Date(Date.now() - 12 * 60 * 1000);
                 if (new Date(playback.updatedAt) < staleBefore) {
                     if (!shouldTrigger) {
                        return NextResponse.json({ status: 'failed', message: 'Job stale' });
                     }
                 } else {
                     return NextResponse.json({ status: 'processing' });
                 }
            } else if (playback.status === 'failed') {
                 if (!shouldTrigger) {
                    return NextResponse.json({ status: 'failed' });
                 }
            }
        }

        if (shouldTrigger) {
             // Claim the job before starting it. Concurrent taps/requests then observe
             // the processing row and cannot start another billable generation.
             try {
                 if (playback) {
                     await prisma.podcastplayback.update({
                         where: { articleId_textHash: { articleId, textHash } },
                         data: { status: 'processing', audioUrl: null, updatedAt: new Date() }
                     });
                 } else {
                     await prisma.podcastplayback.create({
                         data: { articleId, textHash, status: 'processing', audioUrl: null, duration: 0 }
                     });
                 }
             } catch (e: any) {
                 if (e?.code === 'P2002') {
                     return NextResponse.json({ status: 'processing' });
                 }
                 throw e;
             }

             console.log(`[API] Triggering podcast generation for ${articleId}`);
             generatePodcast({
                 text,
                 articleId,
                 promptText,
                 mode,
                 textHash,
                 targetDurationMinutes: durationMinutes
             }).catch(err => console.error('Background Generation Error:', err));
             
             return NextResponse.json({ status: 'processing', debug: 'triggered' });
        }

        return NextResponse.json({ status: 'not_found' });

    } catch (error: any) {
        console.error('Podcast Generate API Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
