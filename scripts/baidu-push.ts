/**
 * 百度主动推送（普通收录 API）
 *
 * 用法：
 *   npm run baidu:push                            # 自动从站点设置读取 token，推送 sitemap 全部 URL
 *   npm run baidu:push -- --limit=50              # 只推前 50 条（避免一次性打满每日配额）
 *   npm run baidu:push -- --only=/hot,/about      # 只推指定路径
 *   npm run baidu:push -- --incremental-state=data/baidu-push-state.json --limit=50
 *   npm run baidu:push -- --incremental-state=data/baidu-push-state.json --limit=50 --dry-run
 *   npm run baidu:push -- <站点URL> <token>        # 手动指定站点与 token
 *
 * Token 来源优先级：命令行参数 > 环境变量 BAIDU_TOKEN > 站点设置(settings.baiduToken，加密存储，自动解密)
 * 站点 URL 来源：命令行参数 > 站点设置 siteUrl > 环境变量 NEXT_PUBLIC_SITE_URL(忽略 localhost) > 默认正式域名
 *
 * 百度配额：每日配额在 00:00 重置；超出会返回 {"error":400,"message":"over quota"}。
 *          建议日常只推送「新增/有改动」的 URL，而非全站 sitemap。
 *
 * 注意：本脚本用 tsx 直接运行，不会像 Next.js 那样自动加载 .env，因此下方手动加载。
 */
import fs from 'fs';
import path from 'path';
import xml2js from 'xml2js';

const DEFAULT_SITE_URL = 'https://www.weilai.wang';

function loadDotEnv() {
  for (const file of ['.env.local', '.env']) {
    const full = path.resolve(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    for (const raw of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
  }
}

// --- 参数解析：位置参数（站点/token）与 --flag 互不干扰 ---
const rawArgs = process.argv.slice(2);
const positionals = rawArgs.filter((a) => !a.startsWith('--'));

function flagValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = rawArgs.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = rawArgs.indexOf(`--${name}`);
  if (idx >= 0 && rawArgs[idx + 1] && !rawArgs[idx + 1].startsWith('--')) return rawArgs[idx + 1];
  return undefined;
}

async function readFromSettings(): Promise<{ token?: string; siteUrl?: string }> {
  const { PrismaClient } = await import('@prisma/client');
  const { decrypt } = await import('../app/lib/crypto');
  const prisma = new PrismaClient();
  try {
    const row: any = await prisma.settings.findFirst();
    if (!row) return {};
    return {
      token: row.baiduToken ? decrypt(row.baiduToken) : undefined,
      siteUrl: typeof row.siteUrl === 'string' && row.siteUrl ? row.siteUrl : undefined,
    };
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

// .env 里的 NEXT_PUBLIC_SITE_URL 是构建期占位值（localhost），不能用于线上推送
function isUsableSiteUrl(u?: string): u is string {
  if (!u) return false;
  if (!/^https?:\/\//i.test(u)) return false;
  return !/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(u);
}

async function resolveConfig() {
  loadDotEnv();

  const fromSettings = await readFromSettings();

  const candidates: Array<string | undefined> = [
    positionals[0],
    fromSettings.siteUrl,
    process.env.NEXT_PUBLIC_SITE_URL,
    DEFAULT_SITE_URL,
  ];
  const picked = candidates.find((u) => isUsableSiteUrl(u)) as string;
  const siteUrl = picked.replace(/\/+$/, '');

  const argToken = positionals[1];
  const token: string | undefined = argToken || process.env.BAIDU_TOKEN || fromSettings.token;
  const source = argToken
    ? '命令行参数'
    : process.env.BAIDU_TOKEN
      ? '环境变量 BAIDU_TOKEN'
      : '站点设置 settings.baiduToken';

  if (!token) {
    console.error('未找到百度推送 Token，请任选一种方式提供：');
    console.error('  1) 后台 → 设置 → SEO → 百度推送 Token 填写并保存（推荐）');
    console.error(`  2) npm run baidu:push -- ${siteUrl} <token>`);
    console.error('  3) 设置环境变量 BAIDU_TOKEN');
    process.exit(1);
  }

  return { siteUrl, token, source };
}

async function main() {
  const { siteUrl, token, source } = await resolveConfig();

  const onlyRaw = flagValue('only');
  const only = onlyRaw
    ? onlyRaw
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => (p.startsWith('/') ? p : `/${p}`))
    : undefined;

  const limitRaw = flagValue('limit');
  const limit = limitRaw ? Number(limitRaw) : undefined;
  if (limitRaw && (!Number.isFinite(limit) || (limit as number) <= 0)) {
    console.error(`--limit 参数无效: ${limitRaw}`);
    process.exit(1);
  }

  console.log(`站点: ${siteUrl}`);
  console.log(`Token 来源: ${source}（长度 ${token.length}）`);

  const sitemapUrl = `${siteUrl}/sitemap.xml`;
  console.log(`拉取 sitemap: ${sitemapUrl}`);
  const res = await fetch(sitemapUrl);
  if (!res.ok) throw new Error(`sitemap 拉取失败: HTTP ${res.status}`);
  const xml = await res.text();

  const parser = new xml2js.Parser();
  const parsed: any = await parser.parseStringPromise(xml);
  let entries: Array<{ url: string; marker: string }> = ((parsed && parsed.urlset && parsed.urlset.url) || [])
    .map((entry: any) => ({
      url: Array.isArray(entry.loc) ? entry.loc[0] : entry.loc,
      marker: (Array.isArray(entry.lastmod) ? entry.lastmod[0] : entry.lastmod) || 'discovered',
    }))
    .filter((entry: any) => typeof entry.url === 'string' && entry.url.startsWith('http'));

  const stateArg = flagValue('incremental-state');
  const statePath = stateArg ? path.resolve(process.cwd(), stateArg) : undefined;
  let submittedState: Record<string, string> = {};
  if (statePath && fs.existsSync(statePath)) {
    try {
      submittedState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    } catch {
      console.warn(`增量状态文件无法解析，将重新建立: ${statePath}`);
    }
  }
  if (statePath) {
    const before = entries.length;
    entries = entries.filter((entry) => submittedState[entry.url] !== entry.marker);
    console.log(`增量过滤: ${before} → ${entries.length} 条待推送`);
  }

  if (only) {
    const wanted = new Set(only.map((p) => `${siteUrl}${p === '/' ? '' : p}`));
    const before = entries.length;
    entries = entries.filter((entry) => wanted.has(entry.url));
    console.log(`--only 过滤: ${before} → ${entries.length} 条`);
  }

  if (limit && entries.length > limit) {
    console.log(`--limit 生效: ${entries.length} → ${limit} 条`);
    entries = entries.slice(0, limit);
  }

  const urls = entries.map((entry) => entry.url);
  const markers = new Map(entries.map((entry) => [entry.url, entry.marker]));

  if (urls.length === 0) {
    console.log('没有需要推送的 URL，退出。');
    return;
  }

  if (rawArgs.includes('--dry-run')) {
    console.log(`演练模式：将推送 ${urls.length} 条，未调用百度接口。`);
    console.log(urls.slice(0, 10).join('\n'));
    return;
  }

  const api = `http://data.zz.baidu.com/urls?site=${siteUrl}&token=${token}`;
  // Small incremental batches preserve progress when a new/low-authority site
  // has only a handful of URLs left in its daily quota.
  const batchSize = statePath ? 5 : 2000;
  let totalSuccess = 0;

  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    console.log(`\n推送第 ${i / batchSize + 1} 批，共 ${batch.length} 条…`);

    const pushResponse = await fetch(api, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: batch.join('\n'),
    });
    const text = await pushResponse.text();

    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    console.log(`HTTP ${pushResponse.status} ${JSON.stringify(json)}`);

    if (json.error) {
      const detail = `${json.error} ${json.message || ''}`.toLowerCase();
      console.error(`百度返回错误: ${json.error}${json.message ? ' - ' + json.message : ''}`);
      if (detail.includes('over quota')) {
        console.error('→ 今日推送配额已用完（配额在每日 00:00 重置）。');
        console.error('→ 建议次日重试，或用 --limit=N / --only=/a,/b 只推改动页面，避免打满配额。');
      } else if (detail.includes('site error')) {
        console.error('→ 站点未在百度站长平台验证，或 token 与站点不匹配。');
      } else if (detail.includes('token')) {
        console.error('→ Token 无效，请到百度站长平台重新获取并更新后台设置。');
      }
      process.exit(1);
    }

    totalSuccess += Number(json.success || 0);
    if (statePath) {
      for (const url of batch) submittedState[url] = markers.get(url) || 'discovered';
      fs.mkdirSync(path.dirname(statePath), { recursive: true });
      const tempPath = `${statePath}.tmp`;
      fs.writeFileSync(tempPath, `${JSON.stringify(submittedState, null, 2)}\n`, 'utf8');
      fs.renameSync(tempPath, statePath);
      console.log(`  增量状态已保存: ${statePath}`);
    }
    if (Array.isArray(json.not_valid) && json.not_valid.length) {
      console.log(`  无效 URL ${json.not_valid.length} 条，示例: ${JSON.stringify(json.not_valid.slice(0, 3))}`);
    }
    if (Array.isArray(json.not_same_site) && json.not_same_site.length) {
      console.log(`  非本站 URL ${json.not_same_site.length} 条`);
    }
    if (json.remain !== undefined) {
      console.log(`  今日剩余配额: ${json.remain}`);
    }
  }

  console.log(`\n完成。成功推送 ${totalSuccess} / ${urls.length} 条。`);
}

main().catch((err) => {
  console.error('推送失败:', (err && err.message) || err);
  process.exit(1);
});
