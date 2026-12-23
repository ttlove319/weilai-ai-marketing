/**
 * 离线回填 visitor.location（纯真库 ip2region，无网络依赖）
 *   cd /www/wwwroot/www.weilai.wang && NODE_PATH=/tmp/geo/node_modules node backfill_offline.js [--dry]
 */
const IP2Region = require('ip2region').default;
const { PrismaClient } = require('@prisma/client');

const DRY = process.argv.includes('--dry');
const prisma = new PrismaClient();
const searcher = new IP2Region();

const isInternal = (ip) =>
  !ip || ip === 'unknown' || ip === '::1' || ip === '127.0.0.1' ||
  /^(10\.|192\.168\.|169\.254\.|0\.|fe80|fd|fc|::ffff:)/.test(ip) ||
  /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
  ip.includes(':');

const SPECIAL = {
  '香港': '中国香港', 'Hong Kong': '中国香港',
  '澳門': '中国澳门', '澳门': '中国澳门', 'Macau': '中国澳门', 'Macao': '中国澳门',
  '台湾': '中国台湾', '臺灣': '中国台湾', '台湾省': '中国台湾', '中华民国': '中国台湾',
};
const COUNTRY_ALIAS = { '中華人民共和國': '中国', '中华人民共和国': '中国' };

function buildLocation(r) {
  if (!r) return null;
  const rawProv = (r.province || '').trim();
  const country0 = (r.country || '').trim();

  // 港澳台统一表述
  const special = SPECIAL[rawProv] || SPECIAL[country0];
  if (special) return special;

  const country = COUNTRY_ALIAS[country0] || country0;
  if (!country) return null;

  let prov = rawProv.replace(/(维吾尔自治区|回族自治区|壮族自治区|自治区|特别行政区|省|市)$/g, '').trim();
  const city = (r.city || '').trim();
  if (prov && city && city.startsWith(prov)) prov = '';

  const parts = [];
  for (const p of [country, prov, city]) {
    if (!p || p === '0') continue;
    if (parts.length && parts[parts.length - 1] === p) continue;
    if (p === country && parts.length) continue;
    parts.push(p);
  }
  return parts.join(' ').trim() || null;
}

(async () => {
  const rows = await prisma.visitor.groupBy({ by: ['ip'], where: { location: null } });
  const ips = rows.map((r) => r.ip).filter((ip) => !isInternal(ip));
  console.log(`待回填公网 IP: ${ips.length}${DRY ? '  [DRY]' : ''}`);

  const groups = new Map();
  const failed = [];
  for (const ip of ips) {
    let loc = null;
    try { loc = buildLocation(searcher.search(ip)); } catch {}
    if (!loc) { failed.push(ip); continue; }
    if (!groups.has(loc)) groups.set(loc, []);
    groups.get(loc).push(ip);
  }
  console.log(`解析成功: ${ips.length - failed.length} / 失败: ${failed.length} / 地区种类: ${groups.size}`);

  if (DRY) {
    [...groups.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 15)
      .forEach(([loc, list]) => console.log(`  ${loc.padEnd(28)} ${list.length} 个IP`));
    await prisma.$disconnect();
    return;
  }

  let updated = 0;
  for (const [loc, list] of groups) {
    for (let i = 0; i < list.length; i += 400) {
      const batch = list.slice(i, i + 400);
      const r = await prisma.visitor.updateMany({
        where: { ip: { in: batch }, location: null },
        data: { location: loc },
      });
      updated += r.count;
    }
  }
  console.log(`✅ 已更新记录: ${updated} 条`);
  if (failed.length) console.log('未解析 IP 样例:', failed.slice(0, 10).join(', '));
  await prisma.$disconnect();
})().catch((e) => { console.error('ERR', e); process.exit(1); });
