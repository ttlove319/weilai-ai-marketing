'use client';

import React from 'react';
import Banner from './Banner';
import ArticleList from './ArticleList';
import { PublicSettingsData, NavigationItem } from '../../types';
import ModernLayout from './ModernLayout';
import ModernSearch from './ModernSearch';
import ProductGallery from './ProductGallery';
import type { HomeBannerItem } from '../../types/banner';

interface ModernHomeProps {
  navigation: NavigationItem[];
  settings: PublicSettingsData;
  tags?: string[];
  initialQuery?: string;
  initialArticles?: any[];
  initialRecommendations?: any[];
  initialTrending?: any[];
  initialBanners?: HomeBannerItem[];
  initialGalleryStories?: any[];
}

const ModernHome: React.FC<ModernHomeProps> = ({ 
  navigation, 
  settings, 
  tags = [], 
  initialQuery = '',
  initialArticles = [],
  initialRecommendations = [],
  initialTrending = [],
  initialBanners = [],
  initialGalleryStories = []
}) => {
  const searchQuery = initialQuery.trim();
  const isSearchResult = searchQuery.length > 0;

  return (
    <ModernLayout
        navigation={navigation}
        settings={settings}
        tags={tags}
        className="home-page-shell bg-[#02103d] text-white md:bg-transparent"
        headerContent={
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
            <div className="hidden md:block w-full max-w-[320px] ml-auto lg:w-auto lg:max-w-none lg:ml-0 lg:col-start-10 lg:col-span-3 pointer-events-auto">
              <ModernSearch 
                initialValue={initialQuery} 
              />
            </div>
          </div>
        }
        topContent={isSearchResult ? undefined : (isSidebarCollapsed) => (
            <section className="relative w-full overflow-hidden md:h-[510px] md:overflow-visible">
              <div className="w-full md:fixed md:inset-x-0 md:top-0 md:z-10">
                <Banner isSidebarCollapsed={isSidebarCollapsed} initialItems={initialBanners} showGalleryTitle={initialGalleryStories.length > 0} />
              </div>
            </section>
        )}
    >
      <main className={`home-content-surface w-full bg-[#02103d] px-4 pt-6 pb-10 md:pb-0 ${isSearchResult ? 'md:bg-[#02103d]' : 'md:bg-transparent'}`}>
        <h1 className="sr-only">{isSearchResult ? `站内搜索：${searchQuery}` : '未来已来 AI 门户：人工智能资讯、技术洞察与应用实践'}</h1>
        <div className="md:hidden mb-8">
          <ModernSearch
            initialValue={initialQuery}
          />
        </div>
        {!isSearchResult && initialGalleryStories.length > 0 && (
          <section className="mb-10 md:mb-0" aria-labelledby="service-gallery-title-desktop service-gallery-title-mobile">
            <div className="mb-4 flex items-end justify-between gap-4 border-b border-white/10 pb-4 md:hidden">
              <div>
                <p className="mb-1 text-xs font-black uppercase tracking-[0.24em] text-cyan-300">从洞察到实践</p>
                <h2 id="service-gallery-title-mobile" className="text-2xl font-black tracking-tight text-white">服务与案例</h2>
              </div>
              <a href="/contact" className="text-sm font-bold text-cyan-200 transition-colors hover:text-white">合作咨询 →</a>
            </div>
            <ProductGallery initialItems={initialGalleryStories} />
          </section>
        )}
        <div className={`home-article-surface -mx-4 px-4 md:bg-[#02103d] md:pb-16 ${!isSearchResult && initialGalleryStories.length > 0 ? 'md:pt-10' : ''}`}>
          <ArticleList
            searchQuery={searchQuery} 
            settings={settings}
            initialArticles={initialArticles}
            initialRecommendations={initialRecommendations}
            initialTrending={initialTrending}
          />
        </div>
      </main>
    </ModernLayout>
  );
};

export default ModernHome;
