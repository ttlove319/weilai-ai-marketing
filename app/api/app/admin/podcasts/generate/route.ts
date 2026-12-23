import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requireAppGalleryCreate } from '@/app/lib/app-gallery-auth';
import { generatePodcast } from '@/lib/doubao/podcastGenerator';
import { normalizePodcastDurationMinutes, PODCAST_PROFILE_VERSION } from '@/lib/doubao/podcastProfile';
import { podcastArticleIdAliases, selectPodcastPlayback } from '@/lib/doubao/podcastPlaybackLookup';

export const dynamic = 'force-dynamic';

function cleanPodcastText(value: unknown) {
    return String(value || '')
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
}

export async function POST(request: NextRequest) {
    const access = await requireAppGalleryCreate(request);
    if (!access.user) return NextResponse.json({ error: access.error }, { status: access.status });

    const body = await request.json().catch(() => ({}));
    const articleId = String(body.articleId || '').trim().slice(0, 191);
    const text = cleanPodcastText(body.text);
    const durationMinutes = normalizePodcastDurationMinutes(body.durationMinutes);
    const force = body.force === true;
    const lookupOnly = body.lookupOnly === true;
    if (!articleId || !text) return NextResponse.json({ error: '缺少文章或正文' }, { status: 400 });

    const promptText = '';
    const mode = 'summary' as const;
    const textHash = crypto.createHash('sha256')
        .update(JSON.stringify({ text, promptText, mode, durationMinutes, profile: PODCAST_PROFILE_VERSION }))
        .digest('hex');

    const existing = await prisma.podcastplayback.findUnique({
        where: { articleId_textHash: { articleId, textHash } },
    });
    if (lookupOnly || !force) {
        const articlePlaybacks = await prisma.podcastplayback.findMany({
            where: { articleId: { in: podcastArticleIdAliases(articleId) } },
            orderBy: { updatedAt: 'desc' },
            take: 20,
        });
        const selected = selectPodcastPlayback(articlePlaybacks);
        if (selected.status === 'processing') return NextResponse.json({ status: 'processing' });
        if (selected.status === 'completed') {
            return NextResponse.json({
                status: 'completed',
                audioUrl: selected.playback.audioUrl,
                duration: selected.playback.duration || 0,
            });
        }
        if (lookupOnly) return NextResponse.json({ status: selected.status });
    }
    if (existing?.status === 'processing') return NextResponse.json({ status: 'processing' });

    await prisma.podcastplayback.upsert({
        where: { articleId_textHash: { articleId, textHash } },
        update: { status: 'processing', audioUrl: null, duration: 0, updatedAt: new Date() },
        create: { articleId, textHash, status: 'processing', audioUrl: null, duration: 0 },
    });

    generatePodcast({ text, articleId, mode, textHash, targetDurationMinutes: durationMinutes })
        .catch(error => console.error('[App Podcast] Background generation failed:', error));
    return NextResponse.json({ status: 'processing' });
}
