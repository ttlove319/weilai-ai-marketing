
import { Article, Category, SinglePage } from './types';

export const CATEGORIES: Category[] = [
  { 
    id: 'hot', 
    name: '热点', 
    subCategories: [] 
  },
  { 
    id: 'updates', 
    name: '动态',
    subCategories: []
  },
  { 
    id: 'thoughts', 
    name: '畅想',
    subCategories: []
  }
];

export const ARTICLES: Article[] = [
  // 热点 (Hotspot)
  {
    id: '1',
    title: 'AGI 倒计时：GPT-5 预览版发布的深度解读',
    author: 'TechCrunch',
    views: 154200,
    content: 'OpenAI 刚刚发布的 GPT-5 预览版展示了惊人的推理能力。不仅仅是语言处理，它在数学证明、科学假设生成以及长程规划任务上都展现出了类人的智能水平。本文将深入剖析其技术架构的改进，以及这对未来一年AI行业的深远影响。我们是否真的站在了通用人工智能的门槛上？',
    cover: 'https://picsum.photos/seed/gpt5/800/600',
    category: 'hot',
    isPinned: true,
    date: '2小时前'
  },
  {
    id: '2',
    title: '全球气候峰会达成新共识：碳中和路线图确立',
    author: 'BBC News',
    views: 89000,
    content: '经过两周的激烈谈判，全球主要经济体终于在日内瓦达成了一致。新的《气候行动协定》明确了各国在2035年前的减排目标，并设立了万亿美元级别的绿色转型基金。这对能源行业意味着什么？普通人的生活又将迎来哪些改变？',
    cover: '/placeholder.svg',
    category: 'hot',
    date: '5小时前'
  },

  // 动态 (Updates/Dynamics)
  {
    id: '3',
    title: 'Neural Sync 4.2 版本更新日志：沉浸式阅读体验',
    author: '官方团队',
    views: 45000,
    content: '我们在最新版本中重构了阅读器核心引擎。新的排版算法支持了动态连字和微调的字间距，为您带来如纸质书般的阅读质感。同时，新增的“深度专注模式”可以屏蔽一切干扰，让您完全沉浸在知识的海洋中。',
    cover: 'https://picsum.photos/seed/update42/800/600',
    category: 'updates',
    isPinned: true,
    date: '刚刚'
  },
  {
    id: '4',
    title: '社区创作者激励计划启动：让价值被看见',
    author: '运营中心',
    views: 32000,
    content: '为了鼓励更多优质内容的诞生，我们正式启动“星火计划”。无论你是科技极客、人文观察者还是艺术创作者，只要你的内容足够独特和深刻，就有机会获得官方流量扶持和现金奖励。',
    cover: 'https://picsum.photos/seed/creator/800/600',
    category: 'updates',
    date: '1天前'
  },

  // 畅想 (Vision/Thoughts)
  {
    id: '5',
    title: '火星殖民的伦理困境：当我们成为多行星物种',
    author: 'Carl Sagan Institute',
    views: 28000,
    content: 'SpaceX的星舰已经成功入轨，火星似乎触手可及。但除了技术挑战，我们是否准备好了面对新的社会形态？在地球之外建立文明，我们该沿用地球的法律，还是创造新的契约？这是一个关于人类未来的终极思想实验。',
    cover: 'https://picsum.photos/seed/mars/800/600',
    category: 'thoughts',
    date: '3天前'
  },
  {
    id: '6',
    title: '数字永生：如果意识可以上传，死亡还有意义吗？',
    author: 'Black Mirror',
    views: 56000,
    content: '脑机接口技术的突破让我们看到了意识数字化的可能性。如果我们的记忆和人格可以备份在云端，肉体的消亡是否就不再是终点？但这同时也带来了关于自我认同、隐私和存在本质的深刻哲学拷问。',
    cover: '/placeholder.svg',
    category: 'thoughts',
    date: '1周前'
  }
];

export const SINGLE_PAGES: SinglePage[] = [
  {
    id: 'about',
    title: '关于我们',
    description: '探索 AI Explorer 的核心价值与愿景',
    icon: 'fa-rocket',
    color: 'from-blue-600 to-indigo-700',
    subPages: [
      { id: 'team', title: '核心团队介绍' },
      { id: 'vision', title: '我们的愿景与使命' },
      { id: 'culture', title: '企业文化' }
    ]
  },
  {
    id: 'help',
    title: '帮助中心',
    description: '解决您在使用过程中的所有疑惑',
    icon: 'fa-circle-question',
    color: 'from-purple-600 to-pink-700',
    subPages: [
      { id: 'faq', title: '常见问题 FAQ' },
      { id: 'feedback', title: '意见与反馈' },
      { id: 'guide', title: '新手操作指南' }
    ]
  },
  {
    id: 'legal',
    title: '法律条款',
    description: '保障您的隐私与使用权益',
    icon: 'fa-shield-halved',
    color: 'from-emerald-600 to-teal-700',
    subPages: [
      { id: 'privacy', title: '隐私政策声明' },
      { id: 'terms', title: '用户使用协议' },
      { id: 'cookie', title: 'Cookie 政策' }
    ]
  },
  {
    id: 'contact',
    title: '联系我们',
    description: '随时随地与我们取得联系',
    icon: 'fa-paper-plane',
    color: 'from-amber-500 to-orange-600',
    subPages: [
      { id: 'support', title: '在线客服支持' },
      { id: 'business', title: '商务合作洽谈' },
      { id: 'join', title: '加入我们' }
    ]
  }
];
