import { articleContentToPlainText } from './article-content';

export type ArticleTagSource = {
  tags?: unknown;
  title?: string | null;
  summary?: string | null;
  content?: string | null;
};

const KEYWORDS: Array<{ tag: string; terms: string[] }> = [
  { tag: 'AI获客', terms: ['AI获客', '智能获客'] },
  { tag: '企业官网', terms: ['企业官网', '公司官网'] },
  { tag: '官网建设', terms: ['官网建设', '网站建设', '官网开发'] },
  { tag: 'GEO', terms: ['GEO', '生成式引擎优化'] },
  { tag: 'AI搜索优化', terms: ['AI搜索优化', 'AIO', '答案引擎优化'] },
  { tag: '智能客服', terms: ['智能客服', 'AI客服'] },
  { tag: '企业知识库', terms: ['企业知识库', '知识库'] },
  { tag: '私有化部署', terms: ['私有化部署', '本地化部署'] },
  { tag: 'AI Agent', terms: ['AI Agent', 'AI智能体', '智能体', 'Agent'] },
  { tag: '工作流', terms: ['工作流', '流程自动化'] },
  { tag: 'AI落地', terms: ['AI落地', '人工智能落地'] },
  { tag: '数字化转型', terms: ['数字化转型', '企业数字化'] },
  { tag: '进销存', terms: ['进销存', 'ERP', '企业资源计划'] },
  { tag: '库存管理', terms: ['库存管理', '库存', '仓库管理'] },
  { tag: '权限管理', terms: ['权限管理', '权限'] },
  { tag: '私域电商', terms: ['私域电商', '私域商城'] },
  { tag: '新零售', terms: ['新零售'] },
  { tag: '小程序开发', terms: ['小程序开发', '微信小程序'] },
  { tag: 'AI应用', terms: ['AI应用', '人工智能应用', '企业用AI'] },
  { tag: '数据看板', terms: ['数据看板', '可视化看板'] },
  { tag: 'BI', terms: ['商业智能', 'BI'] },
  { tag: '内容营销', terms: ['内容营销'] },
  { tag: '豆包', terms: ['豆包'] },
  { tag: 'DeepSeek', terms: ['DeepSeek'] },
  { tag: '大模型', terms: ['大模型', 'LLM'] },
];

const ALIAS_TO_TAG = new Map(
  KEYWORDS.flatMap(({ tag, terms }) => terms.map((term) => [term.toLocaleLowerCase(), tag] as const)),
);

function parseTags(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  if (typeof value !== 'string') return [];
  const trimmed = value.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed !== value) return parseTags(parsed);
  } catch {}
  return trimmed.split(/[\n,，、;；|#]+/);
}

function canonicalTag(value: string): string | null {
  const tag = value.trim().replace(/^#+/, '').replace(/\s+/g, ' ');
  if (!tag) return null;
  const canonical = ALIAS_TO_TAG.get(tag.toLocaleLowerCase()) || tag;
  const chars = Array.from(canonical);
  const cjkCount = (canonical.match(/[\u3400-\u9fff]/g) || []).length;
  const latinLength = canonical.replace(/[^A-Za-z0-9]/g, '').length;
  if (chars.length < 2 || cjkCount > 12 || (!cjkCount && latinLength > 24) || chars.length > 24) return null;
  if (/[，。；！？、：「」“”‘’…,.!?;:()[\]{}<>]/u.test(canonical)) return null;
  if (chars.length >= 8 && /(如何|为什么|没有|不要|往往|先.+再|的|了|是|把|让|更)/u.test(canonical)) return null;
  if (/一锅端/u.test(canonical) || (chars.length >= 6 && /(就|先|别|用起来|对号入座|写清|上来|当作|更有用)/u.test(canonical))) return null;
  if (canonical.split(/\s+/).length > 4) return null;
  return canonical;
}

function addUnique(target: string[], seen: Set<string>, value: string): void {
  const tag = canonicalTag(value);
  if (!tag) return;
  const key = tag.toLocaleLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  target.push(tag);
}

export function normalizeArticleTags(source: ArticleTagSource, max = 6): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  parseTags(source.tags).forEach((tag) => addUnique(result, seen, tag));
  if (result.length >= max) return result.slice(0, max);

  const text = [source.title, source.summary, articleContentToPlainText(source.content)]
    .filter(Boolean)
    .join('\n')
    .slice(0, 4000);
  const lowerText = text.toLocaleLowerCase();
  const matches = KEYWORDS.map(({ tag, terms }, order) => {
    let count = 0;
    let first = Number.MAX_SAFE_INTEGER;
    for (const term of terms) {
      const needle = term.toLocaleLowerCase();
      if (/^[a-z0-9 ]+$/.test(needle)) {
        // 英文缩写（BI、GEO、AIO、Agent）按整词匹配，避免命中 mobile、geography 等单词内部
        const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'g');
        for (const match of lowerText.matchAll(pattern)) {
          count += 1;
          first = Math.min(first, match.index ?? first);
        }
        continue;
      }
      let position = lowerText.indexOf(needle);
      while (position >= 0) {
        count += 1;
        first = Math.min(first, position);
        position = lowerText.indexOf(needle, position + needle.length);
      }
    }
    return { tag, count, first, order };
  })
    .filter(({ count }) => count > 0)
    .sort((a, b) => a.first - b.first || b.count - a.count || a.order - b.order);

  for (const { tag } of matches) {
    addUnique(result, seen, tag);
    if (result.length >= max) break;
  }
  return result.slice(0, max);
}

export function buildArticleTagCloud(
  currentTags: string[],
  articles: ArticleTagSource[],
  max = 12,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  currentTags.forEach((tag) => addUnique(result, seen, tag));

  const counts = new Map<string, { tag: string; count: number; first: number }>();
  articles.forEach((article, articleIndex) => {
    normalizeArticleTags(article).forEach((tag) => {
      const key = tag.toLocaleLowerCase();
      const item = counts.get(key);
      if (item) item.count += 1;
      else counts.set(key, { tag, count: 1, first: articleIndex });
    });
  });
  const remaining = Array.from(counts.values()).sort((a, b) => b.count - a.count || a.first - b.first);
  for (const { tag } of remaining) {
    addUnique(result, seen, tag);
    if (result.length >= max) break;
  }
  return result.slice(0, max);
}
