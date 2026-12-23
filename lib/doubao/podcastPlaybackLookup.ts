import fs from 'node:fs';
import path from 'node:path';

export type PodcastPlaybackLookupItem = {
    articleId: string;
    status: string;
    audioUrl: string | null;
    duration: number | null;
    updatedAt: Date;
};

export function podcastArticleIdAliases(articleId: string) {
    const galleryMatch = /^gallery-(\d+)$/.exec(articleId);
    if (galleryMatch) return [articleId, galleryMatch[1]];
    if (/^\d+$/.test(articleId)) return [articleId, `gallery-${articleId}`];
    return [articleId];
}

export function podcastFileExists(audioUrl: string | null | undefined) {
    if (!audioUrl) return false;
    if (!audioUrl.startsWith('/podcasts/') && !audioUrl.startsWith('/api/doubao/podcast/audio/')) return true;
    const fileName = path.basename(audioUrl);
    const runtimeRoot = process.cwd();
    const siteRoot = runtimeRoot.endsWith(path.join('.next', 'standalone'))
        ? path.resolve(runtimeRoot, '..', '..')
        : runtimeRoot;
    return [
        path.join(runtimeRoot, 'public', 'podcasts', fileName),
        path.join(siteRoot, 'public', 'podcasts', fileName),
    ].some(filePath => fs.existsSync(filePath));
}

export function selectPodcastPlayback(items: PodcastPlaybackLookupItem[]) {
    const processing = items.find(item => item.status === 'processing');
    if (processing) return { status: 'processing' as const, playback: processing };

    const completed = items.find(item => item.status === 'completed' && podcastFileExists(item.audioUrl));
    if (completed) return { status: 'completed' as const, playback: completed };

    if (items.length > 0) return { status: 'failed' as const, playback: items[0] };
    return { status: 'not_found' as const, playback: null };
}
