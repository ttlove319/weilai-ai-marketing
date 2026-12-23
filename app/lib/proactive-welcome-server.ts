import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getSettings, updateSettings } from './settings';
import { normalizeProactiveWelcomeConfig } from './proactive-welcome-config';
import { generateTTS } from './doubao-tts';
import { callArkChat } from './ark-chat';
import type { ProactiveWelcomeConfig, ProactiveWelcomeQuote } from '@/app/types';

// Next.js standalone runs with .next/standalone as cwd, and each deploy rebuilds
// .next/standalone/public from the project public/. Persist under the project
// root and mirror into the served standalone public so files survive deploys.
const STANDALONE_SUFFIX = path.join('.next', 'standalone');
const RUNTIME_ROOT = process.cwd().endsWith(STANDALONE_SUFFIX) ? path.resolve(process.cwd(), '..', '..') : process.cwd();
const SERVED_PUBLIC = process.cwd().endsWith(STANDALONE_SUFFIX) ? path.join(process.cwd(), 'public') : path.join(process.cwd(), '.next', 'standalone', 'public');
const CACHE_REL = path.join('audio', 'proactive-welcome');
const CACHE_ROOT = path.join(RUNTIME_ROOT, 'public', CACHE_REL);
const SERVED_CACHE_ROOT = path.join(SERVED_PUBLIC, CACHE_REL);
const STATS_FILE = path.join(RUNTIME_ROOT, 'logs', 'proactive-welcome-stats.json');

async function exists(file: string) { return fs.access(file).then(() => true).catch(() => false); }

async function mirrorToServed(persistentFile: string, servedFile: string) {
  if (path.resolve(persistentFile) === path.resolve(servedFile)) return;
  if (!await exists(SERVED_PUBLIC)) return; // no standalone build (e.g. dev)
  await fs.mkdir(path.dirname(servedFile), { recursive: true });
  await fs.copyFile(persistentFile, servedFile);
}
type IpStats = {
  lastPlayedAt: number; completedCount: number; heardQuoteIds: string[];
  quotePlayCounts: Record<string, number>; quoteLastPlayedAt: Record<string, number>;
  lastGeneratedCount: number; lastGeneratedAllHeardSize: number;
};
type StatsStore = Record<string, IpStats>;

export async function getProactiveWelcomeConfig() {
  const settings = await getSettings();
  return normalizeProactiveWelcomeConfig(settings.csProactiveWelcome);
}

export function segmentCacheKey(text: string, voice: string) {
  return crypto.createHash('sha256').update(`${voice}\n${text.trim()}`).digest('hex').slice(0, 24);
}
export function segmentCachePath(text: string, voice: string) { return path.join(CACHE_ROOT, `${segmentCacheKey(text, voice)}.mp3`); }
// Served through an API route instead of Next's static public/ handler: in
// production Next only serves public files that existed when the process
// started, so cache files generated later would 404 until a restart.
export function segmentPublicUrl(text: string, voice: string) { return `/api/proactive-welcome/audio/${segmentCacheKey(text, voice)}.mp3`; }

export async function readCachedSegmentFile(name: string): Promise<Buffer | null> {
  if (!/^[a-f0-9]{24}\.mp3$/.test(name)) return null;
  for (const root of [SERVED_CACHE_ROOT, CACHE_ROOT]) {
    try { return await fs.readFile(path.join(root, name)); } catch { /* try next */ }
  }
  return null;
}

export async function segmentIsCached(text: string, voice: string) {
  const name = `${segmentCacheKey(text, voice)}.mp3`;
  const persistent = path.join(CACHE_ROOT, name);
  const served = path.join(SERVED_CACHE_ROOT, name);
  if (await exists(persistent)) {
    if (!await exists(served)) await mirrorToServed(persistent, served).catch(() => undefined);
    // The API route reads either copy, so a persistent file is enough.
    return true;
  }
  if (await exists(served)) {
    // Recover a segment that only exists in the served copy.
    await fs.mkdir(CACHE_ROOT, { recursive: true });
    await fs.copyFile(served, persistent).catch(() => undefined);
    return true;
  }
  return false;
}

export async function writeProactiveCacheManifest(manifest: unknown) {
  await fs.mkdir(CACHE_ROOT, { recursive: true });
  const file = path.join(CACHE_ROOT, 'manifest.json');
  await fs.writeFile(file, JSON.stringify(manifest, null, 2), 'utf8');
  await mirrorToServed(file, path.join(SERVED_CACHE_ROOT, 'manifest.json')).catch(() => undefined);
}

// Persistent content-addressed cache. This is called only by the admin rebuild
// action or after one new quote has first been committed to the shared library.
export async function cacheWelcomeSegment(text: string, voice: string, force = false) {
  const file = segmentCachePath(text, voice);
  if (!force && await segmentIsCached(text, voice)) return { file, generated: false };
  await fs.mkdir(CACHE_ROOT, { recursive: true });
  const audio = await generateTTS(text.trim(), voice);
  await fs.writeFile(file, audio);
  await mirrorToServed(file, path.join(SERVED_CACHE_ROOT, path.basename(file))).catch(() => undefined);
  return { file, generated: true };
}

function hashIp(ip: string) { return crypto.createHash('sha256').update(`${process.env.JWT_SECRET || 'local'}:${ip}`).digest('hex'); }
function emptyStats(): IpStats { return { lastPlayedAt: 0, completedCount: 0, heardQuoteIds: [], quotePlayCounts: {}, quoteLastPlayedAt: {}, lastGeneratedCount: 0, lastGeneratedAllHeardSize: 0 }; }
async function readStats(): Promise<StatsStore> {
  try {
    const raw = JSON.parse(await fs.readFile(STATS_FILE, 'utf8')) as Record<string, IpStats | number>;
    return Object.fromEntries(Object.entries(raw).map(([key, value]) => {
      if (typeof value === 'number') return [key, { ...emptyStats(), lastPlayedAt: value }];
      const migrated = { ...emptyStats(), ...value };
      if (!Object.keys(migrated.quotePlayCounts).length && migrated.heardQuoteIds.length) migrated.quotePlayCounts = Object.fromEntries(migrated.heardQuoteIds.map(id => [id, 1]));
      return [key, migrated];
    }));
  } catch { return {}; }
}
async function writeStats(data: StatsStore) {
  await fs.mkdir(path.dirname(STATS_FILE), { recursive: true });
  await fs.writeFile(STATS_FILE, JSON.stringify(data), 'utf8');
}
export async function isIpCoolingDown(ip: string, hours: number) {
  const data = await readStats();
  return (data[hashIp(ip)]?.lastPlayedAt || 0) > Date.now() - hours * 3_600_000;
}
export async function chooseQuoteForIp(ip: string, quotes: ProactiveWelcomeQuote[], perQuoteLimit: number) {
  const stats = (await readStats())[hashIp(ip)] || emptyStats();
  const pool = quotes.filter(quote => (stats.quotePlayCounts[quote.id] || 0) < perQuoteLimit);
  if (!pool.length) return undefined;
  return pool[Math.floor(Math.random() * pool.length)];
}
export async function recordCompletedWelcome(ip: string, quoteId: string, config: ProactiveWelcomeConfig, playableQuoteIds: string[]) {
  const key = hashIp(ip); const data = await readStats(); const current = { ...emptyStats(), ...data[key] };
  if (current.lastPlayedAt > Date.now() - config.cooldownHours * 3_600_000) return { counted: false, shouldGenerate: false, completedCount: current.completedCount };
  const enabled = config.quotes.filter(quote => quote.enabled);
  if (!enabled.some(quote => quote.id === quoteId)) return { counted: false, shouldGenerate: false, completedCount: current.completedCount };
  current.lastPlayedAt = Date.now(); current.completedCount += 1;
  current.heardQuoteIds = Array.from(new Set([...current.heardQuoteIds, quoteId]));
  current.quotePlayCounts = { ...current.quotePlayCounts, [quoteId]: (current.quotePlayCounts[quoteId] || 0) + 1 };
  current.quoteLastPlayedAt = { ...current.quoteLastPlayedAt, [quoteId]: current.lastPlayedAt };
  const hasRemaining = playableQuoteIds.some(id => (current.quotePlayCounts[id] || 0) < config.generationThreshold);
  const shouldGenerate = config.autoGenerateQuotes && !hasRemaining;
  data[key] = current; await writeStats(data);
  return { counted: true, shouldGenerate, completedCount: current.completedCount, quotePlayCount: current.quotePlayCounts[quoteId] };
}

export async function recordSkippedWelcome(ip: string, config: ProactiveWelcomeConfig) {
  const key = hashIp(ip); const data = await readStats(); const current = { ...emptyStats(), ...data[key] };
  if (current.lastPlayedAt > Date.now() - config.cooldownHours * 3_600_000) return { counted: false };
  current.lastPlayedAt = Date.now();
  data[key] = current; await writeStats(data);
  return { counted: true };
}

function normalized(value: string) { return value.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, ''); }
function bigrams(value: string) { const text = normalized(value); return new Set(Array.from({ length: Math.max(0, text.length - 1) }, (_, i) => text.slice(i, i + 2))); }
function similarity(a: string, b: string) {
  const left = bigrams(a); const right = bigrams(b); if (!left.size || !right.size) return normalized(a) === normalized(b) ? 1 : 0;
  let overlap = 0; left.forEach(value => { if (right.has(value)) overlap += 1; }); return overlap / Math.min(left.size, right.size);
}
function isDuplicate(short: string, expansion: string, quotes: ProactiveWelcomeQuote[]) {
  const candidate = `${short}${expansion}`;
  return quotes.some(quote => normalized(quote.short) === normalized(short) || similarity(candidate, `${quote.short}${quote.expansion}`) >= 0.62);
}

let generationRunning = false;
const QUOTE_GENERATION_LOCK_FILE = path.join(RUNTIME_ROOT, 'logs', 'proactive-welcome-quote-generation.lock');

async function acquireQuoteGenerationLock() {
  await fs.mkdir(path.dirname(QUOTE_GENERATION_LOCK_FILE), { recursive: true });
  try {
    return await fs.open(QUOTE_GENERATION_LOCK_FILE, 'wx');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    const modified = await fs.stat(QUOTE_GENERATION_LOCK_FILE).then(stat => stat.mtimeMs).catch(() => 0);
    if (!modified || Date.now() - modified <= 5 * 60_000) return null;
    await fs.unlink(QUOTE_GENERATION_LOCK_FILE).catch(() => undefined);
    return fs.open(QUOTE_GENERATION_LOCK_FILE, 'wx').catch(() => null);
  }
}

export async function generateOneReusableQuote(requestingIp?: string) {
  if (generationRunning) return { generated: false, reason: 'generation_in_progress' };
  const generationLock = await acquireQuoteGenerationLock();
  if (!generationLock) return { generated: false, reason: 'generation_in_progress' };
  generationRunning = true;
  try {
    const config = await getProactiveWelcomeConfig();
    const requesterKey = requestingIp ? hashIp(requestingIp) : '';
    const stats = await readStats();
    let retainedQuotes = [...config.quotes];
    if (retainedQuotes.length >= 30) {
      const safeToEvict = retainedQuotes.filter(quote => Object.entries(stats).every(([ipKey, record]) => ipKey === requesterKey || (record.quotePlayCounts[quote.id] || 0) >= config.generationThreshold));
      const eviction = safeToEvict.sort((a, b) => {
        const lastUsed = (id: string) => Math.max(0, ...Object.values(stats).map(record => record.quoteLastPlayedAt[id] || 0));
        return lastUsed(a.id) - lastUsed(b.id);
      })[0];
      if (!eviction) return { generated: false, reason: 'library_full_other_ips_can_still_use' };
      retainedQuotes = retainedQuotes.filter(quote => quote.id !== eviction.id);
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const existing = retainedQuotes.map(quote => quote.short).join('\n');
      const content = await callArkChat([
        { role: 'system', content: '你只负责为网站主动欢迎语音新增一条可复用名言。不要生成欢迎词或介绍，不要写入客服会话。严格返回 JSON：{"short":"短句","expansion":"展开"}。' },
        { role: 'user', content: `${config.generationRuleTemplate}\n已有短句如下，必须避免相同或近似：\n${existing}` },
      ], 'proactive-welcome-quote', { temperature: 0.8, json: true, maxTokens: 260 });
      const parsed = JSON.parse(content.replace(/^```json\s*|\s*```$/g, '')) as { short?: string; expansion?: string };
      const short = String(parsed.short || '').trim().replace(/嗯/g, '喔');
      const expansion = String(parsed.expansion || '').trim().replace(/嗯/g, '喔');
      if (!short || !expansion || isDuplicate(short, expansion, retainedQuotes)) continue;
      const quote: ProactiveWelcomeQuote = { id: `generated-${Date.now()}`, short, expansion, enabled: config.autoEnableGeneratedQuotes, order: Math.max(0, ...retainedQuotes.map(item => item.order)) + 1 };
      await cacheWelcomeSegment(`${short}${expansion}`, config.voice, false);
      await updateSettings({ csProactiveWelcome: { ...config, quotes: [...retainedQuotes, quote].slice(-30) } });
      return { generated: true, quoteId: quote.id };
    }
    return { generated: false, reason: 'duplicate_or_invalid' };
  } finally {
    generationRunning = false;
    await generationLock.close().catch(() => undefined);
    await fs.unlink(QUOTE_GENERATION_LOCK_FILE).catch(() => undefined);
  }
}

export function requestIp(headers: Headers) { return (headers.get('x-forwarded-for')?.split(',')[0] || headers.get('x-real-ip') || 'unknown').trim(); }


// Background regeneration job. The admin POST returns immediately so nginx's
// upstream timeout (default 60s) cannot turn a long TTS batch into an HTML 504.
export type ProactiveRegenStatus = {
  status: 'idle' | 'running' | 'done' | 'error';
  total: number; done: number; failed: number;
  startedAt: string | null; finishedAt: string | null; error: string | null;
};
const REGEN_STATUS_FILE = path.join(RUNTIME_ROOT, 'logs', 'proactive-welcome-regen-status.json');
const REGEN_LOCK_FILE = path.join(RUNTIME_ROOT, 'logs', 'proactive-welcome-regen.lock');
let regenRunning = false;

export async function readProactiveRegenStatus(): Promise<ProactiveRegenStatus> {
  try {
    const parsed = JSON.parse(await fs.readFile(REGEN_STATUS_FILE, 'utf8')) as ProactiveRegenStatus;
    if (parsed.status === 'running' && !regenRunning) {
      const modified = await fs.stat(REGEN_STATUS_FILE).then(stat => stat.mtimeMs).catch(() => 0);
      // Polling may hit another Node worker. Only declare interruption when
      // the shared status file has stopped receiving heartbeats for 2 minutes.
      if (modified && Date.now() - modified > 120_000) return { ...parsed, status: 'error', error: parsed.error || '生成进程已中断，请重新点击生成' };
    }
    return parsed;
  } catch {
    return { status: 'idle', total: 0, done: 0, failed: 0, startedAt: null, finishedAt: null, error: null };
  }
}

async function writeProactiveRegenStatus(status: ProactiveRegenStatus) {
  await fs.mkdir(path.dirname(REGEN_STATUS_FILE), { recursive: true });
  await fs.writeFile(REGEN_STATUS_FILE, JSON.stringify(status, null, 2), 'utf8');
}

export async function startProactiveRegeneration(): Promise<{ started: boolean; status: ProactiveRegenStatus }> {
  if (regenRunning) return { started: false, status: await readProactiveRegenStatus() };
  await fs.mkdir(path.dirname(REGEN_LOCK_FILE), { recursive: true });
  const staleLock = await Promise.all([
    fs.stat(REGEN_LOCK_FILE).then(() => true).catch(() => false),
    fs.stat(REGEN_STATUS_FILE).then(stat => Date.now() - stat.mtimeMs > 120_000).catch(() => true),
  ]).then(([locked, heartbeatStale]) => locked && heartbeatStale);
  if (staleLock) await fs.unlink(REGEN_LOCK_FILE).catch(() => undefined);
  let lock: Awaited<ReturnType<typeof fs.open>>;
  try { lock = await fs.open(REGEN_LOCK_FILE, 'wx'); }
  catch (error: any) {
    if (error?.code === 'EEXIST') return { started: false, status: await readProactiveRegenStatus() };
    throw error;
  }
  regenRunning = true;
  let config: ProactiveWelcomeConfig;
  try {
    config = await getProactiveWelcomeConfig();
  } catch (error) {
    regenRunning = false;
    await lock.close().catch(() => undefined);
    await fs.unlink(REGEN_LOCK_FILE).catch(() => undefined);
    throw error;
  }
  const entries = [config.welcomeText, ...config.quotes.filter(quote => quote.enabled).map(quote => `${quote.short}${quote.expansion}`), config.closingText];
  // Only synthesize segments that have no cache yet. Existing audio is reused,
  // and missing segments are synthesized one at a time (sequential loop below),
  // never as one big batch of TTS calls.
  const missing: string[] = [];
  for (const text of entries) {
    if (!await segmentIsCached(text, config.voice)) missing.push(text);
  }
  let status: ProactiveRegenStatus = { status: 'running', total: missing.length, done: 0, failed: 0, startedAt: new Date().toISOString(), finishedAt: null, error: null };
  await writeProactiveRegenStatus(status);
  void (async () => {
    try {
      for (const text of missing) {
        try {
          await cacheWelcomeSegment(text, config.voice, false);
        } catch (error) {
          status = { ...status, failed: status.failed + 1, error: error instanceof Error ? error.message : String(error) };
        }
        status = { ...status, done: status.done + 1 };
        await writeProactiveRegenStatus(status);
      }
      const manifest = { voice: config.voice, generatedAt: new Date().toISOString(), segments: entries.map(text => ({ key: segmentCacheKey(text, config.voice), text })) };
      await writeProactiveCacheManifest(manifest);
      status = { ...status, status: status.failed ? 'error' : 'done', finishedAt: new Date().toISOString() };
    } catch (error) {
      status = { ...status, status: 'error', finishedAt: new Date().toISOString(), error: error instanceof Error ? error.message : String(error) };
    } finally {
      regenRunning = false;
      await lock.close().catch(() => undefined);
      await fs.unlink(REGEN_LOCK_FILE).catch(() => undefined);
      await writeProactiveRegenStatus(status).catch(() => undefined);
    }
  })();
  return { started: true, status };
}
