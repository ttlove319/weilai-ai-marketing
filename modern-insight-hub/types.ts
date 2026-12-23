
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
  imageUrl?: string;
  readTime: string;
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
