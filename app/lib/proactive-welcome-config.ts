import type { ProactiveWelcomeConfig, ProactiveWelcomeMusicTrack, ProactiveWelcomeQuote } from '@/app/types';

export const PROACTIVE_WELCOME_VOICE = 'zh_female_wanwanxiaohe_moon_bigtts' as const;
export const PROACTIVE_WELCOME_TEXT = '你好喔，欢迎来到未来已来。我是这里的智能客服，见到你真的好开心。';
export const PROACTIVE_WELCOME_CLOSING = '我们呢，是要帮企业把智能客服、知识库真正用起来，也让官网更容易被看见、把询盘好好接住。你想看案例，或想聊聊需求，直接跟我说就好了喔。';

const RAW_QUOTES: Array<[string, string]> = [
  ['美好的未来，从现在开始。','你好想要的那种明天，其实不会自己跑过来。你现在做个决定、跨出那一步，未来才会被点亮。'],
  ['心向远方，未来可期。','把目光放在你想去的明天，今天走起来会更有力气。乐观不是假装没困难，而是相信前面一定有光，而且现在就可以迎上去。'],
  ['今日种下的决心，就是明天的风景。','未来不是等来的，是从现在一点点长出来的。你今天认真做的这件事，其实正在把明天变得更好喔。'],
  ['面向阳光，阴影就在身后。','把心转到更好的明天，眼前的难处就不会把你整个人挡住。先看见光，再朝光走，未来会一点点亮起来的。'],
  ['每一个今天，都在改写明天。','不用把希望都放到很远的以后啦。从现在把事情做好，明天就会不太一样，美好的未来也是这样一天天跑出来的。'],
  ['希望在前，步子就会更稳。','先相信会有更好的明天，再把今天的路走好。心里有向往，脚才知道往哪走，未来也才会慢慢靠近你。'],
  ['未来不会辜负向前走的人。','只要你心里想的是美好，而且现在就开始走，时间会把路走宽的。停在原地，未来不会自己过来；往前走，明天才会打开喔。'],
  ['最好的时候，就是现在。','不用一直说以后再开始，等条件都齐了再出发。美好的未来要有一个起点，这个起点，就是你此刻愿意跨出去的时候。'],
  ['向前看，才有新的天地。','一直回头，看到的多半是走过的风景。抬起头来看看明天，路才会打开，美好的未来也才会走到你眼前喔。'],
  ['有希望的人，走得更远。','乐观不是说说而已，它是你愿意为更好的明天，从现在就出发。心里有希望，路再长，也看得到光喔。'],
  ['明天的美好，藏在今天的行动里。','你想要的未来也许有一点远，可是通往它的门，就在脚边这一步。你现在做的事，就是在迎接那个更好的明天。'],
  ['心中有光，前方就不会暗。','把对美好未来的那份期待放在心里，再难走的路，也看得到方向。光不用很大，只要你现在还朝它走就好。'],
  ['从这一刻起，未来就不再遥远。','不是以后有空再开始，而是现在开始，明天才会不一样。你一跨出去，美好的未来就真正开始靠近你了。'],
  ['向往美好，本身就是力量。','当你真心期待一个更好的明天，其实你已经在靠近它了。把这股力量用在今天，未来才会真的被改变喔。'],
  ['旧的一天过去，新的可能就开始了。','不用被昨天绑住啦。面向未来，生活会重新打开，美好也常常是从你愿意再开始的那一刻进来的。'],
  ['把信心交给明天，把行动留在今天。','美好的未来值得盼望，也值得从现在就去做。只盼望却不行动，明天还是远的；两边一起，未来才会靠近你喔。'],
  ['走在希望里的人，不会真正迷路。','心里装着对未来的热爱，眼前的弯路，也只是通向更好明天的一小段。保持乐观，继续往前，路会再变得清楚的。'],
  ['未来是给敢于开始的人。','先想一个更好的明天，再从现在动身，美好才不会只停在想象里。开始了，未来才会真正属于你喔。'],
  ['看见曙光，就要迎上去。','美好的未来不会只在远处等你喔。你现在走过去，它才会越来越近；你一迎上去，明天的光就会更亮一点。'],
  ['乐观的人，先把明天照亮。','不是等世界先完美了，才值得去盼望。你先相信美好，并从现在做起，明天才更有机会一点点变好。'],
  ['起点就在脚下，未来就在前方。','不用等到所有条件都齐了再走。从现在出发，美好的明天就会开始生长，路也会在走的时候一点点出现。'],
  ['凡是过往，皆为序章。','已经走过的路，不管顺或逆，都只是开场而已。真正美好的故事还在后面，从你现在抬头往前、愿意走向明天的这一刻写起。'],
  ['长风破浪会有时，直挂云帆济沧海。','眼前的风浪，挡不住你对未来的向往喔。只要现在还在走，总有一天会乘上那阵风，把美好的明天真正迎进来。'],
  ['山重水复疑无路，柳暗花明又一村。','看起来没有路的时候，常常更接近新的景色了。保持乐观，再往前走一步，美好的未来说不定就在转角喔。'],
  ['沉舟侧畔千帆过，病树前头万木春。','旧的停住了，新的春天还是会来的。把目光转到未来，不要停在已经过去的事情上，生机就会重新长出来喔。'],
  ['千里之行，始于足下。','再美好的未来，也不会自己走过来喔。从现在跨出第一步，远方才会靠近你，明天也才会一点点变得清楚。'],
  ['苟日新，日日新，又日新。','更好的明天，是今天更新一点点，明天再更新一点点，慢慢长起来的。美好的未来，就是从每一个今天开始的喔。'],
  ['天生我材必有用。','你本来就有自己的位置，值得去走向一个更好的明天。从现在把你的长处用出来，未来会更有光彩，路也会更宽喔。'],
  ['有志者事竟成。','心里装着对美好未来的向往，而且从现在就认真去做，这件事常常就能做成。志向会照亮明天，行动才会把明天带到你面前喔。'],
  ['路虽远，行则将至。','未来看起来有一点远，可是走起来就会到的。现在起步，美好的明天就不会只是愿望，它会在你的步伐里一天天靠近喔。'],
];

export const DEFAULT_PROACTIVE_QUOTES: ProactiveWelcomeQuote[] = RAW_QUOTES.map(([short, expansion], index) => ({ id: `default-${index + 1}`, short, expansion, enabled: true, order: index + 1 }));


// Preset pad music (Pixabay Content License: commercial use allowed, no attribution required).
// Files live in public/audio/proactive-welcome-bgm/ so deploys copy them into standalone public.
export const PRESET_PROACTIVE_MUSIC: ProactiveWelcomeMusicTrack[] = [
  { id: 'preset-soft-hopeful-piano-paulyudin', name: 'Soft Hopeful Piano — PaulYudin', url: '/audio/proactive-welcome-bgm/Soft-Hopeful-Piano-PaulYudin.mp3', enabled: true, order: 1 },
  { id: 'preset-hopeful-piano-sonican', name: 'Hopeful Piano — Sonican', url: '/audio/proactive-welcome-bgm/Hopeful-Piano-Sonican.mp3', enabled: true, order: 2 },
  { id: 'preset-inspiring-soft-piano-redproductions', name: 'Inspiring Soft Piano — REDproductions', url: '/audio/proactive-welcome-bgm/Inspiring-Soft-Piano-REDproductions.mp3', enabled: true, order: 3 },
  { id: 'preset-dreamy-piano-winkingfoxmusic', name: 'Dreamy Piano Soft Sound Ambient Background — WinkingFoxMusic', url: '/audio/proactive-welcome-bgm/Dreamy-Piano-WinkingFoxMusic.mp3', enabled: true, order: 4 },
  { id: 'preset-soft-piano-ambient-bransboynd', name: 'Soft Piano Ambient — Bransboynd', url: '/audio/proactive-welcome-bgm/Soft-Piano-Ambient-Bransboynd.mp3', enabled: true, order: 5 },
  { id: 'preset-ambient-grand-piano-solo-juliush', name: 'Ambient Grand Piano Solo — JuliusH', url: '/audio/proactive-welcome-bgm/Ambient-Grand-Piano-Solo-JuliusH.mp3', enabled: true, order: 6 },
];

export const DEFAULT_PROACTIVE_WELCOME: ProactiveWelcomeConfig = {
  enabled: true, cooldownHours: 6, autoPlay: true, welcomeText: PROACTIVE_WELCOME_TEXT,
  closingText: PROACTIVE_WELCOME_CLOSING, quotes: DEFAULT_PROACTIVE_QUOTES, musicUrl: '', musicTracks: PRESET_PROACTIVE_MUSIC, removedPresetMusicIds: [],
  musicVolume: 0.12, voiceVolume: 1, scope: 'all', voice: PROACTIVE_WELCOME_VOICE, cacheVersion: 1,
  autoGenerateQuotes: true, generationThreshold: 3, generateWhenAllHeard: true, autoEnableGeneratedQuotes: true,
  welcomePromptTemplateId: '', closingPromptTemplateId: '',
  generationRuleTemplate: '围绕“美好的未来从现在开始”创作一条全新的名言。输出短句和口语展开两段；语气温柔、可爱、自然，带台湾口语感；只能使用“喔”，不要使用“嗯”；不引用名人姓名；避免与已有内容近似重复；欢迎词、名言和介绍合计应适合约 50 秒内播完。',
};

export function normalizeProactiveWelcomeConfig(value: unknown): ProactiveWelcomeConfig {
  let parsed: any = value;
  if (typeof value === 'string') { try { parsed = JSON.parse(value); } catch { parsed = {}; } }
  if (!parsed || typeof parsed !== 'object') parsed = {};
  const corrected = (text: unknown) => String(text || '').replace(/警负/g, '辜负').replace(/嗯/g, '喔').trim();
  const quotes = Array.isArray(parsed.quotes) ? parsed.quotes.map((q: any, i: number) => ({
    id: String(q.id || `quote-${i + 1}`), short: corrected(q.short), expansion: corrected(q.expansion),
    enabled: q.enabled !== false, order: Number.isFinite(Number(q.order)) ? Number(q.order) : i + 1,
  })).filter((q: ProactiveWelcomeQuote) => q.short && q.expansion) : DEFAULT_PROACTIVE_QUOTES;
  const removedPresetMusicIds = Array.isArray(parsed.removedPresetMusicIds)
    ? Array.from(new Set<string>(parsed.removedPresetMusicIds.map((id: unknown) => String(id))))
    : [];
  const storedTracks: ProactiveWelcomeMusicTrack[] = Array.isArray(parsed.musicTracks)
    ? parsed.musicTracks.map((track: any, index: number) => ({
        id: String(track.id || `music-${index + 1}`), name: String(track.name || `垫场音乐 ${index + 1}`).trim(),
        url: String(track.url || '').trim(), enabled: track.enabled !== false,
        order: Number.isFinite(Number(track.order)) ? Number(track.order) : index + 1,
      })).filter((track: { url: string }) => track.url)
    : (parsed.musicUrl ? [{ id: 'legacy-music-1', name: '原垫场音乐', url: String(parsed.musicUrl), enabled: true, order: 1 }] : []);
  // Add presets that were never stored and were not explicitly removed by the admin.
  const musicTracks = [...storedTracks];
  for (const preset of PRESET_PROACTIVE_MUSIC) {
    if (removedPresetMusicIds.includes(preset.id)) continue;
    if (musicTracks.some(track => track.id === preset.id || track.url === preset.url)) continue;
    musicTracks.push({ ...preset, order: Math.max(0, ...musicTracks.map(track => track.order)) + 1 });
  }
  return {
    ...DEFAULT_PROACTIVE_WELCOME, ...parsed, quotes, musicTracks, removedPresetMusicIds,
    welcomeText: corrected(parsed.welcomeText || DEFAULT_PROACTIVE_WELCOME.welcomeText),
    closingText: corrected(parsed.closingText || DEFAULT_PROACTIVE_WELCOME.closingText),
    cooldownHours: Math.max(1, Math.min(168, Number(parsed.cooldownHours) || 6)),
    musicVolume: Math.max(0, Math.min(1, Number.isFinite(Number(parsed.musicVolume)) && parsed.musicVolume !== null && parsed.musicVolume !== '' ? Number(parsed.musicVolume) : DEFAULT_PROACTIVE_WELCOME.musicVolume)),
    voiceVolume: Math.max(0, Math.min(1, Number(parsed.voiceVolume) || 1)),
    scope: parsed.scope === 'home' ? 'home' : 'all', voice: PROACTIVE_WELCOME_VOICE,
    autoGenerateQuotes: parsed.autoGenerateQuotes !== false,
    generationThreshold: Math.max(1, Math.min(100, Number(parsed.generationThreshold) || 3)),
    generateWhenAllHeard: parsed.generateWhenAllHeard !== false,
    // The template is an instruction, not spoken copy. Keep its explicit
    // “不要使用嗯” constraint instead of running spoken-copy correction on it.
    generationRuleTemplate: String(parsed.generationRuleTemplate || DEFAULT_PROACTIVE_WELCOME.generationRuleTemplate).trim(),
    autoEnableGeneratedQuotes: parsed.autoEnableGeneratedQuotes !== false,
    welcomePromptTemplateId: String(parsed.welcomePromptTemplateId || ''),
    closingPromptTemplateId: String(parsed.closingPromptTemplateId || ''),
  };
}
