import { after, NextRequest, NextResponse } from 'next/server';
import { chooseQuoteForIp, generateOneReusableQuote, getProactiveWelcomeConfig, isIpCoolingDown, recordCompletedWelcome, recordSkippedWelcome, requestIp, segmentIsCached, segmentPublicUrl } from '@/app/lib/proactive-welcome-server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const config = await getProactiveWelcomeConfig();
  const ip = requestIp(request.headers);
  const ipCooldown = await isIpCoolingDown(ip, config.cooldownHours);
  const enabled = config.quotes.filter(quote => quote.enabled).sort((a, b) => a.order - b.order);
  const cachedQuotes = (await Promise.all(enabled.map(async quote => ({ quote, cached: await segmentIsCached(`${quote.short}${quote.expansion}`, config.voice) })))).filter(item => item.cached).map(item => item.quote);
  const welcomeReady = await segmentIsCached(config.welcomeText, config.voice);
  const closingReady = await segmentIsCached(config.closingText, config.voice);
  const quote = cachedQuotes.length ? await chooseQuoteForIp(ip, cachedQuotes, config.generationThreshold) : undefined;
  const enabledMusic = config.musicTracks.filter(track => track.enabled && track.url).sort((a, b) => a.order - b.order);
  const shuffledMusic = [...enabledMusic];
  for (let i = shuffledMusic.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledMusic[i], shuffledMusic[j]] = [shuffledMusic[j], shuffledMusic[i]];
  }
  const music = shuffledMusic[0];
  const ready = Boolean(quote && welcomeReady && closingReady);
  if (config.enabled && !ipCooldown && welcomeReady && closingReady && !quote && config.autoGenerateQuotes) {
    after(async () => { try { await generateOneReusableQuote(ip); } catch (error) { console.error('[Proactive welcome] quote generation failed:', error); } });
  }
  return NextResponse.json({
    enabled: config.enabled, autoPlay: config.autoPlay, cooldownHours: config.cooldownHours, scope: config.scope,
    musicUrl: music?.url || '', musicTrackId: music?.id || null, musicFallbackUrls: shuffledMusic.slice(1).map(track => track.url), musicVolume: config.musicVolume, voiceVolume: config.voiceVolume, ipCooldown, ready,
    quoteId: quote?.id || null,
    segments: quote && ready ? [
      { text: config.welcomeText, url: segmentPublicUrl(config.welcomeText, config.voice) },
      { text: `${quote.short}${quote.expansion}`, url: segmentPublicUrl(`${quote.short}${quote.expansion}`, config.voice) },
      { text: config.closingText, url: segmentPublicUrl(config.closingText, config.voice) },
    ] : [],
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const body = await request.json().catch(() => ({})) as { quoteId?: string; event?: string };
  if (body.event !== 'completed' && body.event !== 'skipped') return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
  const config = await getProactiveWelcomeConfig();
  const ip = requestIp(request.headers);
  if (body.event === 'skipped') {
    const result = await recordSkippedWelcome(ip, config);
    return NextResponse.json({ success: true, counted: result.counted });
  }
  if (!body.quoteId) return NextResponse.json({ error: 'Invalid completion' }, { status: 400 });
  const enabled = config.quotes.filter(quote => quote.enabled);
  const playableQuoteIds = (await Promise.all(enabled.map(async quote => ({ id: quote.id, cached: await segmentIsCached(`${quote.short}${quote.expansion}`, config.voice) })))).filter(item => item.cached).map(item => item.id);
  const result = await recordCompletedWelcome(ip, body.quoteId, config, playableQuoteIds);
  if (result.shouldGenerate) after(async () => { try { await generateOneReusableQuote(ip); } catch (error) { console.error('[Proactive welcome] quote generation failed:', error); } });
  return NextResponse.json({ success: true, counted: result.counted, completedCount: result.completedCount });
}
