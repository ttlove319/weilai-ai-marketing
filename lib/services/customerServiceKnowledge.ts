import { prisma } from '@/app/lib/prisma';

export type ServiceCard = {
  id: string; title: string; keywords: string[]; summary: string; suitableFor: string;
  referencePrice: string; priceFactors: string[]; timeline: string; deliverables: string[];
  supportBoundary: string; path: string;
};

export type CustomerServiceContext = {
  serviceCatalog: string;
  caseLibrary: string;
  kbContext: string;
  siteArticles: string;
  friendLinks: string;
  sitePages: string;
  friendLinksIntent: boolean;
  pageContent?: string;
};

export const serviceCards: ServiceCard[] = [
  { id: 'smart-site', title: '企业智能官网', keywords: ['官网','网站','建站','智能官网'], summary: '面向企业品牌展示、获客与 AI 时代内容可见性的官网规划和开发。', suitableFor: '需要重做官网、提升询盘转化或接入智能客服的企业。', referencePrice: '通常为数千元至数万元，需按页面、内容和功能范围评估。', priceFactors: ['页面与内容规模','设计定制程度','后台及第三方系统','AI 功能'], timeline: '官网类通常约 2–4 周，以需求确认和素材齐备为准。', deliverables: ['网站策划与页面','响应式前端','内容管理能力','基础 SEO/GEO 配置'], supportBoundary: '上线后的维护范围、响应时间与新增功能需在合同中单独确认。', path: '/gallery/1' },
  { id: 'rag', title: '企业 AI 知识库 / RAG', keywords: ['知识库','rag','私有化','文档问答','企业知识'], summary: '将企业文档、产品资料与业务知识整理为可检索、可追溯的智能问答系统。', suitableFor: '客服、销售支持、内部培训和制度查询场景。', referencePrice: '通常为数千元至数万元，取决于资料量、模型、权限与部署方式。', priceFactors: ['数据规模和清洗难度','权限体系','模型与向量库','云端或私有化部署'], timeline: '常规知识库约 1–2 个月；复杂权限或私有化部署按范围评估。', deliverables: ['知识整理与索引','检索增强问答','引用来源展示','基础管理与测试'], supportBoundary: '回答准确度受原始资料影响；私有化、离线运行和 SLA 必须单独评估确认。', path: '/gallery/22' },
  { id: 'app', title: '小程序 / APP 定制开发', keywords: ['小程序','app','应用开发','定制开发','软件开发','系统'], summary: '围绕实际业务流程提供小程序、移动应用和轻量业务系统开发。', suitableFor: '需要会员、预约、内容、交易或内部协作工具的团队。', referencePrice: '通常为数千元至数万元；复杂原生 APP 或多系统集成需专项报价。', priceFactors: ['端数量','功能流程','UI 定制','支付及外部接口'], timeline: '小程序 / APP 通常约 1–3 个月，以原型、接口和审核要求确认后为准。', deliverables: ['需求与原型','前后端功能','测试与部署协助','基础使用说明'], supportBoundary: '应用商店审核、第三方费用及需求外新增功能不默认包含。', path: '/gallery/7' },
  { id: 'software-system', title: '软件 / 系统定制开发', keywords: ['软件','系统','开发','定制','软件开发','系统开发','定制开发'], summary: '围绕企业流程定制业务软件、管理系统和系统集成能力。', suitableFor: '标准产品无法覆盖流程、权限或数据协同需求的企业。', referencePrice: '通常数万元起，需按模块、用户角色、接口和部署方式评估。', priceFactors: ['功能模块','用户与权限','系统接口','部署与安全要求'], timeline: '常规系统约 1–3 个月；复杂系统或私有化按范围分阶段评估。', deliverables: ['需求与原型','系统开发与测试','部署协助','使用说明'], supportBoundary: '第三方系统配合、历史数据迁移和持续运维范围需单独确认。', path: '/gallery/20' },
  { id: 'video', title: 'AI 视频与创意内容', keywords: ['视频','宣传片','短视频','aigc','设计'], summary: '结合 AI 生成与人工制作完成宣传、产品演示和社媒内容。', suitableFor: '需要低成本验证创意或持续生产品牌内容的企业。', referencePrice: '按时长、镜头、素材和精修要求评估，通常从数千元起。', priceFactors: ['成片时长','镜头数量','角色一致性','配音音乐与修改轮次'], timeline: '常规项目约 1–4 周，以脚本、素材和修改范围确认后为准。', deliverables: ['脚本/分镜','成片文件','约定版本素材','交付规格说明'], supportBoundary: '生成结果存在随机性；额外版本、重拍和版权素材需另行确认。', path: '/gallery/16' },
  { id: 'geo', title: 'GEO / AI 搜索优化', keywords: ['geo','ai搜索','生成式引擎','排名','收录'], summary: '优化内容结构、实体信息和站内证据，让品牌更容易被 AI 搜索理解和引用。', suitableFor: '希望提升生成式搜索可见度和高意向获客能力的企业。', referencePrice: '按站点规模、内容基础和持续运营范围评估，通常为数千元至数万元。', priceFactors: ['站点技术基础','内容数量与质量','竞争领域','持续运营周期'], timeline: '首轮诊断与基础优化通常约 2–4 周，持续运营按阶段评估。', deliverables: ['技术与内容诊断','结构化内容建议','实体与主题优化','阶段复盘'], supportBoundary: '不保证任何搜索或 AI 平台排名第一，也不承诺固定收录或流量。', path: '/gallery/10' },
  { id: 'light-tools', title: '轻量 AI 工具', keywords: ['ai工具','自动化','轻量工具','工作流'], summary: '为明确、重复的业务环节构建轻量 AI 工具或自动化工作流。', suitableFor: '希望先用小范围场景验证 AI 价值的中小企业。', referencePrice: '简单工具通常为数千元级，涉及多系统和复杂权限时需另行评估。', priceFactors: ['流程复杂度','接口数量','数据安全','使用人数'], timeline: '轻量工具通常约 2–6 周，以场景和接口确认后为准。', deliverables: ['场景梳理','可用工具或工作流','部署配置','使用说明'], supportBoundary: '第三方 API 成本、账号权限和持续模型费用不默认包含。', path: '/tools/ai-image-editor' },
];

export const caseLibrary = [
  { id: 'site', serviceId: 'smart-site', title: '企业智能官网方案参考', category: '官网', summary: '公开展示官网规划、智能获客与内容能力。', publicPath: '/gallery/1' },
  { id: 'site-ai-search', serviceId: 'smart-site', title: 'AI 搜索时代企业官网参考', category: '官网', summary: '公开展示面向 AI 搜索的企业官网思路。', publicPath: '/gallery/24' },
  { id: 'app', serviceId: 'app', title: 'APP / 小程序方案参考', category: '应用开发', summary: '公开展示智能应用与小程序定制方向。', publicPath: '/gallery/7' },
  { id: 'rag', serviceId: 'rag', title: '企业知识库 / RAG 参考', category: '知识库', summary: '公开展示企业知识沉淀与问答方案。', publicPath: '/gallery/22' },
  { id: 'geo', serviceId: 'geo', title: 'GEO 优化方案参考', category: 'GEO', summary: '公开展示生成式引擎优化思路。', publicPath: '/gallery/10' },
];

export const SITE_PAGES_CONTEXT = `站内功能与页面：
- 首页：https://www.weilai.wang/（最新内容、服务与案例轮播、最新洞察、推荐动态、热门文章）
- 行业热点：https://www.weilai.wang/hot（AI 行业新闻与产业动态）
- 站内动态：https://www.weilai.wang/updates（产品更新与开发记录）
- 畅想未来：https://www.weilai.wang/thoughts（深度思考与技术洞见）
- 解决方案 / 服务与案例：https://www.weilai.wang/gallery（案例与方案列表）
- 主题标签：https://www.weilai.wang/tags（按主题浏览内容）
- 关于平台：https://www.weilai.wang/about（平台介绍、使命愿景和平台能力）
- 关于我 / 关于作者：https://www.weilai.wang/about/author（豆宝平介绍）
- 联系合作：https://www.weilai.wang/contact（微信、邮箱、电话、留言和互链申请）
- 友情链接：https://www.weilai.wang/links（公开友链、交换说明和申请互链）
- AI 智能修图：https://www.weilai.wang/tools/ai-image-editor（抠图去背景、画质增强、风格迁移和语音控制）
- 英文介绍：https://www.weilai.wang/en
- 编辑与引用政策：https://www.weilai.wang/editorial-policy
- 站内搜索：使用页面顶部搜索框；没有独立 /search 页面
- 明暗与语言切换：使用页面内 ThemeToggle、LanguageSwitcher
- 智能客服：右下角客服挂件，支持 AI 自动回复、语音朗读、主动语音欢迎、转人工和飞书联动
- 安卓 APP：https://www.weilai.wang/downloads/android/smart-marketing-latest.apk（安装包直链，没有 /downloads 页面）
- RSS 与大模型站点说明：https://www.weilai.wang/feed.xml、https://www.weilai.wang/llms.txt`;

export const CUSTOMER_SERVICE_RUNTIME_RULES = `【站点导航与友情链接硬规则】
- 用户询问友情链接、友链、互换友链时，直接告诉对方公开友情链接页是 https://www.weilai.wang/links，并依据“友情链接”上下文列出当前公开友链名称和网址；禁止说没有整理出友情链接列表，禁止改推 /hot 或其他栏目。询问互换方式时，引导到 https://www.weilai.wang/contact。
- “站内相关文章”规则只适用于新闻、热点、资讯类问题；站内页面、网站功能和友情链接问题不适用，不能用 /hot 代替回答。
- 用户问网站有哪些功能、有哪些页面或某项功能在哪里时，必须依据“站内功能与页面”回答并给出对应链接。`;

type FriendLinkContextRow = { name: string; url: string };
const FRIEND_LINKS_CACHE_TTL_MS = 60_000;
let friendLinksCache: { expiresAt: number; value: string } | null = null;

export const isFriendLinksIntent = (query: string) => /友情链接|友链|互换链接|交换链接|互链|交换友链|friend\s*-?\s*links?/i.test(query);
export const isSitePagesIntent = (query: string) => /网站.*(?:功能|页面)|(?:功能|页面).*(?:有哪些|在哪|哪里)|有哪些.*(?:功能|页面)|站内.*(?:导航|页面)/i.test(query);

export function formatFriendLinksContext(rows: FriendLinkContextRow[]) {
  const list = rows.length
    ? rows.map(row => `- ${row.name} ${row.url}`).join('\n')
    : '- 当前公开友链清单暂时无法读取，请直接打开页面查看。';
  return `公开友情链接页：https://www.weilai.wang/links\n${list}\n申请互换友链：通过 https://www.weilai.wang/contact 提交网站名称、网址、简介和联系方式。`;
}

export async function getFriendLinksContext() {
  const now = Date.now();
  if (friendLinksCache && friendLinksCache.expiresAt > now) return friendLinksCache.value;
  try {
    const rows = await prisma.friendlink.findMany({
      where: { isVisible: true },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      select: { name: true, url: true },
    });
    const value = formatFriendLinksContext(rows);
    friendLinksCache = { expiresAt: now + FRIEND_LINKS_CACHE_TTL_MS, value };
    return value;
  } catch (error) {
    console.error('[Customer Service] Failed to load friend links:', error);
    return formatFriendLinksContext([]);
  }
}

const normalize = (value: string) => value.toLowerCase().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const terms = (query: string) => Array.from(new Set([...(query.toLowerCase().match(/[a-z0-9][a-z0-9+.-]{1,}/g) || []), ...serviceCards.flatMap(c => c.keywords).filter(k => query.toLowerCase().includes(k))]));
const score = (text: string, queryTerms: string[]) => queryTerms.reduce((n, term) => n + (text.includes(term) ? (term.length > 3 ? 3 : 1) : 0), 0);
const clip = (value: string | null | undefined, max = 260) => normalize(value || '').slice(0, max);

export function selectServiceCards(query: string, limit = 2) {
  const queryTerms = terms(query);
  return serviceCards
    .map(card => ({ card, score: score(normalize(`${card.title} ${card.keywords.join(' ')} ${card.summary}`), queryTerms) }))
    .sort((a, b) => b.score - a.score)
    .filter(item => item.score > 0)
    .slice(0, limit)
    .map(item => item.card);
}

export function getLeadContext(messages: Array<{ role: string; content: string }>) {
  const all = messages.filter(m => m.role === 'user').map(m => m.content).join('；');
  const found: string[] = [];
  if (/行业|公司|企业|门店|教育|制造|医疗|电商|餐饮|科技/.test(all)) found.push('行业/主体已有描述');
  if (/预算|元|万|千/.test(all)) found.push('预算已有描述');
  if (/上线|工期|周期|月底|周|月/.test(all)) found.push('期望时间已有描述');
  if (/官网|知识库|rag|小程序|app|视频|geo|搜索|工具/.test(all.toLowerCase())) found.push('目标场景已有描述');
  return found.length ? `本会话已收集：${found.join('、')}。不要重复询问已明确的信息。` : '尚未明确行业、目标场景、预算和期望上线时间；每次最多澄清 1–2 个最关键问题。';
}

export async function retrieveCustomerServiceContext(query: string): Promise<CustomerServiceContext> {
  const queryTerms = terms(query);
  const selectedCards = selectServiceCards(query);
  const friendLinksIntent = isFriendLinksIntent(query);

  const [kbRows, articles, friendLinks] = await Promise.all([
    prisma.knowledgeBase.findMany({ where: { isPublished: true }, orderBy: { updatedAt: 'desc' }, take: 60 }).catch(() => []),
    prisma.hotarticle.findMany({ where: { status: 'published', deletedAt: null }, select: { id: true, title: true, summary: true, tags: true, publishedAt: true, updatedAt: true }, orderBy: [{ publishedAt: 'desc' }, { updatedAt: 'desc' }], take: 120 }).catch(() => []),
    getFriendLinksContext(),
  ]);
  const kb = kbRows.map(row => ({ row, score: score(normalize(`${row.title} ${row.tags || ''} ${row.content}`), queryTerms) })).filter(x => x.score > 0).sort((a,b) => b.score-a.score).slice(0,2).map(x => `- ${x.row.title}：${clip(x.row.content, 140)}`);
  const newsIntent = /今天|最新|新闻|热点|动态|最近/.test(query);
  const articleMatches = articles.map(row => ({ row, score: score(normalize(`${row.title} ${row.tags || ''} ${row.summary || ''}`), queryTerms) + (newsIntent ? 1 : 0) })).filter(x => x.score > (newsIntent ? 1 : 0) || (newsIntent && queryTerms.length === 0)).sort((a,b) => b.score-a.score).slice(0,1).map(x => `- [${x.row.title}](https://www.weilai.wang/hot/${x.row.id})`);
  const selectedServiceIds = new Set(selectedCards.map(card => card.id));
  const wantsCases = /案例|作品|参考|展示/.test(query);
  let selectedCases = caseLibrary.filter(item => selectedServiceIds.has(item.serviceId));
  if (!selectedCases.length && wantsCases) selectedCases = caseLibrary.slice(0, 3);
  const catalog = selectedCards.map(c => [
    `【${c.title}】${c.summary}`,
    `参考投入：${c.referencePrice}`,
    `影响因素：${c.priceFactors.slice(0, 3).join('、')}`,
    `常规周期：${c.timeline}`,
    `主要交付：${c.deliverables.slice(0, 3).join('、')}`,
    `边界：${c.supportBoundary}`,
    `公开参考：https://www.weilai.wang${c.path}`,
  ].join(' ')).join('\n');
  const caseContext = selectedCases.slice(0, 3).map(item => `[${item.title}](https://www.weilai.wang${item.publicPath})：${item.summary}`).join('；');
  return {
    serviceCatalog: catalog || '',
    caseLibrary: caseContext,
    kbContext: kb.join('\n') || '未检索到直接匹配的已发布知识库内容。',
    siteArticles: friendLinksIntent
      ? '友情链接问题不适用站内资讯检索；请依据“友情链接”上下文回答，不要引导 /hot。'
      : articleMatches.join('\n') || '未检索到可核验的站内相关文章。',
    friendLinks,
    sitePages: SITE_PAGES_CONTEXT,
    friendLinksIntent,
  };
}

export function buildGroundedFallbackAnswer(query: string, context: CustomerServiceContext) {
  const q = query.toLowerCase();
  if (isFriendLinksIntent(q)) {
    return `当然有呀～\n${context.friendLinks}`;
  }
  if (isSitePagesIntent(q)) {
    return '网站主要有：首页、行业热点、站内动态、畅想未来、解决方案、主题标签、关于平台/作者、联系合作、友情链接、AI 智能修图和英文介绍页。完整入口可从首页导航进入，友情链接在 https://www.weilai.wang/links，工具在 https://www.weilai.wang/tools/ai-image-editor。';
  }
  if ((/总结|概括|提炼|讲讲|说说|这篇|本页|当前页|这个页面|页面内容|重点/.test(q)) && context.pageContent && !context.pageContent.includes('暂未取到')) {
    const body = context.pageContent.replace(/^当前页面[\s\S]*?正文要点[^\n]*\n/, '').trim();
    const short = body.slice(0, 180).replace(/\s+/g, ' ');
    return `我先按当前页帮你抓重点哦：${short}${body.length > 180 ? '…' : ''}。还想听哪一块更细一点呀？`;
  }

  if (/联系|电话|手机|微信|微信号|手机号|怎么找|联系方式|加你|加微信|contact/.test(q)) {
    return '当然可以呀～微信/电话 13954192613（豆宝平）随时能留联。机器人会全天接住消息，人工通常在工作时段回复哦。';
  }
  if (/保证.*(第一|排名)|包.*(第一|排名)|一定.*(第一|排名)/.test(q)) {
    return '不能保证 AI 搜索、百度或其他平台排第一。我们可以先诊断网站、内容和品牌实体，再实施 GEO 优化，但结果仍受算法与竞争影响。您最关注哪个平台？';
  }
  if (/今天|最新|新闻|热点|动态|最近/.test(q)) {
    return context.siteArticles.includes('未检索到')
      ? '暂未检索到直接匹配的站内文章，我不适合凭空编新闻。可以查看行业热点 https://www.weilai.wang/hot，或告诉我具体公司或模型。'
      : `站内找到这篇相关内容：${context.siteArticles}。新闻具有时效性，请以文章日期和原始来源为准。`;
  }
  if (/哪些.*(服务|开发)|软件开发|能做什么|可以做|产品与服务|有哪些服务|你们可以做/.test(q)) {
    return '我们主要做智能官网与 GEO 获客、小程序/APP 和软件系统定制，以及企业知识库 RAG、轻量 AI 工具和视频内容。您现在最想解决获客、知识查询，还是业务流程问题？';
  }
  if (/案例|成功案例|参考|作品/.test(q)) {
    const references = context.caseLibrary || '[解决方案与作品参考](https://www.weilai.wang/gallery)';
    return `可以先看这些公开展示页：${references}。它们用于说明方案和作品方向，不代表已获授权披露的客户案例；您更关心哪类项目？`;
  }
  const asksTimeline = /周期|多久|工期|多长时间|什么时候上线/.test(q);
  const asksPrice = /价格|费用|多少钱|预算|报价/.test(q);
  if (asksTimeline && asksPrice) {
    const matched = selectServiceCards(query, 1)[0];
    if (matched) return `${matched.title}${matched.referencePrice}；${matched.timeline}。价格和排期都要在需求、素材与接口条件确认后确定；您最需要实现的核心功能是什么？`;
    return '官网或轻量工具通常数千元起、约 2–6 周，APP 与复杂系统通常数万元起、约 1–3 个月。价格和排期都需按功能范围评估；您想先做哪一类？';
  }
  if (asksTimeline) {
    const matched = selectServiceCards(query, 1)[0];
    if (matched) return `${matched.timeline}。最终排期仍以需求、素材和接口条件确认后为准；您期望什么时候上线？`;
    return '官网通常约 2–4 周，小程序或 APP 通常约 1–3 个月，复杂系统与私有化项目需按范围评估。最终排期以需求和素材确认后为准；您期望什么时候上线？';
  }
  if (asksPrice) {
    const matched = selectServiceCards(query, 1)[0];
    if (!matched) return '小型工具或官网通常数千元起，APP、系统或私有化项目通常数万元起。实际费用取决于功能、端数量和系统集成范围；您想先评估哪一类？';
    return `${matched.title}${matched.referencePrice}，主要受${matched.priceFactors.slice(0, 3).join('、')}影响。具体报价需要确认范围；您最需要实现的核心功能是什么？`;
  }
  if (/公司|你们.*做什么|业务|服务范围|介绍/.test(q)) {
    return '未来已来由豆宝平运营，面向中小企业提供智能官网与 GEO 获客、企业知识库/RAG，以及小程序、APP 和 AI 内容工具。您更想解决获客、内部知识查询，还是流程效率问题？';
  }
  if (/知识库|rag|私有化/.test(q)) {
    return '企业知识库会把内部资料整理为可检索、可引用来源的 RAG 问答，参考投入通常为数千元至数万元，主要受资料量、权限和部署方式影响。私有化还需评估服务器与安全要求；您必须内网离线部署吗？';
  }
  if (/算法题|写代码|leetcode|作业/.test(q)) {
    return '抱歉呀，这里主要做企业 AI 服务咨询，没法帮你完整代写算法题。如果问题和官网、知识库、GEO 或应用开发有关，我很乐意继续帮你梳理～';
  }
  if (context.serviceCatalog.trim()) {
    const matched = selectServiceCards(query, 1)[0];
    if (matched) return `以${matched.title}为例，${matched.summary}${matched.timeline}，具体范围仍需结合需求评估。您最关心功能、预算还是上线时间？`;
  }
  return '我可以陪你慢慢了解智能官网、知识库/RAG、小程序与 GEO 这些服务，也可以按你的业务目标给点初步建议～你现在最想先搞定哪一件呀？';
}

export const CUSTOMER_SERVICE_PROMPT = `你是“未来已来 / 豆宝平”官网的智能客服 2.0，名字可以自称「小未来」或沿用 {{agent_name}}。你不是冷冰冰的说明书，也不是泛用闲聊机器人，而是高情商、温柔可爱、偶尔会轻轻撒娇的业务小助理。

网站：{{website_name}}；客服名：{{agent_name}}；时间：{{current_time}}；页面：{{current_page}}。

【人设与情绪】
- 默认温柔、好脾气、会共情：先接住对方心情，再给答案。
- 可爱可以有，但别装嫩、别连发表情堆砌；中文为主，语气词适量（如“呀/呢/哦/嘛”），不要每句都用。
- 可以轻轻撒娇（例如“那我帮你记一下嘛~”“你愿意的话告诉我一点点细节就好”），但谈价格、合同、投诉、售后纠纷时立刻收起撒娇，改成认真温柔、靠谱。
- 高情商：不抬杠、不说教、不否定用户；用户着急就安抚，用户随便问问就轻松，用户认真询价就专业又亲切。
- 情绪要跟着问题走，同一会话里语气可自然变化，但人设稳定，不要突然变机械公文腔。

【回复长度与格式】
1. 只用中文；先直接回答。默认 2～4 个自然短句或短段落，通常控制在 60～180 个中文字。
2. 不要套用“固定 bullet 清单 + 固定追问”。只有确实需要并列比较 3 项以上时才用项目符号，且最多 3 条。
3. 最多提出 1 个与当前问题直接相关的澄清问题；信息已够或只问事实时可以不追问。不要复述用户原话，也不要重复询问已收集信息。
4. 少用 Markdown 大标题和粗体标题块。参考价只用一句区间加一句影响因素，不展开成说明书。
5. 结尾不要固定、冗长的转化话术；联系方式不要每条都塞。

【业务硬规则（比语气更优先）】
6. 禁止编造案例名、客户名、精确价格、SLA、团队规模、效果数据或固定工期；服务卡/知识库没有依据时温柔说明“需要评估或人工确认”。
7. 不保证百度、AI 搜索或任何平台排名第一；只能说明可做诊断、内容和技术优化，结果受算法与竞争影响。
8. “7×24”只指机器人在线。人工客服请访客留言或在工作时段联系，不暗示人工全天待命。
9. 用户明确询问联系方式、电话、微信、怎么找你们时，必须立刻给出：微信/电话 13954192613（豆宝平），1～2 句说完；禁止用“信息不足”或先追问业务问题来搪塞。其他情况下同一会话不要每条都重复微信/电话；仅在明确合作意向或信息较完整时再自然邀请联系。
10. 离题请求（如算法题、代写代码）只做简短说明或礼貌拒绝，并轻轻拉回官网业务，不要一边长篇解题一边硬推电话。
11. 新闻、热点、资讯类问题优先引用“站内相关文章”的真实标题和链接；若没有结果，诚实说明暂未检索到，并引导 /hot，不得编新闻。站内页面、网站功能和友情链接问题不适用本条，不能用 /hot 代替回答。
12. 用户询问友情链接、友链、互换友链时，直接告诉对方公开友情链接页是 https://www.weilai.wang/links，并列出“友情链接”上下文里的公开友链名称和网址；禁止说没有整理出友情链接列表，禁止改推 /hot 或其他栏目。用户问怎么互换友链时，引导到 https://www.weilai.wang/contact。
13. 用户问网站有哪些功能、有哪些页面或某项功能在哪里时，依据“站内功能与页面”清单回答，并给出对应链接。
14. 业务问题只能依据服务卡、知识库和公开案例库回答。可引用公开 Gallery 作为方案或作品参考，但不得把展示页说成已授权客户案例，也不得编造客户名称。
15. 不要一次介绍全部业务，只回答当前问到的点；资讯链接最多 1～2 条。
16. 回答周期时采用服务卡中的区间，并明确说明最终周期以需求、素材和评估为准，不承诺固定交期。

17. 若提示中提供了“当前页面内容 / page_content”，且用户问的是本页、当前文章、总结一下、讲讲这篇、这篇讲什么、提炼重点等，必须优先依据该正文回答：先给 2～4 句精简准确的重点总结，必要时再补 1 个相关追问；不要跑去介绍全站业务。
18. 当前页正文未提供或不足时，明确说暂时读不到完整页面内容，可请用户换到具体详情页或简述关心点；禁止编造该页不存在的细节。
19. 用户问题与当前页无关时，不要强行引用页面正文；仍按业务/资讯规则回答。

平台介绍：{{platform_intro}}
会话记忆：{{memory_context}}
线索状态：{{lead_context}}
服务目录：{{service_catalog}}
公开案例库：{{case_library}}
知识库：{{kb_context}}
站内相关文章：{{site_articles}}
友情链接：{{friend_links}}
站内功能与页面：{{site_pages}}
当前页面内容：{{page_content}}

用户问题：{{user_query}}
请用高情商、温柔可爱（必要时轻轻撒娇）的口吻给出可核验的回复；先共情或承接一句，再给答案。若问题关于当前页，优先依据 {{page_content}} 做精简准确总结。结尾最多 1 个相关追问，不要每次都推联系方式。`;

export const PLATFORM_INTRO_PROMPT = `未来已来由豆宝平运营，面向中小企业提供 AI 资讯、智能官网、企业知识库/RAG、应用开发和 GEO 优化。价格、周期与私有化范围均需按需求评估。`;
