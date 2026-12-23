
export enum ViewType {
  HOME = 'HOME',
  ARTICLES = 'ARTICLES',
  READER = 'READER',
  SINGLE_PAGE = 'SINGLE_PAGE',
  PROFILE = 'PROFILE',
  AI_CHAT = 'AI_CHAT',
  AI_TOOL_VIDEO_EXTRACT = 'AI_TOOL_VIDEO_EXTRACT',
  AI_TOOL_VIDEO_TO_TEXT = 'AI_TOOL_VIDEO_TO_TEXT',
  NOTIFICATIONS = 'NOTIFICATIONS'
}

export interface Article {
  id: number | string;
  title: string;
  author: string;
  views?: number;
  content: string;
  cover?: string;
  category: string;
  categoryId?: string;
  authorAvatar?: string;
  audioUrl?: string;
  summary?: string;
  sourceUrl?: string;
  tags?: string;
  date?: string;
  publishedAt?: string;
  createdAt?: string;
  isPinned?: boolean;
  isSticky?: boolean; // Compatible with backend
  isTop?: boolean; // UI logic
  status?: string;
}

export interface Category {
  id: string;
  name: string;
  subCategories?: Category[];
}

export interface SinglePage {
  id: string;
  title: string;
  slug?: string;
  content?: string;
  description?: string;
  icon?: string;
  color?: string;
  subPages?: SinglePage[];
  features?: any;
}

export interface User {
  id: number;
  username: string;
  nickname?: string;
  avatar?: string;
  role: string;
  level: number;
  points: number;
  email?: string;
  status?: string;
}

export interface AuthResponse {
  user: User;
  token?: string;
  stats?: {
    todayRead?: number;
    totalCreated?: number;
    rank?: string;
    level?: string;
  };
}

export interface Notification {
  id: number;
  type: string;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface MenuItem {
  name: string;
  icon: string;
  color: string;
  count?: number;
  value?: string;
}

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  action?: string | null;
}

export interface ChatResponse {
  text: string;
  conversationId: string;
  messageId: string;
  action: string | null;
  status?: string;
}
