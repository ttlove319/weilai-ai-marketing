'use server';

import { headers } from 'next/headers';
import { prisma } from '@/app/lib/prisma';
import { buildFetchOptions, CacheTag, shouldBypassCache } from '@/app/lib/cache';
import { unstable_cache as cache } from 'next/cache';
import type { Prisma } from '@prisma/client';

/* ------------------------------------------------------------------ *
 * 访客数据质量过滤  (2026-09-20)
 *
 * 背景：原实现把所有请求都当成访客写库，统计页被这些噪声污染：
 *   - 爬虫 UA（Googlebot / Bingbot / Baiduspider 等）
 *   - 内网 / 回环地址（::1、127.0.0.1、10.x、192.168.x…，多来自 SSH 隧道本地调试）
 *   - 本机开发访问（referer 指向 localhost）
 *   - 站长自己访问后台（/admin/*）
 *
 * 采用「采集端拦截 + 查询期过滤」双保险，不改动任何历史数据，可随时回退。
 * ------------------------------------------------------------------ */

const BOT_UA_KEYWORDS = [
  'bot', 'spider', 'crawler', 'crawl', 'slurp', 'scrapy',
  'yandex', 'sogou', 'semrush', 'ahrefs', 'mj12', 'dotbot',
  'petalbot', 'bytespider', 'applebot', 'duckduckbot',
  'facebookexternalhit', 'twitterbot', 'telegrambot',
  'headlesschrome', 'phantomjs', 'puppeteer', 'playwright',
  'curl/', 'wget/', 'python-requests', 'python-urllib',
  'go-http-client', 'okhttp', 'httpclient', 'axios/', 'java/',
];

const INTERNAL_IP_PREFIXES = [
  '10.', '192.168.', '127.', '169.254.', '0.',
  '::1', '::ffff:127.', '::ffff:10.', '::ffff:192.168.',
  'fe80:', 'fd', 'fc',
  // 172.16.0.0/12
  ...Array.from({ length: 16 }, (_, i) => `172.${16 + i}.`),
];

/** 命中任意一条即视为「非真实访客」 */
const NOISE_CLAUSES: Prisma.visitorWhereInput[] = [
  { ip: { in: ['unknown', '::1', '127.0.0.1'] } },
  ...INTERNAL_IP_PREFIXES.map((p) => ({ ip: { startsWith: p } })),
  ...BOT_UA_KEYWORDS.map((k) => ({
    AND: [{ userAgent: { not: null } }, { userAgent: { contains: k } }],
  })),
  { AND: [{ referer: { not: null } }, { referer: { contains: 'localhost' } }] },
  { AND: [{ referer: { not: null } }, { referer: { contains: '127.0.0.1' } }] },
  { path: { startsWith: '/admin' } },
];

/** 真实访客查询条件（供统计使用，零数据变更） */
const REAL_VISITOR_WHERE: Prisma.visitorWhereInput = { NOT: { OR: NOISE_CLAUSES } };

/** 采集端同步判断：命中噪声则直接跳过写库 */
function isNoise(
  ip: string,
  userAgent: string | null,
  referer: string | null,
  path: string
): boolean {
  if (ip === 'unknown' || ip === '::1' || ip === '127.0.0.1') return true;
  if (INTERNAL_IP_PREFIXES.some((p) => ip.startsWith(p))) return true;
  if (path.startsWith('/admin')) return true;
  const ua = (userAgent || '').toLowerCase();
  if (ua && BOT_UA_KEYWORDS.some((k) => ua.includes(k))) return true;
  const ref = (referer || '').toLowerCase();
  if (ref.includes('localhost') || ref.includes('127.0.0.1')) return true;
  return false;
}

/** 实测 ip-api.com 响应 1.3~4.4s，原 1s 超时直接 abort，导致 51% 归属地丢失 */
const IP_GEO_TIMEOUT_MS = 5000;

/* ------------------------------------------------------------------ *
 * 访客来源（Referer）真实化  (2026-09-20 二次修复)
 *
 * 问题：trackVisitor 是 Server Action，浏览器发起该 POST 请求时携带的
 *   Referer 头等于「当前页面 URL」，也就是本站域名本身 —— 它从来不是访客来路。
 *   结果：库中 99.9% 的 referer 都是 www.weilai.wang，来源统计形同虚设。
 *
 * 修复：真实来路只能由客户端读取 document.referrer 后显式传入（见 VisitorTracker）。
 *   服务端据此归一化：
 *     - 本站域名 / 无来源 / 无法解析  → 存 null，统计时归入「直接访问」
 *     - 站外域名                      → 存完整 URL，按 搜索/社交/外链 归类
 *
 * 历史数据说明：已入库的 18,932 条本站 referer 属于「网站自身 URL」，
 *   原始来路信息在当时并未采集，无法反推还原，统一按「直接访问」处理。
 * ------------------------------------------------------------------ */

const SELF_HOSTNAMES = ['weilai.wang', '119.91.206.85', 'localhost', '127.0.0.1', '::1'];

function hostnameOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const h = new URL(url).hostname.toLowerCase();
    return h || null;
  } catch {
    return null;
  }
}

function isSelfHostname(host: string | null): boolean {
  if (!host) return false;
  const bare = host.replace(/^www\./, '');
  return SELF_HOSTNAMES.some((s) => {
    const sb = s.replace(/^www\./, '');
    return bare === sb || bare.endsWith('.' + sb);
  });
}

/** 归一化：本站来源一律视为「无来源」，只保留真实站外来路 */
function normalizeReferer(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const host = hostnameOf(raw);
  if (!host) return null;
  if (isSelfHostname(host)) return null;
  return raw.slice(0, 500);
}

/** 搜索引擎特征（宽松匹配，覆盖 google.com.hk / cn.bing.com 之类的子域） */
const SEARCH_KEYWORDS = [
  'google.', 'bing.com', 'baidu.com', 'so.com', 'sogou.com', 'sm.cn',
  'quark.cn', 'yandex', 'duckduckgo', 'yahoo.', 'ecosia', 'startpage',
  'ixquick', 'naver.', 'daum.net', 'seznam', 'mojeek', 'qwant',
  'presearch', 'onesearch', 'brave.com', 'toutiao.com', 'm.baidu',
];

/** 社交 / 内容社区特征 */
const SOCIAL_KEYWORDS = [
  'weixin.qq.com', 'mp.weixin.qq.com', 'wechat.com', 'qq.com', 'weibo.com',
  'weibo.cn', 'zhihu.com', 'zhihu.cn', 'xiaohongshu.com', 'xhslink.com',
  'douyin.com', 'tiktok.com', 'facebook.com', 'fb.com', 'x.com',
  'twitter.com', 't.co', 'linkedin.com', 'lnkd.in', 'reddit.com',
  'telegram.org', 't.me', 'discord.com', 'discord.gg', 'youtube.com',
  'youtu.be', 'instagram.com', 'pinterest.com', 'medium.com', 'juejin.cn',
  'csdn.net', 'github.com', 'gitee.com', 'news.ycombinator.com', 'v2ex.com',
  '36kr.com', 'sspai.com', 'douban.com', 'bilibili.com', 'kuaishou.com',
  'tieba.baidu.com', 'xueqiu.com', 'jianshu.com', 'cnblogs.com',
  'oschina.net', 'segmentfault.com', 'dingtalk.com', 'feishu.cn',
  'larkoffice.com', 'notion.so', 'producthunt.com',
];

function matchesKeyword(host: string, keywords: string[]): boolean {
  const bare = host.replace(/^www\./, '');
  return keywords.some((k) => bare === k.replace(/\.$/, '') || bare.includes(k));
}

type RefererCategory = 'direct' | 'search' | 'social' | 'external';

function classifyHostname(host: string | null): RefererCategory {
  if (!host || isSelfHostname(host)) return 'direct';
  if (matchesKeyword(host, SEARCH_KEYWORDS)) return 'search';
  if (matchesKeyword(host, SOCIAL_KEYWORDS)) return 'social';
  return 'external';
}

/* ------------------------------------------------------------------ *
 * 搜索关键词解析  (2026-09-20 三次增强)
 *
 * 需求：知道访客是「搜了什么词」进来的。
 *
 * 关键词只存在于来路 URL 的查询参数里，而各搜索引擎的开放程度完全不同。
 * 2026-09-20 实测结论（勿再重复踩坑）：
 *   ✗ 百度 PC 端（www.baidu.com）：自然结果 100% 走 /link?url=<加密串> 跳转，
 *     且跳转响应未设 Referrer-Policy，浏览器按默认 strict-origin-when-cross-origin
 *     只回传 origin（https://www.baidu.com/），参数被剥离。
 *     → 站点侧物理上拿不到 PC 端搜索词，这是百度的产品策略，不是本站缺陷。
 *   ✓ 百度移动端（m.baidu.com）：部分场景 referer 保留 ?wd= / ?word= 明文。
 *   ✓ 必应 / 谷歌 / 搜狗 / 360 / 神马 / 夸克 / 头条 / Yandex / Yahoo：
 *     多数保留 ?q= / ?query= / ?keyword= / ?text= 明文。
 *
 * 因此这里做「尽力解析」：能取到就取，取不到就留空，
 * 绝不用任何方式臆测或伪造关键词。
 *
 * 补充方案：若需要百度 PC 端完整搜索词，唯一官方途径是百度搜索资源平台
 *   （原站长平台）「搜索分析 → 搜索词」，其数据来自百度搜索侧，不依赖 referer。
 * ------------------------------------------------------------------ */

type EngineRule = { label: string; host: RegExp; params: string[] };

const SEARCH_ENGINE_RULES: EngineRule[] = [
  { label: '百度', host: /(^|\.)baidu\.com$/, params: ['wd', 'word'] },
  { label: '必应', host: /(^|\.)bing\.com$/, params: ['q'] },
  { label: 'Google', host: /(^|\.)google\./, params: ['q'] },
  { label: '搜狗', host: /(^|\.)sogou\.com$/, params: ['query', 'keyword'] },
  { label: '360', host: /(^|\.)so\.com$/, params: ['q'] },
  { label: '神马', host: /(^|\.)sm\.cn$/, params: ['q', 'word'] },
  { label: '夸克', host: /(^|\.)quark\.cn$/, params: ['q', 'keyword'] },
  { label: '头条', host: /(^|\.)toutiao\.com$/, params: ['keyword', 'query'] },
  { label: 'Yandex', host: /(^|\.)yandex\./, params: ['text'] },
  { label: 'Yahoo', host: /(^|\.)yahoo\./, params: ['p'] },
  { label: 'DuckDuckGo', host: /duckduckgo\.com$/, params: ['q'] },
  { label: 'Ecosia', host: /ecosia\.org$/, params: ['q'] },
  { label: 'Brave', host: /search\.brave\.com$/, params: ['q'] },
  { label: 'Naver', host: /(^|\.)naver\./, params: ['query'] },
];

/** 关键词清洗：去控制符、压缩空白、限长；剔除明显是加密串/占位符的值 */
function cleanKeyword(raw: string): string | null {
  const k = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (!k) return null;
  // 纯十六进制/base64 长串（多是百度 /link 的加密参数或反爬填充），无搜索价值
  if (!/[\u4e00-\u9fa5]/.test(k) && /^[A-Za-z0-9_\-+=/]{24,}$/.test(k)) return null;
  return k.slice(0, 80);
}

/** 从 referer 解析搜索引擎关键词；取不到返回 null */
function extractKeyword(
  referer: string | null | undefined
): { engine: string; keyword: string } | null {
  if (!referer) return null;
  let url: URL;
  try {
    url = new URL(referer);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const rule = SEARCH_ENGINE_RULES.find((r) => r.host.test(host));
  if (!rule) return null;
  for (const p of rule.params) {
    const v = url.searchParams.get(p); // 自动 percent-decode
    if (!v) continue;
    const kw = cleanKeyword(v);
    if (kw) return { engine: rule.label, keyword: kw };
  }
  return null;
}

export async function trackVisitor(pathname: string, clientReferer?: string | null) {
  try {
    const headersList = await headers();
    const ip =
      headersList.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const userAgent = headersList.get('user-agent') || null;
    // 注意：header 里的 Referer 对 Server Action 而言等于当前页面 URL（本站域名），
    // 不是访客来路，仅用于识别本机调试。真实来路只认客户端传入的 document.referrer。
    const headerReferer = headersList.get('referer') || null;
    const referer = normalizeReferer(clientReferer ?? null);

    // 采集端过滤：噪声流量不入库，避免持续污染统计
    if (isNoise(ip, userAgent, headerReferer, pathname)) {
      return { success: true, skipped: true };
    }

    let location = null;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), IP_GEO_TIMEOUT_MS);

      const res = await fetch(
        `http://ip-api.com/json/${ip}?fields=status,message,country,regionName,city&lang=zh-CN`,
        {
          ...buildFetchOptions({ revalidate: 3600, tags: [CacheTag.IpGeolocation] }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (data.status === 'success') {
          location = `${data.country} ${data.regionName} ${data.city}`;
        }
      }
    } catch {
      // 归属地获取失败不影响主流程，可由回填任务补齐
    }

    await prisma.visitor.create({
      data: { ip, userAgent, referer, path: pathname, location },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

async function computeVisitorStats() {
  try {
    const where = REAL_VISITOR_WHERE;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - 7);
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date();
    startOfMonth.setDate(startOfMonth.getDate() - 30);
    startOfMonth.setHours(0, 0, 0, 0);

    const getTopLocations = (since?: Date) =>
      prisma.visitor
        .groupBy({
          by: ['location'],
          _count: { location: true },
          where: since
            ? { AND: [where, { visitTime: { gte: since } }] }
            : where,
          orderBy: { _count: { location: 'desc' } },
          take: 10,
        })
        .then((raw) =>
          raw.map((item) => ({
            location: item.location || '未知地区',
            count: item._count.location,
          }))
        );

    const [
      totalVisits,
      rawTotal,
      todayVisits,
      uniqueIpRows,
      todayUniqueIpRows,
      topPagesRaw,
      recentVisitors,
      topLocations,
      topLocationsToday,
      topLocationsWeek,
      topLocationsMonth,
      refererRows,
    ] = await Promise.all([
      prisma.visitor.count({ where }),
      prisma.visitor.count(),
      prisma.visitor.count({
        where: { AND: [where, { visitTime: { gte: startOfToday } }] },
      }),
      prisma.visitor.groupBy({ by: ['ip'], where }),
      prisma.visitor.groupBy({
        by: ['ip'],
        where: { AND: [where, { visitTime: { gte: startOfToday } }] },
      }),
      prisma.visitor.groupBy({
        by: ['path'],
        _count: { path: true },
        where,
        orderBy: { _count: { path: 'desc' } },
        take: 10,
      }),
      prisma.visitor.findMany({
        where,
        take: 50,
        orderBy: { visitTime: 'desc' },
      }),
      getTopLocations(),
      getTopLocations(startOfToday),
      getTopLocations(startOfWeek),
      getTopLocations(startOfMonth),
      // 全量按 referer 聚合（非最近 N 条），再在服务端按 host 归类
      prisma.visitor.groupBy({
        by: ['referer'],
        _count: { referer: true },
        where,
      }),
    ]);

    /* ---- 来源归类：直接访问 / 搜索引擎 / 社交媒体 / 外部链接 ---- */
    const categoryCounts: Record<RefererCategory, number> = {
      direct: 0,
      search: 0,
      social: 0,
      external: 0,
    };
    const hostCounts: Record<string, number> = {};

    for (const row of refererRows) {
      const n = row._count.referer;
      const host = hostnameOf(row.referer);
      const category = classifyHostname(host);
      categoryCounts[category] += n;
      if (category !== 'direct' && host) {
        hostCounts[host] = (hostCounts[host] || 0) + n;
      }
    }

    const topReferers = Object.entries(hostCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([host, count]) => ({
        host,
        count,
        category: classifyHostname(host) as string,
      }));

    /* ---- 搜索关键词聚合：同样基于全量 referer 分组结果解析 ---- */
    const keywordMap: Record<string, { keyword: string; engine: string; count: number }> = {};
    const engineCounts: Record<string, number> = {};
    let keywordVisits = 0;

    for (const row of refererRows) {
      const n = row._count.referer;
      const parsed = extractKeyword(row.referer);
      if (!parsed) continue;
      keywordVisits += n;
      engineCounts[parsed.engine] = (engineCounts[parsed.engine] || 0) + n;
      const key = `${parsed.engine}\u0000${parsed.keyword}`;
      if (keywordMap[key]) keywordMap[key].count += n;
      else keywordMap[key] = { keyword: parsed.keyword, engine: parsed.engine, count: n };
    }

    const topKeywords = Object.values(keywordMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    const keywordEngines = Object.entries(engineCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([engine, count]) => ({ engine, count }));

    const refererTotal = Math.max(
      1,
      categoryCounts.direct +
        categoryCounts.search +
        categoryCounts.social +
        categoryCounts.external
    );

    const refererCategories = (
      ['direct', 'search', 'social', 'external'] as RefererCategory[]
    ).map((key) => ({
      key,
      count: categoryCounts[key],
      percent: Math.round((categoryCounts[key] / refererTotal) * 1000) / 10,
    }));

    return {
      totalVisits,
      uniqueVisitors: uniqueIpRows.length,
      todayVisits,
      todayUniqueVisitors: todayUniqueIpRows.length,
      filteredOut: Math.max(0, rawTotal - totalVisits),
      recentVisitors: recentVisitors.map((v) => ({
        ...v,
        refererHost: isSelfHostname(hostnameOf(v.referer))
          ? null
          : hostnameOf(v.referer),
      })),
      topPages: topPagesRaw.map((item) => ({
        path: item.path,
        count: item._count.path,
      })),
      topReferers,
      refererCategories,
      topKeywords,
      keywordEngines,
      keywordVisits,
      searchVisits: categoryCounts.search,
      topLocations,
      topLocationsToday,
      topLocationsWeek,
      topLocationsMonth,
    };
  } catch (error) {
    return {
      totalVisits: 0,
      uniqueVisitors: 0,
      todayVisits: 0,
      todayUniqueVisitors: 0,
      filteredOut: 0,
      recentVisitors: [],
      topPages: [],
      topReferers: [],
      refererCategories: [],
      topKeywords: [],
      keywordEngines: [],
      keywordVisits: 0,
      searchVisits: 0,
      topLocations: [],
      topLocationsToday: [],
      topLocationsWeek: [],
      topLocationsMonth: [],
    };
  }
}

const cachedGetVisitorStats = cache(computeVisitorStats, ['get-visitor-stats'], {
  revalidate: 300,
  tags: [CacheTag.VisitorStats],
});

export async function getVisitorStats() {
  if (await shouldBypassCache()) {
    return computeVisitorStats();
  }
  return cachedGetVisitorStats();
}

export async function getPathViewCount(path: string) {
  try {
    const count = await prisma.visitor.count({
      where: {
        AND: [
          REAL_VISITOR_WHERE,
          { OR: [{ path: path }, { path: path + '/' }] },
        ],
      },
    });
    return count;
  } catch (error) {
    return 0;
  }
}
