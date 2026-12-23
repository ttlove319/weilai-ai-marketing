/**
 * 修复 HotArticle（/hot 详情页）数据质量问题
 *
 * 背景：站内部分文章的 summary 字段直接存了「正文 HTML 的截断」，导致页面摘要区、
 * SEO description、og:description、twitter:description、JSON-LD description 全部被污染；
 * 另有部分文章正文里夹带未翻译的英文句子/论文标题。
 *
 * 本脚本用站点自带的火山引擎 Ark（豆包）LLM 修复：
 *   - 摘要：从正文提炼纯文本中文摘要，写回 summary
 *   - 正文翻译：只替换「文本节点」，标签永不参与模型交互 —— 结构零风险
 *
 * 翻译策略（v3）：
 *   v1 把整段 HTML 发给模型并要求「原样保留标签」：长文超 max_tokens 被截断、
 *      模型偶发改写标签导致结构校验失败、对已中文文章空转。
 *   v2 改成「文本节点 + JSON 数组协议」：结构问题解决，但提示词让模型把
 *      专有名词也「中文化」了（Anthropic→安索普、Claude Code→克劳德代码、OpenAI→开放人工智能），
 *      比不翻译更糟。
 *   v3 定稿规则：
 *     a. 标签从不进出提示词，只翻译文本节点，按索引写回（结构 100% 不变）；
 *     b. 节点筛选 = 命中「散文型英文串」或「整段无中文且字母数≥25」，
 *        不再用「英文占比>0.5」这种会把中文标题拖下水的粗判；
 *     c. 提示词明确：公司/产品/模型/项目/人名/技术缩写一律保留英文原样，禁止音译；
 *        只翻译英文句子与描述性短语；论文/报告标题给中文译名并用括号保留英文原名；
 *     d. 分批（默认 ≤1200 字符）+ 截断自动对半重试，规避推理模型把 token 烧在思考上；
 *     e. 收尾做结构指纹校验（href 列表 / 标签计数 / 长度比），不通过则放弃该篇。
 *
 * 用法：
 *   npx tsx scripts/fix-hot-content.ts --scan                    # 只统计，不调 LLM、不写库
 *   npx tsx scripts/fix-hot-content.ts --dry-run --limit=3       # 试跑，只打印不写库
 *   npx tsx scripts/fix-hot-content.ts --ids=213,337             # 指定文章
 *   npx tsx scripts/fix-hot-content.ts --summary-only            # 只修摘要
 *   npx tsx scripts/fix-hot-content.ts --translate-only          # 只修正文翻译
 *   npx tsx scripts/fix-hot-content.ts --concurrency=3           # 并发数（默认 2）
 *   npx tsx scripts/fix-hot-content.ts --force                   # 忽略「已达标」判断，强制重做
 *   npx tsx scripts/fix-hot-content.ts --dump-dir=_out           # 把新旧值落盘便于复核
 *
 * 安全：
 *   - 默认先把受影响行的原值备份到 backup_hotfix_<时间戳>/original.json（含 rollback.sql）
 *   - 每篇改动前做结构校验，不合格自动放弃该篇
 *   - 用原始 SQL 更新，只改 summary / content 两列，不触碰 updatedAt
 */
import fs from 'fs';
import path from 'path';

// ---------- .env 加载（tsx 不像 Next.js 会自动加载） ----------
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
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
  }
}

// ---------- 参数 ----------
const rawArgs = process.argv.slice(2);
function flagValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = rawArgs.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = rawArgs.indexOf(`--${name}`);
  if (idx >= 0 && rawArgs[idx + 1] && !rawArgs[idx + 1].startsWith('--')) return rawArgs[idx + 1];
  return undefined;
}
const hasFlag = (name: string) => rawArgs.includes(`--${name}`);

const DRY_RUN = hasFlag('dry-run');
const SCAN_ONLY = hasFlag('scan');
const FORCE = hasFlag('force');
const SUMMARY_ONLY = hasFlag('summary-only');
const TRANSLATE_ONLY = hasFlag('translate-only');
const LIMIT = Number(flagValue('limit') || 0) || 0;
const CONCURRENCY = Math.max(1, Math.min(6, Number(flagValue('concurrency') || 2)));
const IDS = (flagValue('ids') || '')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n) && n > 0);
const SUMMARY_MAX = Number(flagValue('summary-max') || 120);
/** 每批送给模型的文本节点总字符上限 */
const BATCH_CHARS = Number(flagValue('batch-chars') || 1200);
/** 单次调用输出上限（推理模型的思考也占这里的额度，留足余量） */
const MAX_TOKENS = Number(flagValue('max-tokens') || 8192);
/** 把每篇的处理结果落盘，便于人工复核质量（主要用于 --dry-run） */
const DUMP_DIR = flagValue('dump-dir');

// ---------- 文本工具 ----------
const HTML_TAG_RE = /<[a-z][\s\S]*?>/i;
const HTML_ENTITY_RE = /&(?:lt|gt|amp|quot|nbsp|#\d+);/i;

function decodeEntities(text: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, code: string) => {
    if (code[0] === '#') {
      const isHex = code[1]?.toLowerCase() === 'x';
      const num = parseInt(isHex ? code.slice(2) : code.slice(1), isHex ? 16 : 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : m;
    }
    return Object.prototype.hasOwnProperty.call(named, code) ? named[code] : m;
  });
}

/** HTML → 纯文本（与前端 richTextToPlainText 行为保持一致） */
function richTextToPlainText(input: string | null | undefined): string {
  if (!input) return '';
  const decoded = decodeEntities(input);
  const withoutTags = decoded
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|ol|ul|blockquote|pre|code)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/<[^>]*$/g, ' ');
  return withoutTags.replace(/\s+/g, ' ').trim();
}

function hasHtmlMarkup(s: string | null | undefined): boolean {
  if (!s) return false;
  return HTML_TAG_RE.test(s) || HTML_ENTITY_RE.test(s);
}

function countLetters(s: string): number {
  return (s.match(/[A-Za-z]/g) || []).length;
}
function countCjk(s: string): number {
  return (s.match(/[\u4e00-\u9fa5]/g) || []).length;
}

/** 英文占比（剔除标签与 URL 干扰） */
function englishRatio(html: string | null | undefined): number {
  if (!html) return 0;
  const text = html.replace(/<[^>]+>/g, ' ').replace(/https?:\/\/\S+/g, ' ');
  const letters = countLetters(text);
  const cjk = countCjk(text);
  const total = letters + cjk;
  return total ? letters / total : 0;
}

/** 代码块/行内代码在判定与翻译时都要排除 */
function stripCode(html: string): string {
  return html.replace(/<pre[\s\S]*?<\/pre>/gi, ' ').replace(/<code[\s\S]*?<\/code>/gi, ' ');
}

/** 英文虚词：散文型英文几乎必然出现，而品牌名/人名/仓库名几乎不含 */
const STOPWORDS = new Set([
  'the', 'of', 'and', 'to', 'in', 'for', 'with', 'on', 'is', 'are', 'was', 'were', 'that', 'this',
  'by', 'from', 'as', 'at', 'or', 'an', 'be', 'it', 'its', 'into', 'over', 'we', 'our', 'you', 'your',
  'has', 'have', 'not', 'but', 'can', 'will', 'which', 'when', 'how', 'why', 'what', 'all', 'any',
  'more', 'than', 'out', 'up', 'about', 'after', 'also', 'using', 'based', 'via', 'no', 'so', 'if',
]);

/**
 * 找出「散文型英文串」：≥4 个英文单词且至少含 1 个英文虚词。
 * 命中真正的英文句子/论文标题/机构全称；
 * 放过 `Google Vertex AI Agent Hub`（0 虚词）、`OpenAI CEO Sam Altman`（0 虚词）、
 * `return fibonacci`（代码，另行剥离）这类不该翻译的内容。
 */
function englishProseRuns(text: string | null | undefined): string[] {
  if (!text) return [];
  const clean = text.replace(/<[^>]+>/g, ' ').replace(/https?:\/\/\S+/g, ' ');
  const runs = clean.match(/[A-Za-z][A-Za-z'’-]*(?:\s+[A-Za-z][A-Za-z'’-]*){1,}/g) || [];
  return runs
    .map((r) => r.trim())
    .filter((r) => {
      const words = r.toLowerCase().split(/\s+/);
      if (words.length < 4) return false;
      return words.some((w) => STOPWORDS.has(w));
    });
}

/**
 * 去掉全角括号里的「英文原名注解」。
 * 译文按惯例写成「中文译名（English Original）」，这类括号里的英文是刻意保留的，
 * 判定「是否还有未翻译英文」时必须先剔除，否则会出现「翻完仍被判定为未翻译 → 反复重跑」的死循环。
 */
function stripGlosses(text: string): string {
  return text.replace(/（[^）]*）/g, ' ');
}

/** 单个文本节点是否需要翻译 */
function textNeedsTranslation(t: string): boolean {
  if (!t.trim()) return false;
  if (!/[A-Za-z]{2,}/.test(t)) return false;
  const bare = stripGlosses(t);
  if (englishProseRuns(bare).length > 0) return true;
  // 整段基本没有中文、且英文字母足够多 → 视作整段英文
  return countCjk(bare) === 0 && countLetters(bare) >= 25;
}

/** 整篇文章是否还需要翻译（先剥离代码块与括号注解） */
function needsTranslation(html: string | null | undefined): boolean {
  if (!html) return false;
  return textNeedsTranslation(stripCode(html).replace(/<[^>]+>/g, ' '));
}

/** 结构化指纹，用于校验是否破坏了 HTML 结构 */
function structureFingerprint(html: string) {
  return {
    hrefs: [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]),
    li: (html.match(/<li\b/gi) || []).length,
    a: (html.match(/<a\b/gi) || []).length,
    h: (html.match(/<h[1-6]\b/gi) || []).length,
    strong: (html.match(/<strong\b/gi) || []).length,
    tags: (html.match(/<[a-z][^>]*>/gi) || []).length,
  };
}

function fingerprintOk(before: string, after: string): { ok: boolean; reason?: string } {
  const b = structureFingerprint(before);
  const a = structureFingerprint(after);
  if (b.hrefs.length !== a.hrefs.length) return { ok: false, reason: `href 数量 ${b.hrefs.length}→${a.hrefs.length}` };
  for (let i = 0; i < b.hrefs.length; i++) {
    if (b.hrefs[i] !== a.hrefs[i]) return { ok: false, reason: `第 ${i + 1} 个 href 被改动` };
  }
  if (b.li !== a.li) return { ok: false, reason: `<li> 数量 ${b.li}→${a.li}` };
  if (b.a !== a.a) return { ok: false, reason: `<a> 数量 ${b.a}→${a.a}` };
  if (b.h !== a.h) return { ok: false, reason: `标题标签数量 ${b.h}→${a.h}` };
  if (b.strong !== a.strong) return { ok: false, reason: `<strong> 数量 ${b.strong}→${a.strong}` };
  if (b.tags !== a.tags) return { ok: false, reason: `标签总数 ${b.tags}→${a.tags}` };
  if (/```/.test(after)) return { ok: false, reason: '输出含代码块围栏' };
  const ratio = after.length / Math.max(1, before.length);
  if (ratio < 0.4 || ratio > 2.2) return { ok: false, reason: `长度异常 ${before.length}→${after.length}` };
  return { ok: true };
}

/** 明显是测试数据，跳过 */
function isTestArticle(title: string): boolean {
  return /测试|test\s*\d|summary字段|发布时间测试/i.test(title);
}

/** 只在「标签之间的文本节点」上做替换，绝不碰标签与属性（含 href） */
function transformTextNodes(html: string, fn: (text: string) => string): string {
  return html.split(/(<[^>]*>)/).map((seg) => (seg.startsWith('<') ? seg : fn(seg))).join('');
}

/**
 * 残留英文单位/惯例词的确定性兜底。
 * LLM 对 points / stars 这类短单位词时译时不译，靠 prompt 不稳定，这里强制统一。
 */
function normalizeResidualEnglish(html: string): string {
  return transformTextNodes(html, (t) =>
    t
      .replace(/(\d[\d,]*)\s*points?\b/gi, '热度 $1')
      .replace(/(\d[\d,]*)\s*stars?\b/gi, '$1 星标')
      .replace(/\bpoints?\b/gi, '热度')
      .replace(/\bstars?\b/gi, '星标')
      .replace(/\bShow HN\s*:\s*/g, 'Show HN：')
      .replace(/\bAsk HN\s*:\s*/g, 'Ask HN：')
      // 领域内固定英文短语：模型时译时不译，这里统一（括号内保留英文原名）
      .replace(/\bhuman[\s-]in[\s-]the[\s-]loop\b/gi, '人在回路（human in the loop）')
  );
}

// ---------- 文本节点拆分（翻译的安全边界） ----------
type Segment = { tag: boolean; text: string };

/** 把 HTML 切成 标签/文本 交替的片段 */
function splitSegments(html: string): Segment[] {
  return html.split(/(<[^>]*>)/).map((seg) => ({ tag: seg.startsWith('<'), text: seg }));
}

/**
 * 标出「哪些文本节点需要翻译」。
 * 跳过：代码块内部（<pre>/<code>/<script>/<style>）的文本、无英文字母的文本。
 */
function pickTranslatableIndices(segs: Segment[]): number[] {
  const out: number[] = [];
  let skipTag: string | null = null;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.tag) {
      const m = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)/.exec(s.text);
      if (m) {
        const name = m[2].toLowerCase();
        const closing = m[1] === '/';
        const selfClosing = /\/>\s*$/.test(s.text) || ['br', 'hr', 'img', 'input', 'meta', 'link'].includes(name);
        if (!selfClosing) {
          if (closing) {
            if (skipTag === name) skipTag = null;
          } else if (skipTag === null && ['pre', 'code', 'script', 'style'].includes(name)) {
            skipTag = name;
          }
        }
      }
      continue;
    }
    if (skipTag) continue;
    if (textNeedsTranslation(s.text)) out.push(i);
  }
  return out;
}

// ---------- LLM ----------
type LlmConfig = { apiKey: string; model: string; baseUrl: string };

/** 推理型 endpoints 会先把 token 花在思考上；关闭思考可显著提速，失败则自动回退 */
let thinkingSupported: boolean | null = null;

async function callLlm(
  cfg: LlmConfig,
  system: string,
  user: string,
  maxTokens: number
): Promise<string> {
  const url = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const build = (disableThinking: boolean) => {
    const body: any = {
      model: cfg.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.2,
      max_tokens: maxTokens,
    };
    if (disableThinking) body.thinking = { type: 'disabled' };
    return body;
  };

  const attempt = async (disableThinking: boolean) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify(build(disableThinking)),
    });
    return res;
  };

  let res: Response;
  if (thinkingSupported === false) {
    res = await attempt(false);
  } else {
    res = await attempt(true);
    if (res.status === 400 || res.status === 422) {
      thinkingSupported = false;
      res = await attempt(false);
    } else {
      thinkingSupported = true;
    }
  }

  if (!res.ok) {
    throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const json: any = await res.json();
  const choice = json?.choices?.[0];
  const content: string = choice?.message?.content ?? '';
  const reasoning: string = choice?.message?.reasoning_content ?? '';
  if (!content) {
    // 思考吃光了额度 / 真的被截断 → 交给上层对半拆批重试
    if (choice?.finish_reason === 'length' || reasoning) throw new Error('TRUNCATED');
    throw new Error(`LLM 返回空内容: ${JSON.stringify(json).slice(0, 200)}`);
  }
  if (choice?.finish_reason === 'length') throw new Error('TRUNCATED');
  return content.trim();
}

const SUMMARY_SYSTEM = `你是中文科技媒体的资深编辑。你只输出结果本身，不写解释、不写前后缀。`;

function summaryPrompt(title: string, bodyPlain: string) {
  return `请为下面这篇科技资讯文章写一段中文摘要。

要求：
1. 长度控制在 60-${SUMMARY_MAX} 个汉字，偏短更好，不要超长。
2. 必须是纯文本：绝对不能出现 HTML 标签、Markdown 标记、链接地址、项目符号。
3. 用一到两句话概括，突出最有价值的 2 个看点，读起来像给读者看的内容提要，自然通顺、易懂。
4. 不要把条目逐条罗列，要有主次；不要用「本文」「这篇文章」「作者」这类空话开头，直接讲内容。
5. 公司名/产品名/模型名（如 Anthropic、OpenAI、Claude、GPT-6）保持英文原样，不要音译。
6. 只输出摘要正文，不要加引号、不要加标题、不要用「摘要：」开头。

文章标题：${title}

文章正文：
${bodyPlain}`;
}

const TRANSLATE_SYSTEM = `你是专业科技媒体译者，擅长把英文科技资讯翻译成自然易懂的简体中文。
你遵循中文科技媒体的惯例：专有名词保留英文，只翻译句子与描述性文字。
你只输出合法 JSON，不写任何解释。`;

function translateBatchPrompt(title: string, items: string[]) {
  return `请把下面 JSON 数组中的每一条内容翻译成简体中文。

严格遵守：
1. 只输出一个 JSON 数组，长度与输入完全相同、顺序一致。不要输出解释文字，不要用代码块围栏包裹。
2. 需要翻译的：完整的英文句子、描述性短语、从句、论文/报告/榜单标题。
3. 禁止翻译、禁止音译，一律保留英文原样：公司名、产品名、模型名、项目名、仓库名（owner/repo）、
   人名、技术术语与缩写。例如 Anthropic、OpenAI、Claude、Claude Code、GPT-6、Copilot、MCP、Agent、
   Transformer、VLA、CBF、RL、SGLang、TensorRT-LLM、Rust、Python 全部保持英文，
   绝对不要写成「安索普」「克劳德代码」「开放人工智能」这类中文或音译形式。
4. 论文/报告/榜单标题：先给中文译名，再用括号保留英文原名，例如
   「当 AI 自我构建（When AI Builds Itself）」；确实没有通行的中文译名时，可只保留英文原名。
5. 原本就是中文的内容，或中英混排中已经读懂的部分，原样返回，不要改写、不要润色。
6. 中文译文里不允许夹带未翻译的英文普通词（例如 grounded、harness、benchmark、workflow、
   pipeline、dataset），这类词一律译成中文；只有第 3 条列出的专有名词才保留英文。
7. 单位词译成中文：points → 热度、stars → 星标、forks → 复刻、views → 浏览、downloads → 下载量。
8. 不要添加原文没有的信息，不要合并或拆分条目。

文章标题（仅供理解上下文，不要翻译后返回）：${title}

输入：
${JSON.stringify(items)}`;
}

/** 从模型输出里抠出 JSON 数组（容忍代码块围栏与前后杂字符） */
function parseJsonArray(raw: string): string[] | null {
  const s = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = s.indexOf('[');
  const end = s.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  try {
    const arr = JSON.parse(s.slice(start, end + 1));
    if (!Array.isArray(arr)) return null;
    return arr.map((x) => (typeof x === 'string' ? x : String(x ?? '')));
  } catch {
    return null;
  }
}

/** 按索引分批翻译一组文本节点；截断时自动对半拆批重试 */
async function translateEntries(
  cfg: LlmConfig,
  title: string,
  entries: Array<{ idx: number; text: string }>,
  log: (s: string) => void
): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const queue: Array<Array<{ idx: number; text: string }>> = [entries];
  let batchNo = 0;
  while (queue.length) {
    const chunk = queue.shift()!;
    batchNo++;
    try {
      const raw = await callLlm(cfg, TRANSLATE_SYSTEM, translateBatchPrompt(title, chunk.map((e) => e.text.trim())), MAX_TOKENS);
      const parsed = parseJsonArray(raw);
      if (!parsed || parsed.length !== chunk.length) {
        throw new Error(`返回数组长度不符（期望 ${chunk.length}，实得 ${parsed ? parsed.length : 'null'}）`);
      }
      chunk.forEach((e, i) => out.set(e.idx, parsed[i]));
    } catch (e: any) {
      if (e.message === 'TRUNCATED' && chunk.length > 1) {
        const mid = Math.ceil(chunk.length / 2);
        log(`  批次 ${batchNo} 截断，拆成 ${mid} + ${chunk.length - mid} 重试`);
        queue.push(chunk.slice(0, mid), chunk.slice(mid));
        continue;
      }
      throw e;
    }
  }
  return out;
}

/**
 * 翻译整篇 HTML：只动文本节点，标签原样保留。
 * 返回拼回的 HTML 与统计信息。
 */
async function translateHtml(
  cfg: LlmConfig,
  title: string,
  html: string,
  log: (s: string) => void
): Promise<{ html: string; translated: number; batches: number }> {
  const segs = splitSegments(html);
  const idxs = pickTranslatableIndices(segs);
  if (idxs.length === 0) return { html, translated: 0, batches: 0 };

  // 分批：按累计字符数切
  const batches: Array<Array<{ idx: number; text: string }>> = [];
  let cur: Array<{ idx: number; text: string }> = [];
  let acc = 0;
  for (const i of idxs) {
    const len = segs[i].text.length;
    if (cur.length && acc + len > BATCH_CHARS) {
      batches.push(cur);
      cur = [];
      acc = 0;
    }
    cur.push({ idx: i, text: segs[i].text });
    acc += len;
  }
  if (cur.length) batches.push(cur);

  let translated = 0;
  for (let bi = 0; bi < batches.length; bi++) {
    const batch = batches[bi];
    const result = await translateEntries(cfg, title, batch, log);
    for (const e of batch) {
      const v = result.get(e.idx);
      if (v === undefined) continue;
      const n = normalizeResidualEnglish(v);
      if (n.trim() && n.trim() !== e.text.trim()) {
        // 保留原片段两侧空白，避免相邻文本被粘连
        const lead = /^\s*/.exec(e.text)?.[0] ?? '';
        const trail = /\s*$/.exec(e.text)?.[0] ?? '';
        segs[e.idx] = { tag: false, text: lead + n.trim() + trail };
        translated++;
      }
    }
    log(`  批次 ${bi + 1}/${batches.length}：输入 ${batch.length} 条文本节点`);
  }

  return { html: segs.map((s) => s.text).join(''), translated, batches: batches.length };
}

// ---------- 主流程 ----------
/** 防止并发重复启动：同一目录下同时只允许一个实例写库 */
function acquireLock(): void {
  const lockPath = path.resolve(process.cwd(), '.hotfix.lock');
  try {
    if (fs.existsSync(lockPath)) {
      const pid = Number(fs.readFileSync(lockPath, 'utf8').trim());
      if (Number.isFinite(pid) && pid > 0 && pid !== process.pid) {
        let alive = false;
        try {
          process.kill(pid, 0);
          alive = true;
        } catch {
          alive = false;
        }
        if (alive) {
          console.error(`已有实例在运行（pid ${pid}），本次退出。`);
          process.exit(2);
        }
      }
    }
    fs.writeFileSync(lockPath, String(process.pid), 'utf8');
  } catch (e: any) {
    console.warn(`锁文件处理异常（忽略）: ${e?.message}`);
  }
  const release = () => {
    try {
      if (fs.readFileSync(lockPath, 'utf8').trim() === String(process.pid)) fs.unlinkSync(lockPath);
    } catch {}
  };
  process.on('exit', release);
  process.on('SIGINT', () => {
    release();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    release();
    process.exit(143);
  });
}

async function main() {
  loadDotEnv();
  acquireLock();

  const { PrismaClient } = await import('@prisma/client');
  const { decrypt } = await import('../app/lib/crypto');
  const prisma = new PrismaClient();

  const row: any = await prisma.settings.findFirst();
  const apiKey = decrypt(row?.csArkApiKey || '');
  const cfg: LlmConfig = {
    apiKey,
    model: row?.csArkModel || 'ep-20260910114457-4nztx',
    baseUrl: row?.csArkBaseUrl || 'https://ark.cn-beijing.volces.com/api/v3',
  };
  if (!apiKey) {
    console.error('未取到 LLM API Key（settings.csArkApiKey），退出。');
    await prisma.$disconnect();
    process.exit(1);
  }

  console.log('=== 修复 /hot 文章数据质量 ===');
  console.log(`模式: ${DRY_RUN ? 'DRY-RUN（不写库）' : '实际写入'}${FORCE ? ' + FORCE' : ''}`);
  console.log(`范围: ${SUMMARY_ONLY ? '仅摘要' : TRANSLATE_ONLY ? '仅翻译' : '摘要 + 翻译'}`);
  console.log(`并发: ${CONCURRENCY} | 批次上限: ${BATCH_CHARS} 字 | max_tokens: ${MAX_TOKENS} | LLM: ${cfg.model}`);
  console.log('');

  const all = await prisma.hotarticle.findMany({
    // 只处理线上可见的文章，避免为已下线内容浪费 API 调用
    where: { status: 'published', deletedAt: null },
    select: { id: true, title: true, summary: true, content: true, category: true, status: true },
    orderBy: { id: 'asc' },
  });

  let candidates = all.filter((a) => a.content && a.content.trim() && !isTestArticle(a.title));

  if (IDS.length) {
    const set = new Set(IDS);
    candidates = candidates.filter((a) => set.has(a.id));
  }

  const tasks: Array<{ id: number; title: string; needSummary: boolean; needTranslate: boolean }> = [];
  for (const a of candidates) {
    const needSummary =
      !TRANSLATE_ONLY &&
      (FORCE || !a.summary || hasHtmlMarkup(a.summary) || richTextToPlainText(a.summary).length < 30);
    const needTranslate = !SUMMARY_ONLY && (FORCE || needsTranslation(a.content));
    if (needSummary || needTranslate) {
      tasks.push({ id: a.id, title: a.title, needSummary, needTranslate });
    }
  }

  const limited = LIMIT > 0 ? tasks.slice(0, LIMIT) : tasks;
  console.log(`扫描 ${all.length} 篇 → 命中 ${tasks.length} 篇需要处理，本次执行 ${limited.length} 篇。\n`);

  if (SCAN_ONLY) {
    console.log(`  仅摘要: ${tasks.filter((t) => t.needSummary && !t.needTranslate).length}`);
    console.log(`  仅翻译: ${tasks.filter((t) => !t.needSummary && t.needTranslate).length}`);
    console.log(`  两者都需: ${tasks.filter((t) => t.needSummary && t.needTranslate).length}`);
    console.log(`  待翻译清单(${tasks.filter((t) => t.needTranslate).length}): ${tasks.filter((t) => t.needTranslate).map((t) => t.id).join(',')}`);
    console.log(`  待修摘要清单(${tasks.filter((t) => t.needSummary).length}): ${tasks.filter((t) => t.needSummary).map((t) => t.id).join(',')}`);
    console.log('\n(--scan 模式，未调用 LLM、未写库)');
    await prisma.$disconnect();
    return;
  }

  if (limited.length === 0) {
    console.log('没有需要处理的文章。');
    await prisma.$disconnect();
    return;
  }

  // 备份
  const backupDir = path.resolve(process.cwd(), `backup_hotfix_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}_${Date.now()}`);
  const backup: Array<{ id: number; summary: string | null; content: string | null }> = [];

  const stats = { summaryOk: 0, translateOk: 0, failed: 0, warn: 0, skipped: 0 };
  const failures: Array<{ id: number; stage: string; reason: string }> = [];
  const warnings: string[] = [];
  const dumpRows: any[] = [];

  let cursor = 0;
  async function worker(workerId: number) {
    while (true) {
      const idx = cursor++;
      if (idx >= limited.length) return;
      const t = limited[idx];
      const original = candidates.find((c) => c.id === t.id)!;
      const tag = `[#${t.id}]`;

      const newValues: { summary?: string; content?: string } = {};

      // ---- 1. 摘要 ----
      if (t.needSummary) {
        try {
          const plain = richTextToPlainText(original.content).slice(0, 2400);
          const out = await callLlm(cfg, SUMMARY_SYSTEM, summaryPrompt(original.title, plain), 2000);
          const clean = richTextToPlainText(out)
            .replace(/^["'「『]+|["'」』]+$/g, '')
            .replace(/^摘要\s*[:：]\s*/, '')
            .trim();
          if (!clean) throw new Error('清洗后为空');
          if (clean.length > SUMMARY_MAX + 40) throw new Error(`摘要过长 ${clean.length} 字`);
          if (hasHtmlMarkup(clean)) throw new Error('摘要仍含标签');
          newValues.summary = clean;
          console.log(`${tag} 摘要 ${clean.length} 字 → ${clean.slice(0, 70)}…`);
        } catch (e: any) {
          failures.push({ id: t.id, stage: 'summary', reason: e.message });
          console.log(`${tag} 摘要失败: ${e.message}`);
          stats.failed++;
        }
      }

      // ---- 2. 正文翻译 ----
      if (t.needTranslate) {
        try {
          const before = englishRatio(original.content!);
          const res = await translateHtml(cfg, original.title, original.content!, (s) => console.log(`${tag} ${s}`));
          const cleaned = res.html;
          const check = fingerprintOk(original.content!, cleaned);
          if (!check.ok) throw new Error(`结构校验未通过: ${check.reason}`);
          if (res.translated === 0) {
            // 模型认为无需改动（通常说明内容此前已翻译过）——跳过而非失败
            console.log(`${tag} 无需改动（模型原样返回），跳过`);
            stats.skipped++;
            continue;
          }
          newValues.content = cleaned;
          const after = englishRatio(cleaned);
          console.log(
            `${tag} 翻译 英文占比 ${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}% | 改写节点 ${res.translated} | 批次 ${res.batches}`
          );
          // 残留英文只告警不阻断：论文/机构名按惯例保留英文属正常
          if (needsTranslation(cleaned)) {
            const left = englishProseRuns(stripCode(cleaned).replace(/<[^>]+>/g, ' ')).slice(0, 3);
            if (left.length) {
              warnings.push(`#${t.id} 残留英文: ${left.join(' / ').slice(0, 160)}`);
              stats.warn++;
            }
          }
        } catch (e: any) {
          failures.push({ id: t.id, stage: 'translate', reason: e.message });
          console.log(`${tag} 翻译失败: ${e.message}`);
          stats.failed++;
        }
      }

      if (Object.keys(newValues).length === 0) continue;

      backup.push({ id: original.id, summary: original.summary, content: original.content });

      if (DUMP_DIR) {
        dumpRows.push({
          id: t.id,
          title: original.title,
          oldSummary: original.summary,
          newSummary: newValues.summary ?? null,
          oldContent: original.content,
          newContent: newValues.content ?? null,
        });
      }

      if (DRY_RUN) {
        if (newValues.summary) stats.summaryOk++;
        if (newValues.content) stats.translateOk++;
        continue;
      }

      try {
        if (newValues.summary !== undefined) {
          await prisma.$executeRaw`UPDATE hotarticle SET summary = ${newValues.summary} WHERE id = ${t.id}`;
          stats.summaryOk++;
        }
        if (newValues.content !== undefined) {
          await prisma.$executeRaw`UPDATE hotarticle SET content = ${newValues.content} WHERE id = ${t.id}`;
          stats.translateOk++;
        }
      } catch (e: any) {
        failures.push({ id: t.id, stage: 'write', reason: e.message });
        console.log(`${tag} 写库失败: ${e.message}`);
        stats.failed++;
      }
    }
  }

  const t0 = Date.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1)));

  if (DUMP_DIR) {
    const dir = path.resolve(process.cwd(), DUMP_DIR);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'dump.json'), JSON.stringify(dumpRows, null, 2), 'utf8');
    console.log(`\n处理结果已落盘: ${dir}/dump.json（${dumpRows.length} 篇）`);
  }

  // 写备份
  if (backup.length && !DRY_RUN) {
    fs.mkdirSync(backupDir, { recursive: true });
    fs.writeFileSync(path.join(backupDir, 'original.json'), JSON.stringify(backup, null, 2), 'utf8');
    const sql = backup
      .map((b) => {
        const esc = (s: string | null) => (s == null ? 'NULL' : `'${s.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`);
        return `UPDATE hotarticle SET summary = ${esc(b.summary)}, content = ${esc(b.content)} WHERE id = ${b.id};`;
      })
      .join('\n');
    fs.writeFileSync(path.join(backupDir, 'rollback.sql'), sql, 'utf8');
    console.log(`\n原值已备份: ${backupDir}/original.json（含 rollback.sql）`);
  }

  console.log('\n=== 汇总 ===');
  console.log(`摘要修复成功: ${stats.summaryOk}`);
  console.log(`正文翻译成功: ${stats.translateOk}`);
  console.log(`失败: ${stats.failed} | 无需改动: ${stats.skipped} | 残留英文告警: ${stats.warn}`);
  console.log(`耗时: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (warnings.length) {
    console.log('\n残留英文（按惯例保留，可人工复核）:');
    warnings.forEach((w) => console.log(`  ${w}`));
  }
  if (failures.length) {
    console.log('\n失败明细:');
    failures.forEach((f) => console.log(`  #${f.id} [${f.stage}] ${f.reason}`));
  }
  if (DRY_RUN) console.log('\n(DRY-RUN 模式，未写入数据库)');

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error('执行失败:', e?.message || e);
  process.exit(1);
});
