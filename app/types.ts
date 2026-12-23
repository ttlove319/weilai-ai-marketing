export interface HeroData {
  title: string;
  subtitle: string;
}

export interface HomeData {
  paragraphs: string[];
}

export interface NavigationItem {
  id: number;
  label: string;
  href: string;
  order: number;
  position: string;
  banner?: string | null;
  parentId?: number | null;
  isSystem?: boolean;
  children?: NavigationItem[];
}

export interface IntroData {
  paragraphs: string[];
  name?: string;
  avatar?: string;
}

export interface UpdateItem {
  id?: number;
  date: string;
  title?: string | null;
  content: string;
  body?: string | null;
  type: string;
  isSticky?: boolean;
  tags?: string | null;
  videoUrl?: string | null;
}

export interface ThoughtItem {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  coverImage: string | null;
  date: string;
  tags?: string | null;
}

export interface SkillsData {
  frontend: string[];
  backend: string[];
}

export interface ContactData {
  email: string;
  github: string;
  githubLink: string;
  qrCode?: string;
}

export interface ContentData {
  hero: HeroData;
  home: HomeData;
  intro: IntroData;
  updates: UpdateItem[];
  thoughts?: ThoughtItem[];
  skills: SkillsData;
  contact: ContactData;
}

export interface DoubaoSettings {
  apiKey?: string;
  apiSecret?: string;
  appId?: string;
  voiceId?: string;
  wsUrl?: string;
  useMock?: boolean;
  ttsMode?: 'browser' | 'standard' | 'realtime';
}

export interface BackgroundItem {
  id: string;
  url: string;
  type: 'image' | 'video';
  duration?: number;
}

export interface HomeBackgroundConfig {
  enabled: boolean;
  type: 'image' | 'video' | 'html';
  url?: string;
  htmlContent?: string;
}

export interface BackgroundConfig {
  type: 'image' | 'video' | 'html';
  items: BackgroundItem[];
  htmlContent?: string;
  interval?: number;
  effect?: 'fade' | 'slide';
  homePage?: HomeBackgroundConfig;
}

export interface DeepseekSettings {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
}

export interface VolcanoEngineSettings {
  accessKeyId?: string;
  secretAccessKey?: string;
}

export interface PodcastSettings {
  appId?: string;
  accessToken?: string;
  secretKey?: string;
  cluster?: string;
  resourceId?: string;
  appKey?: string;
  wsUrl?: string;
  voice?: string;
}

export interface SeoSettings {
  baiduToken?: string;
  bingToken?: string;
  googleToken?: string;
}

export interface SettingsData {
  siteName: string;
  siteUrl?: string;
  siteDomain?: string;
  siteDescription: string;
  siteKeywords: string;
  author: string;
  icp?: string;
  footerText?: string;
  logo?: string;
  ogImage?: string;
  doubao?: DoubaoSettings;
  deepseek?: DeepseekSettings;
  arkChat?: { apiKey?: string; model?: string; baseUrl?: string };
  streamingAsr?: { appId?: string; accessToken?: string; secretKey?: string; apiKey?: string; resourceId?: string };
  volcanoEngine?: VolcanoEngineSettings;
  podcast?: PodcastSettings;
  wechatMiniProgram?: { appId?: string; appSecret?: string };
  csWelcomeMessage?: string;
  csProactiveWelcome?: ProactiveWelcomeConfig;
  csCozeApiKey?: string;
  csCozeBotId?: string;
  csAgentName?: string;
  csChatRetentionDays?: number;
  backgroundConfig?: BackgroundConfig;
  aiPrefix?: string;
  aiHints?: string;
  handFlowEnabled?: boolean;
  privacyPolicy?: string;
  seo?: SeoSettings;

  // Flat settings for backward compatibility or ease of use
  doubaoApiKey?: string;
  doubaoAppId?: string;
  doubaoApiSecret?: string;
  doubaoWsUrl?: string;
  deepseekApiKey?: string;
  deepseekBaseUrl?: string;
  deepseekModel?: string;
}

export interface ProactiveWelcomeQuote { id: string; short: string; expansion: string; enabled: boolean; order: number }
export interface ProactiveWelcomeMusicTrack { id: string; name: string; url: string; enabled: boolean; order: number }
export interface ProactiveWelcomeConfig {
  enabled: boolean; cooldownHours: number; autoPlay: boolean; welcomeText: string; closingText: string;
  quotes: ProactiveWelcomeQuote[]; musicUrl: string; musicTracks: ProactiveWelcomeMusicTrack[]; removedPresetMusicIds: string[]; musicVolume: number; voiceVolume: number;
  scope: 'all' | 'home'; voice: 'zh_female_wanwanxiaohe_moon_bigtts'; cacheVersion: number;
  autoGenerateQuotes: boolean; generationThreshold: number; generateWhenAllHeard: boolean;
  generationRuleTemplate: string; autoEnableGeneratedQuotes: boolean;
  welcomePromptTemplateId: string; closingPromptTemplateId: string;
}

export type PublicSettingsData = Pick<SettingsData,
  | 'siteName'
  | 'siteUrl'
  | 'siteDomain'
  | 'siteDescription'
  | 'siteKeywords'
  | 'author'
  | 'icp'
  | 'footerText'
  | 'logo'
  | 'ogImage'
  | 'backgroundConfig'
  | 'handFlowEnabled'
>;
