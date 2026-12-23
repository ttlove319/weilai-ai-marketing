
export interface Article {
  id: string;
  title: string;
  excerpt: string;
  author: {
    name: string;
    avatar: string;
  };
  category: string;
  publishDate: string;
  publishDateRaw?: string;
  imageUrl?: string;
  images?: string[];
  videoUrl?: string;
  readTime: string;
  views: number;
  link?: string;
  isSticky?: boolean;
}

export interface BannerItem {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  link: string;
}

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  active?: boolean;
}
