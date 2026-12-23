
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ArticleCard from './ArticleCard';
import { Article } from '../types';
import { getArticleSuggestions } from '../services/geminiService';
import { Icon } from './Icon';

const INITIAL_ARTICLES: Article[] = [
  {
    id: '1',
    title: 'The Paradox of Choice in Digital Design',
    excerpt: 'Why having too many options might be killing your conversion rates and how to simplify user flows for better engagement.',
    author: { name: 'Sarah Miller', avatar: 'https://picsum.photos/id/64/100/100' },
    category: 'Design',
    publishDate: 'Oct 24, 2024',
    imageUrl: 'https://picsum.photos/id/1/600/400',
    readTime: '6 min'
  },
  {
    id: '2',
    title: 'Minimalism as a Productivity Superpower',
    excerpt: 'Deep work and focused attention are the currencies of the 21st century. Learn how to clear the noise.',
    author: { name: 'John Doe', avatar: 'https://picsum.photos/id/65/100/100' },
    category: 'Productivity',
    publishDate: 'Oct 23, 2024',
    readTime: '4 min'
  },
  {
    id: '3',
    title: 'Breaking the Grid: Organic Web Layouts',
    excerpt: 'How CSS Grid and Subgrid are finally allowing us to create layouts that feel like print media.',
    author: { name: 'Leo V.', avatar: 'https://picsum.photos/id/66/100/100' },
    category: 'Technology',
    publishDate: 'Oct 22, 2024',
    imageUrl: 'https://picsum.photos/id/2/600/400',
    readTime: '8 min'
  },
  {
    id: '4',
    title: 'The Future of AI is Multimodal',
    excerpt: 'A deep dive into how audio, video, and text models are merging into a single cognitive unit.',
    author: { name: 'Dr. Emily Watson', avatar: 'https://picsum.photos/id/67/100/100' },
    category: 'AI',
    publishDate: 'Oct 21, 2024',
    readTime: '12 min'
  }
];

const RECOMMENDATIONS = [
  { id: 'r1', title: 'Why 2025 will be the year of Edge Computing', category: 'Tech' },
  { id: 'r2', title: 'The hidden cost of technical debt in startups', category: 'Business' },
  { id: 'r3', title: 'Mastering the art of CSS shaders', category: 'Design' },
];

const TRENDING = [
  { id: 't1', title: 'SpaceX: The road to Mars becomes clearer', views: '1.2M', rank: 1 },
  { id: 't2', title: 'React 19: Everything you need to know', views: '850K', rank: 2 },
  { id: 't3', title: 'Building sustainable cities from scratch', views: '620K', rank: 3 },
  { id: 't4', title: 'The new era of personal automation', views: '410K', rank: 4 },
];

const ArticleList: React.FC = () => {
  const [articles, setArticles] = useState<Article[]>(INITIAL_ARTICLES);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const observerTarget = useRef<HTMLDivElement>(null);

  const loadMoreArticles = useCallback(async () => {
    if (isLoading || !hasMore) return;
    setIsLoading(true);

    const topics = ['Future Tech', 'Design Systems', 'AI News', 'Digital Ethics'];
    const randomTopic = topics[Math.floor(Math.random() * topics.length)];
    const suggestions = await getArticleSuggestions(randomTopic);

    if (suggestions && suggestions.length > 0) {
      const newArticles: Article[] = suggestions.map((s: any, idx: number) => ({
        id: `dynamic-${Date.now()}-${idx}`,
        title: s.title,
        excerpt: s.excerpt,
        category: s.category,
        author: { 
          name: 'Insight AI', 
          avatar: `https://picsum.photos/id/${80 + Math.floor(Math.random() * 20)}/100/100` 
        },
        publishDate: 'Just now',
        readTime: s.readTime,
        imageUrl: Math.random() > 0.4 ? `https://picsum.photos/id/${30 + Math.floor(Math.random() * 40)}/800/600` : undefined
      }));

      setArticles(prev => [...prev, ...newArticles]);
      if (articles.length > 30) setHasMore(false);
    } else {
      setHasMore(false);
    }

    setIsLoading(false);
  }, [isLoading, hasMore, articles.length]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) loadMoreArticles();
      },
      { threshold: 1.0, rootMargin: '200px' }
    );
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [loadMoreArticles]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start relative">
      
      {/* 主内容列 */}
      <div className="lg:col-span-8 flex flex-col gap-12">
        <div className="flex items-center justify-between border-b border-slate-100 pb-8">
          <div className="flex items-center gap-4">
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter">Your Feed</h2>
            <div className="h-2 w-10 bg-indigo-600 rounded-full"></div>
          </div>
          <div className="flex gap-3">
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-100 rounded-xl text-xs font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 hover:border-indigo-100 transition-all">
              <Icon name="Menu" className="w-3.5 h-3.5" />
              Latest
            </button>
          </div>
        </div>

        {/* 文章列表 */}
        <div className="flex flex-col gap-12">
          {articles.map((article) => (
            <div key={article.id} className="w-full">
              <ArticleCard article={article} />
            </div>
          ))}
        </div>

        {/* 加载点 */}
        <div ref={observerTarget} className="py-20 flex flex-col items-center justify-center gap-4">
          {isLoading ? (
            <div className="flex flex-col items-center gap-4">
              <div className="flex gap-2">
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Syncing Intelligence</p>
            </div>
          ) : !hasMore && (
             <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-300">End of knowledge stream</p>
          )}
        </div>
      </div>

      {/* 侧边栏：吸顶、迷你、精致 */}
      <aside className="hidden lg:flex lg:col-span-4 flex-col gap-6 sticky top-[100px] self-start z-30">
        
        {/* 容器 1：Pick of Day */}
        <section className="bg-white rounded-[2rem] border border-slate-100 p-6 shadow-sm hover:shadow-xl hover:shadow-slate-200/40 transition-all duration-500 group">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em] opacity-40">Editor's Picks</h3>
            <div className="p-1.5 bg-indigo-50 rounded-lg text-indigo-600">
              <Icon name="Compass" className="w-3.5 h-3.5" />
            </div>
          </div>
          
          <div className="space-y-4">
            {RECOMMENDATIONS.map((item) => (
              <div key={item.id} className="group/item cursor-pointer">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-1 h-[1px] bg-indigo-300"></span>
                  <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">{item.category}</p>
                </div>
                <h4 className="text-[13px] font-bold text-slate-700 leading-snug group-hover/item:text-indigo-600 transition-colors line-clamp-2">
                  {item.title}
                </h4>
              </div>
            ))}
          </div>

          <button className="w-full mt-8 py-3 rounded-2xl bg-slate-50 text-slate-900 text-[10px] font-black uppercase tracking-widest border border-slate-100 hover:bg-indigo-600 hover:text-white transition-all shadow-sm">
            Discover
          </button>
        </section>

        {/* 容器 2：Trending - 背景颜色已淡化 (bg-white + border) */}
        <section className="bg-white rounded-[2.2rem] p-6 border border-slate-100 shadow-xl shadow-slate-200/30 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl opacity-50 group-hover:opacity-100 transition-opacity"></div>
          
          <div className="flex items-center justify-between mb-6 relative z-10">
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Trending Now</h3>
            <div className="text-indigo-500">
              <Icon name="TrendingUp" className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-5 relative z-10">
            {TRENDING.map((item) => (
              <div key={item.id} className="flex items-center gap-4 group/trend cursor-pointer">
                <span className="text-2xl font-black text-slate-100 group-hover/trend:text-indigo-100 transition-colors min-w-[32px]">
                  {item.rank}
                </span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-[13px] font-bold text-slate-600 line-clamp-2 leading-tight group-hover/trend:text-indigo-600 transition-colors">
                    {item.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="w-1 h-1 rounded-full bg-slate-200 group-hover/trend:bg-indigo-400"></div>
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{item.views} readers</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 pt-5 border-t border-slate-50 relative z-10 flex items-center justify-between">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Global Pulse</span>
            <div className="flex -space-x-1.5">
              {[1, 2, 3].map(i => (
                <div key={i} className="w-4.5 h-4.5 rounded-full border-2 border-white bg-slate-100 overflow-hidden">
                  <img src={`https://picsum.photos/id/${70+i}/20/20`} alt="reader" />
                </div>
              ))}
            </div>
          </div>
        </section>
      </aside>
    </div>
  );
};

export default ArticleList;
