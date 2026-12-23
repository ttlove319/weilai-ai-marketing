/**
 * 清理 /hot 低质文章（软删除：status='deleted' + deletedAt）
 *
 * 清理对象（经逐篇人工复核确认）：
 *
 *  A 类「AI 套话伪新闻」——24 篇
 *    特征：同一模板只替换标题变量；全文由「该事件具有重要的技术和商业意义」
 *          「是近期AI领域的重要事件」等空话堆砌；编造产品版本号（文心一言2.0、
 *          豆包4.0、GPT-5预览版等）；100% 无原文链接；source 全为「AI助手」。
 *
 *  B 类「科技早报」——53 篇
 *    特征：正文前半截是真实 HN/GitHub 数据，但夹带 52 篇完全共享的伪造
 *          「AI 行业动态」10 条（OpenAI发布GPT-4 Turbo…）与「今日思考」模板段。
 *          段落级重复度 35%+，属搜索引擎判重的重灾区。
 *
 * 安全：默认先完整备份被改行的所有字段到 backup_hot_cleanup_<ts>/，
 *      并生成可一键恢复的 SQL；支持 --dry-run 预览。
 *
 * 用法：
 *   node scripts/cleanup-hot-articles.js --dry-run
 *   node scripts/cleanup-hot-articles.js
 */
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const DRY_RUN = process.argv.includes('--dry-run');

/** 逐篇复核后的 id 白名单（与正则识别结果交叉校验，防止误伤） */
const IDS_A = [123, 124, 125, 144, 148, 149, 150, 153, 159, 161, 162, 163, 165, 166, 167, 168, 169, 170, 171, 172, 194, 196, 197, 198];
const IDS_B = [205, 206, 207, 225, 226, 227, 228, 230, 231, 232, 233, 234, 235, 236, 239, 242, 244, 246, 248, 249, 253, 255, 257, 283, 285, 288, 292, 294, 296, 297, 298, 301, 314, 316, 328, 329, 334, 336, 340, 349, 351, 353, 357, 359, 364, 369, 372, 377, 386, 391, 400, 402, 404];

/** 特征正则：仅用于交叉校验，不单独作为删除依据 */
const RE_A = /是近期AI领域的重要事件|该事件具有重要的技术和商业意义|类似事件将不断涌现/;
const RE_B = /GitHub 热门项目/;

(async () => {
  console.log('=== /hot 低质文章清理 ===');
  console.log('模式:', DRY_RUN ? 'DRY-RUN（不写库）' : '实际写入');
  console.log('');

  const all = await p.hotarticle.findMany({
    select: { id: true, title: true, status: true, content: true, source: true, sourceUrl: true, category: true, publishedAt: true, createdAt: true },
    orderBy: { id: 'asc' },
  });
  const byId = new Map(all.map((a) => [a.id, a]));

  // ---- 交叉校验：白名单 vs 正则识别 ----
  console.log('=== 交叉校验 ===');
  const check = (name, ids, re) => {
    const byRe = new Set(all.filter((a) => re.test(a.content || '')).map((a) => a.id));
    const byList = new Set(ids);
    const onlyList = [...byList].filter((i) => !byRe.has(i));
    const onlyRe = [...byRe].filter((i) => !byList.has(i));
    console.log(`[${name}] 白名单 ${byList.size} 篇 | 正则识别 ${byRe.size} 篇`);
    if (onlyList.length) console.log(`  ⚠ 仅在白名单里: ${onlyList.join(',')}`);
    if (onlyRe.length) console.log(`  ⚠ 仅在正则结果里: ${onlyRe.join(',')}`);
    if (!onlyList.length && !onlyRe.length) console.log('  ✓ 完全一致');
    return byList;
  };
  const setA = check('A 类 AI伪新闻', IDS_A, RE_A);
  const setB = check('B 类 科技早报', IDS_B, RE_B);

  const targets = [...new Set([...setA, ...setB])].filter((id) => {
    const a = byId.get(id);
    return a && a.status === 'published'; // 已删除的跳过
  });
  const already = [...new Set([...setA, ...setB])].filter((id) => byId.get(id)?.status === 'deleted');

  console.log('');
  console.log(`本次待清理: ${targets.length} 篇（已是 deleted 状态而跳过的: ${already.length} 篇）`);
  if (already.length) console.log(`  跳过: ${already.join(',')}`);

  console.log('\n=== 待清理清单 ===');
  targets.forEach((id) => {
    const a = byId.get(id);
    const cls = setA.has(id) ? 'A' : 'B';
    const date = (a.publishedAt || a.createdAt).toISOString().slice(0, 10);
    console.log(`  [${cls}] #${String(id).padStart(3)} ${date} ${a.title.slice(0, 46)}`);
  });

  if (targets.length === 0) {
    console.log('\n没有需要清理的文章。');
    await p.$disconnect();
    return;
  }

  // ---- 备份 ----
  const rows = await p.hotarticle.findMany({ where: { id: { in: targets } } });
  const backupDir = path.resolve(process.cwd(), `backup_hot_cleanup_${Date.now()}`);
  fs.mkdirSync(backupDir, { recursive: true });
  fs.writeFileSync(
    path.join(backupDir, 'deleted_rows.json'),
    JSON.stringify(
      rows.map((r) => ({ ...r, _class: setA.has(r.id) ? 'A' : 'B' })),
      null,
      2
    ),
    'utf8'
  );
  // 恢复 SQL（日期用字面量，避免依赖当前时间）
  const restoreSql = `-- 恢复被本脚本下线的文章\nUPDATE hotarticle SET status='published', deletedAt=NULL WHERE id IN (${targets.join(',')});\n`;
  fs.writeFileSync(path.join(backupDir, 'restore.sql'), restoreSql, 'utf8');
  console.log(`\n已备份 ${rows.length} 篇完整行 → ${backupDir}/deleted_rows.json`);
  console.log(`恢复脚本 → ${backupDir}/restore.sql`);

  if (DRY_RUN) {
    console.log('\n(DRY-RUN 模式，未写入数据库)');
    await p.$disconnect();
    return;
  }

  // ---- 写入 ----
  const n = await p.$executeRawUnsafe(
    `UPDATE hotarticle SET status='deleted', deletedAt=NOW() WHERE id IN (${targets.join(',')})`
  );
  console.log(`\n已下线 ${n} 篇（status='deleted'）`);

  // ---- 复核 ----
  const after = await p.hotarticle.groupBy({ by: ['status'], _count: { _all: true } });
  console.log('清理后 status 分布:', JSON.stringify(after));

  await p.$disconnect();
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
