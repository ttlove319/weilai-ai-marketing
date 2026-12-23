
export interface SocialLink {
  platform: string;
  url: string;
  icon: string;
}

export interface HeroSection {
  greeting: string;
  name: string;
  titles: string[];
  description: string;
  socials: SocialLink[];
  actionText: string;
}

export interface AboutCard {
  icon: string;
  title: string;
  description: string;
}

export interface AboutSection {
  title: string;
  description: string;
  details: string[];
  imageUrl: string;
  cards: AboutCard[];
}

export interface SkillItem {
  name: string;
  percentage: number;
}

export interface SkillCategory {
  category: string;
  items: SkillItem[];
}

export interface StatItem {
  value: string;
  label: string;
}

export interface SkillsSection {
  title: string;
  categories: SkillCategory[];
  stats: StatItem[];
}

export interface ProjectItem {
  title: string;
  description: string;
  tags: string[];
  imageUrl: string;
  link?: string;
}

export interface ProjectsSection {
  title: string;
  subtitle: string;
  items: ProjectItem[];
}

export interface AuthorData {
  hero: HeroSection;
  about: AboutSection;
  skills: SkillsSection;
  projects: ProjectsSection;
}

export const defaultAuthorData: AuthorData = {
  hero: {
    greeting: "你好，我是",
    name: "Alex Chen",
    titles: ["全栈开发者", "创意设计师", "技术爱好者"],
    description: "我致力于创建令人惊叹的数字体验，将创意转化为现实",
    socials: [
      { platform: "Github", url: "#", icon: "Github" },
      { platform: "LinkedIn", url: "#", icon: "Linkedin" },
      { platform: "Email", url: "mailto:hello@example.com", icon: "Mail" }
    ],
    actionText: "探索我的作品"
  },
  about: {
    title: "关于我",
    description: "我是一名充满激情的全栈开发者，专注于创建美观且功能强大的网页应用。拥有超过5年的开发经验，我擅长将复杂的问题转化为简单优雅的解决方案。",
    details: [
      "我的技术栈涵盖前端和后端开发，从React到Node.js，从设计到部署，我能够独立完成整个项目的开发流程。我相信好的代码不仅要运行良好，还要易于维护和扩展。"
    ],
    imageUrl: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?ixlib=rb-4.0.3&auto=format&fit=crop&w=1472&q=80",
    cards: [
      { icon: "Code", title: "代码工艺", description: "编写简洁、可维护的代码是我的追求" },
      { icon: "Palette", title: "设计思维", description: "注重用户体验和视觉美感" },
      { icon: "Rocket", title: "持续创新", description: "不断学习新技术，挑战自我" },
      { icon: "Heart", title: "热爱编程", description: "把编程当作艺术创作" }
    ]
  },
  skills: {
    title: "技能专长",
    categories: [
      {
        category: "AI领域",
        items: [
          { name: "ChatGPT", percentage: 95 },
          { name: "Suno AI", percentage: 90 },
          { name: "Sora", percentage: 85 },
          { name: "Google AI Studio", percentage: 88 },
          { name: "即梦", percentage: 85 },
          { name: "AI文生图", percentage: 92 },
          { name: "AI视频", percentage: 88 },
          { name: "AI音乐", percentage: 90 },
          { name: "AI编程", percentage: 95 },
          { name: "其他...", percentage: 80 }
        ]
      },
      {
        category: "擅长软件",
        items: [
          { name: "Trae", percentage: 95 },
          { name: "Photoshop", percentage: 85 },
          { name: "AE", percentage: 80 },
          { name: "Xmind", percentage: 90 },
          { name: "Mockplus", percentage: 85 },
          { name: "墨刀", percentage: 85 },
          { name: "剪映", percentage: 92 },
          { name: "稿定", percentage: 88 },
          { name: "飞书", percentage: 90 },
          { name: "魔音工坊", percentage: 85 },
          { name: "其他...", percentage: 80 }
        ]
      },
      {
        category: "技能/产品/经验",
        items: [
          { name: "短视频", percentage: 90 },
          { name: "宣传片", percentage: 85 },
          { name: "配音", percentage: 88 },
          { name: "网站建设", percentage: 95 },
          { name: "微信公众号", percentage: 92 },
          { name: "小程序", percentage: 90 },
          { name: "APP", percentage: 85 },
          { name: "分销系统", percentage: 88 },
          { name: "商城系统", percentage: 90 },
          { name: "直销系统", percentage: 85 },
          { name: "网课系统", percentage: 88 },
          { name: "公域", percentage: 85 },
          { name: "私域", percentage: 90 },
          { name: "其他系统开发...", percentage: 85 }
        ]
      }
    ],
    stats: [
      { value: "5+", label: "年经验" },
      { value: "50+", label: "完成项目" },
      { value: "30+", label: "满意客户" },
      { value: "100%", label: "热情投入" }
    ]
  },
  projects: {
    title: "精选项目",
    subtitle: "这里展示了我最近完成的一些项目，每个项目都凝聚了我对技术和设计的热爱",
    items: [
      {
        title: "AI 智能助手平台",
        description: "基于机器学习的智能对话系统，支持多语言和上下文理解",
        tags: ["React", "Python", "TensorFlow"],
        imageUrl: "https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        link: "#"
      },
      {
        title: "电商管理系统",
        description: "功能完整的电商后台管理系统，包含订单、库存、用户管理",
        tags: ["Next.js", "Node.js", "PostgreSQL"],
        imageUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        link: "#"
      },
      {
        title: "实时协作白板",
        description: "支持多人实时协作的在线白板工具，适合远程团队使用",
        tags: ["React", "WebSocket", "Canvas"],
        imageUrl: "https://images.unsplash.com/photo-1531403009284-440f080d1e12?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        link: "#"
      }
    ]
  }
};
