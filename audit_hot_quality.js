/**
 * /hot 文章质量审计（仅针对 status='published'）
 * 目标：找出对 SEO/GEO 有害的低质内容，输出可复核的清理建议。
 *
 * 判据：
 *  1. thin content   —— 正文纯文本过短
 *  2. 纯英文/未本地化 —— 中文站里的英文内容
 *  3. 模板化重复      —— 同一段落出现在大量文章里（搜索引擎判重，最致命）
 *  4. 无信息量标题    —— 如「科技早报：2026-07-06」这种纯日期编号
 *  5. 占位/测试内容   —— 「暂无描述」「测试」等
 *  6. 摘要异常        —— 空摘要 / 含 HTML
 */
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

function stripHtml(h) {
  if (!h) return '';
  return h
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|ol|ul|blockquote|pre|code)>/gi, '\u0001')
    .replace(/<br\s*\/?>/gi, '\u0001')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|nbsp|#\d+);/g, ' ')
    .replace(/\s+/g, ' ')
    .split('\u0001')
    .map((s) => s.trim())
    .filter(Boolean);
}

function plainText(h) {
  return stripHtml(h).join(' ');
}

function cjkCount(s) {
  return (s.match(/[\u4e00-\u9fa5]/g) || []).length;
}

function englishRatio(s) {
  const letters = (s.match(/[A-Za-z]/g) || []).length;
  const cjk = cjkCount(s);
  const total = letters + cjk;
  return total ? letters / total : 0;
}

(async () => {
  const arts = await p.hotarticle.findMany({
    where: { status: 'published' },
    select: {
      id: true, title: true, slug: true, summary: true, content: true,
      category: true, source: true, sourceUrl: true, coverImage: true,
      publishedAt: true, createdAt: true, tags: true,
    },
    orderBy: { id: 'asc' },
  });
  console.log('published 文章数:', arts.length);

  // ---- 段落级重复统计（模板化检测）----
  const segFreq = new Map();
  const segArticles = new Map();
  for (const a of arts) {
    const segs = stripHtml(a.content);
    const seen = new Set();
    for (const s of segs) {
      if (s.length < 14) continue;
      if (cjkCount(s) + (s.match(/[A-Za-z]/g) || []).length < 10) continue;
      if (seen.has(s)) continue;
      seen.add(s);
      segFreq.set(s, (segFreq.get(s) || 0) + 1);
      if (!segArticles.has(s)) segArticles.set(s, []);
      segArticles.get(s).push(a.id);
    }
  }
  const topSegs = [...segFreq.entries()].sort((x, y) => y[1] - x[1]).slice(0, 25);
  console.log('\n=== 出现最频繁的段落（模板化嫌疑）===');
  topSegs.forEach(([s, c]) => console.log(`  ${String(c).padStart(4)} 篇 | ${s.slice(0, 78)}`));

  // ---- 单篇评分 ----
  const results = [];
  for (const a of arts) {
    const contentPlain = plainText(a.content || '');
    const len = cjkCount(contentPlain) + (contentPlain.match(/[A-Za-z]/g) || []).length;
    const cjk = cjkCount(contentPlain);
    const eRatio = englishRatio(contentPlain);
    const issues = [];
    let score = 100;

    // 测试/占位
    if (/测试|test\s*\d|summary字段|发布时间测试/i.test(a.title)) {
      issues.push('测试数据');
      score -= 100;
    }
    // thin content
    if (len < 200) { issues.push(`正文极短(${len}字)`); score -= 45; }
    else if (len < 400) { issues.push(`正文偏短(${len}字)`); score -= 25; }
    else if (len < 800) { issues.push(`正文较短(${len}字)`); score -= 10; }
    // 中文几乎为空
    if (cjk < 40 && len > 0) { issues.push(`几乎无中文(中文字符${cjk})`); score -= 35; }
    else if (eRatio > 0.75) { issues.push(`英文占比高(${(eRatio * 100) | 0}%)`); score -= 20; }
    // 无信息量标题
    if (/^科技早报[：:]\s*\d{4}-\d{2}-\d{2}$/.test(a.title.trim())) {
      issues.push('标题无信息量(纯日期)');
      score -= 15;
    }
    if (!a.summary || !a.summary.trim()) { issues.push('摘要为空'); score -= 12; }
    else if (/<[a-z][\s\S]*?>/i.test(a.summary)) { issues.push('摘要含HTML'); score -= 8; }
    // 占位内容
    if (/暂无描述|内容加载中|格式错误|placeholder/i.test(a.content || '')) {
      issues.push('含占位文案');
      score -= 15;
    }
    // 模板重复：统计该文章里"高频段落"的占比
    const segs = stripHtml(a.content);
    const totalSeg = segs.filter((s) => s.length >= 14).length;
    const dupSeg = segs.filter((s) => s.length >= 14 && (segFreq.get(s) || 0) >= 5).length;
    const dupRatio = totalSeg ? dupSeg / totalSeg : 0;
    if (dupRatio >= 0.5 && totalSeg >= 4) {
      issues.push(`模板重复段占比${(dupRatio * 100) | 0}%`);
      score -= 35;
    } else if (dupRatio >= 0.3 && totalSeg >= 4) {
      issues.push(`模板重复段占比${(dupRatio * 100) | 0}%`);
      score -= 18;
    }
    // 无来源链接
    if (!a.sourceUrl || !a.sourceUrl.trim()) { issues.push('无原文链接'); score -= 5; }

    results.push({
      id: a.id, title: a.title, score: Math.max(0, score),
      len, cjk, eRatio: +eRatio.toFixed(2), dupRatio: +dupRatio.toFixed(2),
      totalSeg, issues, publishedAt: a.publishedAt || a.createdAt,
    });
  }

  results.sort((x, y) => x.score - y.score);

  console.log('\n=== 评分分布 ===');
  const buckets = { '0-39 建议删除': 0, '40-59 需处理': 0, '60-79 可优化': 0, '80-100 良好': 0 };
  for (const r of results) {
    if (r.score < 40) buckets['0-39 建议删除']++;
    else if (r.score < 60) buckets['40-59 需处理']++;
    else if (r.score < 80) buckets['60-79 可优化']++;
    else buckets['80-100 良好']++;
  }
  Object.entries(buckets).forEach(([k, v]) => console.log(`  ${k}: ${v}`));

  console.log('\n=== 低分文章明细（score < 60，前 80 条）===');
  results.filter((r) => r.score < 60).slice(0, 80).forEach((r) => {
    console.log(`  #${String(r.id).padStart(3)} [${String(r.score).padStart(3)}] ${r.title.slice(0, 40)}`);
    console.log(`        ${r.issues.join(' | ')}`);
  });

  // 保存完整结果供后续使用
  const fs = require('fs');
  fs.writeFileSync('/tmp/hot_quality_audit.json', JSON.stringify(results, null, 2), 'utf8');
  console.log('\n完整结果已写入 /tmp/hot_quality_audit.json');

  await p.$disconnect();
})().catch((e) => { console.log('ERR', e.message); process.exit(0); });
