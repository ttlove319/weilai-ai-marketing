
import React from 'react';
import { BannerItem, NavItem } from './types';

export const BANNER_ITEMS: BannerItem[] = [
  {
    id: '1',
    image: 'https://picsum.photos/id/1015/1600/600',
    title: 'Exploring the Future of Web Design',
    subtitle: 'How AI and Minimalism are reshaping the digital landscape in 2025.',
    link: '#explore'
  },
  {
    id: '2',
    image: 'https://picsum.photos/id/1016/1600/600',
    title: 'Sustainable Living in Urban Spaces',
    subtitle: 'Small changes that make a big impact on your local environment.',
    link: '#sustainability'
  },
  {
    id: '3',
    image: 'https://picsum.photos/id/1018/1600/600',
    title: 'The Rise of Knowledge Management',
    subtitle: 'Building a second brain with modern digital tools for teams.',
    link: '#pkm'
  },
  {
    id: '4',
    image: 'https://picsum.photos/id/1019/1600/600',
    title: 'Quantum Computing Unleashed',
    subtitle: 'Understanding the next leap in computational power and security.',
    link: '#quantum'
  },
  {
    id: '5',
    image: 'https://picsum.photos/id/1020/1600/600',
    title: 'Global Connectivity Trends',
    subtitle: 'Connecting the next billion users through satellite and 6G tech.',
    link: '#connectivity'
  }
];

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home Feed', icon: 'Home' },
  { id: 'trending', label: 'Trending', icon: 'TrendingUp' },
  { id: 'explore', label: 'Explore Topics', icon: 'Compass' },
  { id: 'saved', label: 'Reading List', icon: 'Bookmark' },
  { id: 'history', label: 'History', icon: 'Clock' },
];

export const CATEGORIES = ['Technology', 'Design', 'Lifestyle', 'Productivity', 'Culture'];
