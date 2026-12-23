
import React from 'react';
import { Article } from '../types';
import { Icon } from './Icon';

interface ArticleCardProps {
  article: Article;
}

const ArticleCard: React.FC<ArticleCardProps> = ({ article }) => {
  const hasImage = !!article.imageUrl;

  return (
    <article className={`group bg-white rounded-[2rem] border border-slate-100 overflow-hidden hover:shadow-2xl hover:shadow-slate-200/40 hover:-translate-y-1 transition-all duration-500 flex flex-col md:flex-row h-full min-h-[200px] ${
      !hasImage ? 'bg-gradient-to-br from-white to-slate-50' : ''
    }`}>
      
      {/* 内容区域 - 占据主要空间 */}
      <div className="p-7 md:p-8 flex flex-col flex-1 min-w-0">
        <div className="mb-3">
          <span className="px-2.5 py-1 bg-indigo-50 rounded-lg text-[9px] font-black uppercase tracking-widest text-indigo-600">
            {article.category}
          </span>
        </div>
        
        <h3 className="text-xl md:text-2xl font-black text-slate-900 mb-3 group-hover:text-indigo-600 transition-colors line-clamp-2 leading-[1.2] tracking-tight">
          {article.title}
        </h3>
        
        <p className="text-slate-500 text-sm mb-6 line-clamp-2 leading-relaxed max-w-xl">
          {article.excerpt}
        </p>

        <div className="mt-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img 
                src={article.author.avatar} 
                alt={article.author.name} 
                className="w-8 h-8 rounded-full border-2 border-white shadow-sm"
              />
              <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 border-2 border-white rounded-full"></div>
            </div>
            <div className="text-[10px]">
              <p className="font-bold text-slate-800 tracking-tight">{article.author.name}</p>
              <p className="text-slate-400 font-medium">{article.publishDate}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
             <div className="hidden sm:flex items-center gap-1.5 text-[9px] text-slate-400 font-black uppercase tracking-widest">
              <Icon name="Clock" className="w-3 h-3" />
              {article.readTime}
            </div>
            <button className="p-1.5 rounded-full bg-slate-50 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all">
               <Icon name="MoreVertical" className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 图片区域 - 尺寸已减小 (w-full md:w-[200px] lg:w-[240px]) */}
      {hasImage && (
        <div className="relative w-full md:w-[200px] lg:w-[240px] h-48 md:h-auto overflow-hidden">
          <img 
            src={article.imageUrl} 
            alt={article.title} 
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
          {/* 覆盖一层淡淡的渐变，使左右过渡更平滑 */}
          <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-white/5 pointer-events-none" />
          
          <div className="absolute top-4 right-4">
            <button className="w-8 h-8 bg-white/90 backdrop-blur-md rounded-full flex items-center justify-center text-slate-900 shadow-lg hover:scale-110 transition-transform">
              <Icon name="Bookmark" className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </article>
  );
};

export default ArticleCard;
