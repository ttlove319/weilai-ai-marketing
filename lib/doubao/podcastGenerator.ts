
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { ProtocolMessage, MsgType, MsgTypeFlagBits, EventType } from '@/lib/volcengine/protocol';
import { getSettings } from '@/app/lib/settings';
import { prisma } from '@/app/lib/prisma';
import { generateTTS } from '@/app/lib/doubao-tts';
import { normalizePodcastDurationMinutes, podcastDurationBounds, PodcastDurationMinutes } from '@/lib/doubao/podcastProfile';

// const prisma = new PrismaClient(); // Removed to use shared instance

const DEFAULT_ENDPOINT = "wss://openspeech.bytedance.com/api/v3/sami/podcasttts";
const DEFAULT_RESOURCE_ID = "volc.service_type.10050";
const PODCAST_INPUT_LIMIT = 360;
const REQUIRED_MARKETING_CLOSING = '最后，如果您有网站、小程序、软件、AI应用或其他技术开发需求，欢迎联系我，我们可以进一步沟通。';

function buildPodcastSource(text: string): string {
    const normalized = text.replace(/\s+/g, ' ').trim();
    if (normalized.length <= PODCAST_INPUT_LIMIT) return normalized;

    // Preserve both the setup and the conclusion instead of blindly cutting
    // the article mid-sentence. The native podcast model then turns this
    // compact source into a complete programme within the target duration.
    const headTarget = 245;
    const tailTarget = PODCAST_INPUT_LIMIT - headTarget;
    const headWindow = normalized.slice(0, headTarget + 80);
    const headBreak = Math.max(
        headWindow.lastIndexOf('。', headTarget),
        headWindow.lastIndexOf('！', headTarget),
        headWindow.lastIndexOf('？', headTarget),
        headWindow.lastIndexOf('；', headTarget)
    );
    const head = normalized.slice(0, headBreak >= 320 ? headBreak + 1 : headTarget).trim();
    const tailWindow = normalized.slice(-tailTarget - 80);
    const tailBreakCandidates = ['。', '！', '？', '；']
        .map(mark => tailWindow.indexOf(mark))
        .filter(index => index >= 0 && index <= 80);
    const tailBreak = tailBreakCandidates.length ? Math.min(...tailBreakCandidates) + 1 : 80;
    const tail = tailWindow.slice(tailBreak).trim();
    return `${head}\n\n以下是文章结论部分：${tail}`.slice(0, PODCAST_INPUT_LIMIT + 20);
}
function getMp3DurationSeconds(buffer: Buffer): number {
    const bitrateV1L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
    const bitrateV2L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
    const baseSampleRates = [44100, 48000, 32000];
    let offset = 0;
    let duration = 0;

    if (buffer.length >= 10 && buffer.toString('ascii', 0, 3) === 'ID3') {
        const size = ((buffer[6] & 0x7f) << 21) | ((buffer[7] & 0x7f) << 14) | ((buffer[8] & 0x7f) << 7) | (buffer[9] & 0x7f);
        offset = 10 + size;
    }

    while (offset + 4 <= buffer.length) {
        if (buffer[offset] !== 0xff || (buffer[offset + 1] & 0xe0) !== 0xe0) {
            offset += 1;
            continue;
        }
        const versionBits = (buffer[offset + 1] >> 3) & 0x03;
        const layerBits = (buffer[offset + 1] >> 1) & 0x03;
        const bitrateIndex = (buffer[offset + 2] >> 4) & 0x0f;
        const sampleRateIndex = (buffer[offset + 2] >> 2) & 0x03;
        const padding = (buffer[offset + 2] >> 1) & 0x01;
        if (versionBits === 1 || layerBits !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) {
            offset += 1;
            continue;
        }

        const isMpeg1 = versionBits === 3;
        const sampleRateDivisor = isMpeg1 ? 1 : (versionBits === 2 ? 2 : 4);
        const sampleRate = baseSampleRates[sampleRateIndex] / sampleRateDivisor;
        const bitrate = (isMpeg1 ? bitrateV1L3 : bitrateV2L3)[bitrateIndex] * 1000;
        const samplesPerFrame = isMpeg1 ? 1152 : 576;
        const frameLength = Math.floor((isMpeg1 ? 144 : 72) * bitrate / sampleRate) + padding;
        if (!frameLength || offset + frameLength > buffer.length) {
            offset += 1;
            continue;
        }
        duration += samplesPerFrame / sampleRate;
        offset += frameLength;
    }
    return duration;
}

interface PodcastGenerationOptions {
    text: string;
    articleId: string;
    promptText?: string;
    mode?: 'summary' | 'prompt' | 'dialog';
    textHash?: string;
    speakerInfo?: Record<string, any>;
    targetDurationMinutes?: PodcastDurationMinutes;
}

export async function generatePodcast(options: PodcastGenerationOptions) {
    const { text, articleId, promptText, mode = 'summary', speakerInfo } = options;
    const targetDurationMinutes = normalizePodcastDurationMinutes(options.targetDurationMinutes);
    const durationBounds = podcastDurationBounds(targetDurationMinutes);
    const textHash = options.textHash || crypto.createHash('sha256')
        .update(JSON.stringify({ text, promptText: promptText || '', mode, targetDurationMinutes }))
        .digest('hex');

    console.log(`[PodcastGenerator] Starting generation for article ${articleId}`);

    // Update DB to processing
    try {
        await prisma.podcastplayback.upsert({
            where: {
                articleId_textHash: {
                    articleId,
                    textHash
                }
            },
            update: {
                status: 'processing',
                updatedAt: new Date()
            },
            create: {
                articleId,
                textHash,
                status: 'processing',
                audioUrl: null,
                duration: 0
            }
        });
    } catch (e) {
        console.error('[PodcastGenerator] DB Error:', e);
        return; // Stop if DB fails
    }

    try {
        const settings = await getSettings();
        // Prioritize Podcast-specific settings, fallback to Doubao settings or Env
        const appId = settings.podcast?.appId || settings.doubao?.appId || process.env.VOLC_APPID || process.env.VOLC_APP_ID || process.env.DOUBAO_APP_ID;
        const accessToken = settings.podcast?.accessToken || settings.doubao?.apiKey || process.env.VOLC_TOKEN || process.env.VOLC_ACCESS_TOKEN;
        const appKey = settings.podcast?.appKey || process.env.VOLC_PODCAST_APP_KEY || "aGjiRDfUWi";
        const resourceId = settings.podcast?.resourceId || process.env.VOLC_PODCAST_RESOURCE_ID || DEFAULT_RESOURCE_ID;
        const endpoint = settings.podcast?.wsUrl || process.env.VOLC_PODCAST_WS_URL || DEFAULT_ENDPOINT;

        if (!appId || !accessToken) {
            throw new Error("Missing Volcengine AppID or AccessToken");
        }

        const modeInstruction = mode === 'dialog'
            ? '请将内容制作成自然、有信息量、像真实交流一样的双人对谈播客。'
            : mode === 'prompt'
                ? (promptText || '请根据内容制作中文播客。')
                : '请提炼重点，制作成清晰、自然、通俗易懂的中文双人播客。';
        const fixedPodcastRequirements = [
            '不要一开场就念标题、下定义或罗列结论。先用一个常见的工作或经营场景引出真实问题，让听众知道这件事为什么与自己有关。',
            '接着用短句和日常表达解释问题，少用术语；必须使用专业词时，紧跟一句通俗解释。两位主播要有自然的追问、回应和过渡，不要像轮流朗读稿件。',
            '中段只保留四到六个最有价值的信息点，说明具体怎么做、为什么这样做，以及企业经营者能感受到的实际变化。不得虚构案例、数据或效果承诺，也不要重复或额外扩写。',
            durationBounds.instruction,
            '整体语气友好、克制、有温度，节奏舒展。正文结尾用一句自然总结收住，不要添加营销内容、联系方式、优惠或行动号召；固定联系收尾会由后续独立音频添加。'
        ].join('');
        const modePrompt = `${modeInstruction}${fixedPodcastRequirements}`;
        const reqParams: any = {
            input_id: articleId,
            input_text: buildPodcastSource(text),
            prompt_text: modePrompt,
            action: 0,
            use_head_music: true,
            use_tail_music: false,
            audio_config: { format: "mp3", sample_rate: 24000, speech_rate: -5 },
            input_info: { input_url: "", return_audio_url: false, only_nlp_text: false }
        };
        if (speakerInfo) reqParams.speaker_info = speakerInfo;

        const headers: any = {
            "X-Api-App-Id": appId,
            "X-Api-App-Key": appKey,
            "X-Api-Access-Key": accessToken,
            "X-Api-Resource-Id": resourceId,
            "X-Api-Connect-Id": crypto.randomUUID()
        };

        const ws = new WebSocket(endpoint, { headers, perMessageDeflate: false });

        // Standalone deployments change cwd to `.next/standalone`. Store the
        // canonical audio outside `.next` so a later rebuild cannot delete it,
        // then expose a hard-linked copy from the active standalone public dir.
        const runtimeRoot = process.cwd();
        const siteRoot = runtimeRoot.endsWith(path.join('.next', 'standalone'))
            ? path.resolve(runtimeRoot, '..', '..')
            : runtimeRoot;
        const outputPath = path.join(siteRoot, 'public', 'podcasts');
        const servedOutputPath = path.join(runtimeRoot, 'public', 'podcasts');
        if (!fs.existsSync(outputPath)) {
            fs.mkdirSync(outputPath, { recursive: true });
        }
        
        // Use a temporary filename during generation
        const safeArticleId = crypto.createHash('sha256').update(articleId).digest('hex').slice(0, 16);
        const tempFileName = `${safeArticleId}_${textHash}_temp.mp3`;
        const finalFileName = `${safeArticleId}_${textHash}.mp3`;
        const tempFilePath = path.join(outputPath, tempFileName);
        const finalFilePath = path.join(outputPath, finalFileName);
        
        const fileStream = fs.createWriteStream(tempFilePath);

        const sessionId = crypto.randomUUID();
        let audioReceived = false;
        let sessionFinished = false;
        let errorHandled = false;
        let finishSessionSent = false;
        let roundEndTimer: NodeJS.Timeout | null = null;
        let reportedPodcastDuration = 0;
        const requestFinishSession = () => {
            if (finishSessionSent || ws.readyState !== WebSocket.OPEN) return;
            finishSessionSent = true;
            const message = new ProtocolMessage(MsgType.FULL_CLIENT_REQUEST, MsgTypeFlagBits.WITH_EVENT);
            message.event = EventType.FINISH_SESSION;
            message.sessionId = sessionId;
            message.payload = Buffer.from("{}");
            ws.send(message.marshal());
        };
        const generationTimeout = setTimeout(() => {
            handleError(new Error('Podcast generation timed out'));
            ws.close();
        }, 10 * 60 * 1000);

        ws.on('upgrade', (response) => {
            const logId = response.headers['x-tt-logid'];
            if (logId) console.log(`[PodcastGenerator] x-tt-logid: ${logId}`);
        });

        ws.on('open', () => {
            console.log('[PodcastGenerator] WS Connected');
            
            // 1. Send StartConnection
            const startConnMsg = new ProtocolMessage(MsgType.FULL_CLIENT_REQUEST, MsgTypeFlagBits.WITH_EVENT);
            startConnMsg.event = EventType.START_CONNECTION;
            startConnMsg.payload = Buffer.from("{}");
            ws.send(startConnMsg.marshal());

        });

        ws.on('message', async (data: Buffer) => {
            try {
                const msg = ProtocolMessage.unmarshal(data);

                if (msg.event === EventType.CONNECTION_STARTED) {
                    const startSessionMsg = new ProtocolMessage(MsgType.FULL_CLIENT_REQUEST, MsgTypeFlagBits.WITH_EVENT);
                    startSessionMsg.event = EventType.START_SESSION;
                    startSessionMsg.sessionId = sessionId;
                    startSessionMsg.payload = Buffer.from(JSON.stringify(reqParams));
                    ws.send(startSessionMsg.marshal());
                    return;
                }

                // V3 audio chunks may omit the event flag after the round starts.
                if (msg.type === MsgType.AUDIO_ONLY_SERVER) {
                    if (msg.payload && msg.payload.length > 0) {
                        // A previous round's idle timer must never terminate the
                        // session while later-round audio is still arriving.
                        if (roundEndTimer) {
                            clearTimeout(roundEndTimer);
                            roundEndTimer = null;
                        }
                        fileStream.write(msg.payload);
                        audioReceived = true;
                    }
                } else if (msg.type === MsgType.ERROR || msg.event === EventType.CONNECTION_FAILED || msg.event === EventType.SESSION_FAILED) {
                    const detail = msg.payload?.toString('utf8') || '';
                    throw new Error(`Server Error Code: ${msg.errorCode || msg.event}${detail ? ` - ${detail}` : ''}`);
                } else if (msg.type === MsgType.FULL_SERVER_RESPONSE) {
                    if (msg.event === EventType.PODCAST_ROUND_START) {
                        if (roundEndTimer) clearTimeout(roundEndTimer);
                    } else if (msg.event === EventType.PODCAST_ROUND_END) {
                        if (roundEndTimer) clearTimeout(roundEndTimer);
                        try {
                            const roundMeta = JSON.parse(msg.payload?.toString('utf8') || '{}');
                            if (Number.isFinite(Number(roundMeta.end_time))) {
                                reportedPodcastDuration = Math.max(reportedPodcastDuration, Number(roundMeta.end_time));
                            } else if (Number.isFinite(Number(roundMeta.audio_duration))) {
                                reportedPodcastDuration += Number(roundMeta.audio_duration);
                            }
                        } catch {}
                        // PodcastEnd is documented as optional. If no new round or
                        // terminal event follows, close the session after an idle grace period.
                        // Some V3 sessions omit PODCAST_END. Keep a generous idle
                        // fallback, but only after audio has truly stopped.
                        roundEndTimer = setTimeout(requestFinishSession, 90000);
                    } else if (msg.event === EventType.PODCAST_END) {
                        console.log('[PodcastGenerator] Podcast Ended');
                        if (roundEndTimer) clearTimeout(roundEndTimer);
                        requestFinishSession();
                    }
                }

                if (msg.event === EventType.SESSION_FINISHED) {
                    console.log('[PodcastGenerator] Session Finished');
                    sessionFinished = true;
                    if (roundEndTimer) clearTimeout(roundEndTimer);
                    const finishConnectionMsg = new ProtocolMessage(MsgType.FULL_CLIENT_REQUEST, MsgTypeFlagBits.WITH_EVENT);
                    finishConnectionMsg.event = EventType.FINISH_CONNECTION;
                    finishConnectionMsg.payload = Buffer.from("{}");
                    ws.send(finishConnectionMsg.marshal(), () => ws.close());
                }
            } catch (err) {
                console.error('[PodcastGenerator] Message Parse Error:', err);
                ws.close();
                handleError(err);
            }
        });

        ws.on('close', async () => {
            console.log('[PodcastGenerator] WS Closed');
            clearTimeout(generationTimeout);
            fileStream.end();
        });

        fileStream.on('finish', async () => {
            if (sessionFinished && audioReceived) {
                // The podcast model filters marketing instructions. Generate the
                // fixed closing independently with normal TTS, then concatenate
                // its MP3 frames after the podcast before publishing the file.
                try {
                    const closingAudio = await generateTTS(REQUIRED_MARKETING_CLOSING);
                    if (!closingAudio.length) throw new Error('Marketing closing TTS returned no audio');
                    const generatedAudio = fs.readFileSync(tempFilePath);
                    const parsedPodcastDuration = getMp3DurationSeconds(generatedAudio);
                    // The actual MP3 frames are authoritative. Provider metadata
                    // can be cumulative, milliseconds, or otherwise inconsistent.
                    const measuredPodcastDuration = parsedPodcastDuration > 0
                        ? parsedPodcastDuration
                        : reportedPodcastDuration;
                    const closingDuration = getMp3DurationSeconds(closingAudio);
                    const totalDuration = measuredPodcastDuration + closingDuration;
                    if (totalDuration < durationBounds.minSeconds) {
                        throw new Error(`Podcast shorter than required minimum: ${totalDuration.toFixed(1)}s`);
                    }
                    if (totalDuration > durationBounds.maxSeconds) {
                        throw new Error(`Podcast longer than allowed maximum: ${totalDuration.toFixed(1)}s`);
                    }
                    fs.appendFileSync(tempFilePath, closingAudio);
                    if (fs.existsSync(finalFilePath)) fs.unlinkSync(finalFilePath);
                    fs.renameSync(tempFilePath, finalFilePath);

                    if (servedOutputPath !== outputPath) {
                        fs.mkdirSync(servedOutputPath, { recursive: true });
                        const servedFilePath = path.join(servedOutputPath, finalFileName);
                        try {
                            if (fs.existsSync(servedFilePath)) fs.unlinkSync(servedFilePath);
                            fs.linkSync(finalFilePath, servedFilePath);
                        } catch {
                            fs.copyFileSync(finalFilePath, servedFilePath);
                        }
                    }
                    
                    // Update DB
                    await prisma.podcastplayback.update({
                        where: {
                            articleId_textHash: { articleId, textHash }
                        },
                        data: {
                            status: 'completed',
                            audioUrl: `/api/doubao/podcast/audio/${finalFileName}`,
                            duration: Math.round(totalDuration)
                        }
                    });
                    console.log('[PodcastGenerator] Success, saved to DB');
                } catch (err) {
                    console.error('[PodcastGenerator] Error saving file:', err);
                    handleError(err);
                }
            } else {
                 if (!sessionFinished) {
                     handleError(new Error("Connection closed before session finished"));
                 }
            }
        });

        ws.on('error', (err) => {
            console.error('[PodcastGenerator] WS Error:', err);
            handleError(err);
        });

        async function handleError(err: any) {
             if (errorHandled) return;
             errorHandled = true;
             clearTimeout(generationTimeout);
             if (roundEndTimer) clearTimeout(roundEndTimer);
             console.error('[PodcastGenerator] Generation failed:', err instanceof Error ? err.message : err);
             fileStream.end();
             try {
                 if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
             } catch(e) {}

             await prisma.podcastplayback.update({
                where: {
                     articleId_textHash: { articleId, textHash }
                },
                data: {
                    status: 'failed'
                }
            });
        }

    } catch (error) {
        console.error('[PodcastGenerator] Setup Error:', error);
        await prisma.podcastplayback.update({
            where: {
                    articleId_textHash: { articleId, textHash }
            },
            data: {
                status: 'failed'
            }
        });
    }
}
