export const PODCAST_PROFILE_VERSION = 'native-v16-min-2min';

export type PodcastDurationMinutes = 2 | 3 | 4;

export function normalizePodcastDurationMinutes(value: unknown): PodcastDurationMinutes {
    const parsed = Number(value);
    return parsed === 2 || parsed === 4 ? parsed : 3;
}

export function podcastDurationBounds(minutes: PodcastDurationMinutes) {
    return {
        targetSeconds: minutes * 60,
        minSeconds: minutes === 2 ? 80 : minutes === 3 ? 120 : 180,
        maxSeconds: minutes === 2 ? 160 : minutes === 3 ? 240 : 300,
        instruction: `硬性要求：主节目目标时长约${minutes}分钟，内容完整的前提下尽量贴近${minutes}分钟。`,
    };
}
