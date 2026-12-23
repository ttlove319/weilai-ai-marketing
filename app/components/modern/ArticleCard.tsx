
import React, { useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icon';
import { Article } from './types';
import { motion, useReducedMotion } from 'framer-motion';
import { isPublishedToday } from '../../lib/is-published-today';

interface ArticleCardProps {
  article: Article;
  highlight?: string;
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  fallbackAvatar?: string;
  showTodayTag?: boolean;
}

const ArticleCard: React.FC<ArticleCardProps> = ({ article, highlight, onClick, fallbackAvatar, showTodayTag = false }) => {
  const hasImage = !!article.imageUrl || !!article.videoUrl;
  const images = article.images || [];
  const showGallery = images.length >= 3;
  const reduceMotion = useReducedMotion();
  const avatarSrc = article.author.avatar?.trim() || fallbackAvatar?.trim();
  const avatarInitial = article.author.name?.trim().slice(0, 1) || '未';
  const [avatarFailed, setAvatarFailed] = useState(false);
  const displayAvatar = avatarFailed ? undefined : avatarSrc;
  const showMergedTodayTag = showTodayTag && isPublishedToday(article.publishDateRaw || article.publishDate);
  const mergedTodayLabel = `今日${article.category?.trim() || ''}`;

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (reduceMotion || event.pointerType === 'touch') return;
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const rotateY = ((x / rect.width) - 0.5) * 2.2;
    const rotateX = ((y / rect.height) - 0.5) * -2.2;
    card.style.setProperty('--card-x', `${x}px`);
    card.style.setProperty('--card-y', `${y}px`);
    card.style.setProperty('--card-rx', `${rotateX}deg`);
    card.style.setProperty('--card-ry', `${rotateY}deg`);
  };

  const resetTilt = (event: React.PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty('--card-rx', '0deg');
    event.currentTarget.style.setProperty('--card-ry', '0deg');
  };

  // Highlight function
  const renderHighlightedTitle = (text: string, highlightText?: string) => {
    if (!highlightText) return text;
    
    const parts = text.split(new RegExp(`(${highlightText})`, 'gi'));
    return parts.map((part, index) => 
      part.toLowerCase() === highlightText.toLowerCase() ? (
        <span key={index} className="bg-indigo-500/30 text-indigo-300 px-1 rounded mx-0.5 shadow-[0_0_10px_rgba(99,102,241,0.3)]">{part}</span>
      ) : (
        part
      )
    );
  };

  return (
    <Link
      href={article.link || '#'}
      onClick={onClick}
      aria-label={`阅读文章：${article.title}`}
      className="block h-full cursor-pointer"
    >
      <motion.article
        initial={reduceMotion ? false : { opacity: 0, y: 22, scale: 0.985 }}
        whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.14 }}
        transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        className="tech-card group bg-[#0f1d4a] backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden hover:shadow-2xl hover:shadow-cyan-950/30 transition-all duration-500 flex flex-col md:flex-row h-full min-h-[100px]"
      >
        
        {/* 图片区域 - 尺寸已减小 (w-full md:w-[200px] lg:w-[240px]) */}
        {!showGallery && hasImage && (
          <div className="relative w-full aspect-video overflow-hidden shrink-0 pointer-events-none md:w-[240px] lg:w-[280px] md:self-center">
            {article.imageUrl ? (
              <img 
                src={article.imageUrl} 
                alt={article.title} 
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-110"
              />
            ) : article.videoUrl ? (
              <video 
                src={article.videoUrl} 
                className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-110"
                muted
                loop
                playsInline
                preload="metadata"
                // On hover play, on leave pause
                onMouseEnter={(e) => e.currentTarget.play()}
                onMouseLeave={(e) => {
                  e.currentTarget.pause();
                  e.currentTarget.currentTime = 0;
                }}
              />
            ) : (
              <div className="absolute inset-0 w-full h-full bg-gray-800 flex items-center justify-center group-hover:bg-gray-700 transition-colors">
                 <Icon name="Video" className="w-12 h-12 text-gray-600" />
              </div>
            )}
            
            {/* Play Button Overlay */}
            {article.videoUrl && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center border border-white/30 shadow-lg group-hover:scale-110 transition-transform duration-300">
                        <Icon name="Play" className="w-5 h-5 text-white ml-0.5 fill-white" />
                    </div>
                </div>
            )}

            {/* 覆盖一层淡淡的渐变，使左右过渡更平滑 */}
            <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-white/5 pointer-events-none" />
            
            <div className="absolute top-4 right-4">
              <div role="button" className="w-8 h-8 bg-slate-950/80 backdrop-blur-md rounded-full flex items-center justify-center text-white shadow-lg hover:scale-110 transition-transform">
                <Icon name="Bookmark" className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        )}

        {/* 内容区域 - 占据主要空间 */}
        <div className={`p-3 md:p-4 flex flex-col flex-1 min-w-0`}>
          <div className="mb-1 flex items-center gap-2">
            {showMergedTodayTag && (
              <span className="article-today-badge px-2 py-0.5 bg-red-600 rounded text-xs font-bold uppercase tracking-widest text-white">
                {mergedTodayLabel}
              </span>
            )}
            {article.isSticky && (
              <span className="px-2 py-0.5 bg-red-500/20 rounded text-xs font-bold uppercase tracking-widest text-red-300 border border-red-500/20">
                置顶
              </span>
            )}
            {!showMergedTodayTag && (
              <span className="article-category-badge px-2.5 py-1 bg-indigo-500/20 rounded-lg text-xs font-black uppercase tracking-widest text-indigo-300">
                {article.category}
              </span>
            )}
          </div>
          
          <h3 className="article-card-title text-xl md:text-2xl font-black mb-1 line-clamp-2 leading-[1.25] tracking-tight">
            {renderHighlightedTitle(article.title, highlight)}
          </h3>
          
          <p className="text-slate-300 text-lg mb-1.5 line-clamp-2 leading-relaxed w-full">
            {article.excerpt}
          </p>

          {showGallery && (
             <div className="grid grid-cols-3 gap-3 mt-2 mb-3 h-24 sm:h-32 pointer-events-none">
               {images.slice(0, 3).map((img, i) => (
                 <div key={i} className="relative w-full h-full rounded-lg overflow-hidden group/image">
                   <img 
                     src={img} 
                     alt={`${article.title} - image ${i+1}`}
                     loading="lazy"
                     className="w-full h-full object-cover transition-transform duration-500 group-hover/image:scale-110" 
                   />
                 </div>
               ))}
             </div>
          )}

          <div className="mt-auto flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-3">
              <div className="relative">
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={article.author.name}
                    loading="lazy"
                    decoding="async"
                    onError={() => setAvatarFailed(true)}
                    className="w-8 h-8 rounded-full border-2 border-slate-900 bg-slate-800 object-cover shadow-sm"
                  />
                ) : (
                  <span
                    aria-label={article.author.name}
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-slate-900 bg-gradient-to-br from-cyan-400 to-indigo-600 text-sm font-black text-white shadow-sm"
                  >
                    {avatarInitial}
                  </span>
                )}
                <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 border-2 border-slate-900 rounded-full"></div>
              </div>
              <div className="text-sm">
                <p className="font-bold text-white tracking-tight">{article.author.name}</p>
                <p className="text-slate-400 font-medium">{article.publishDate}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 font-black uppercase tracking-widest">
                <Icon name="Eye" className="w-3.5 h-3.5" />
                {new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format(article.views || 0)} 次访问
              </div>
              <div role="button" className="p-1.5 rounded-full bg-white/5 text-slate-300 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                <Icon name="MoreVertical" className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </div>
      </motion.article>
    </Link>
  );
};

export default ArticleCard;
