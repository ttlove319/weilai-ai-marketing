
import React, { useState, useCallback } from 'react';
import { Article } from '../types';
import { ARTICLES } from '../constants';
import ArticleCard from '../components/ArticleCard';

interface ArticleReaderProps {
  initialArticleId: string;
  articles?: Article[];
  onClose: () => void;
}

const ArticleReader: React.FC<ArticleReaderProps> = ({ initialArticleId, articles: propArticles, onClose }) => {
  // Use propArticles if provided, otherwise fallback to static ARTICLES
  const dataSource = propArticles && propArticles.length > 0 ? propArticles : ARTICLES;

  const [currentIndex, setCurrentIndex] = useState(() => {
    const idx = dataSource.findIndex(a => a.id === initialArticleId);
    // If not found (e.g. id mismatch), default to 0. 
    // Ideally we might want to ensure the initial article is in the list.
    if (idx === -1 && propArticles && propArticles.length > 0) {
        // If we have propArticles but can't find ID, return 0 as fallback
        return 0;
    }
    return idx >= 0 ? idx : 0;
  });

  const handleNext = useCallback(() => {
    if (currentIndex < dataSource.length - 1) {
      setCurrentIndex(prev => prev + 1);
    }
  }, [currentIndex, dataSource]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  }, [currentIndex]);

  // Save to history
  React.useEffect(() => {
    const currentArticle = dataSource[currentIndex];
    if (!currentArticle) return;

    try {
      const historyStr = localStorage.getItem('recent_history');
      let history = historyStr ? JSON.parse(historyStr) : [];
      // Remove if exists to push to top
      history = history.filter((a: any) => a.id !== currentArticle.id);
      // Add to front
      history.unshift(currentArticle);
      // Limit to 20
      history = history.slice(0, 20);
      localStorage.setItem('recent_history', JSON.stringify(history));
    } catch (e) {
      console.error('Failed to save history', e);
    }
  }, [currentIndex, dataSource]);

  // Touch handling for swipes
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => setTouchStart(e.targetTouches[0].clientY);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) return;
    const touchEnd = e.changedTouches[0].clientY;
    const dist = touchStart - touchEnd;
    // Vertical swipe for navigation
    if (dist > 70) handleNext();
    else if (dist < -70) handlePrev();
    setTouchStart(null);
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-[#07080a] flex flex-col overflow-hidden"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <style>{`
        .card-perspective { perspective: 2000px; }
        .deck-shadow { box-shadow: -10px 0 30px rgba(0,0,0,0.5); }
      `}</style>

      {/* Close Button */}
      <button 
        onClick={onClose}
        className="absolute top-6 left-6 z-[100] w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white/80 border border-white/10 hover:bg-black/60 active:scale-90 transition-all"
      >
        <i className="fas fa-times"></i>
      </button>

      {/* Header Label */}
      <div className="absolute top-6 left-0 right-0 flex justify-center pointer-events-none z-[60]">
         <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.5em]">WEILAI.WANG</span>
      </div>

      {/* Main Container */}
      <div className="flex-1 relative card-perspective mt-16 mb-10 px-6">
        {dataSource.map((article, index) => {
          const diff = index - currentIndex;
          
          let style: React.CSSProperties = {
            zIndex: dataSource.length - Math.abs(diff),
            transition: 'all 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)', // Bouncy transition
            pointerEvents: index === currentIndex ? 'auto' : 'none',
          };

          if (diff < 0) {
            // Previous cards: Swiped up and out
            style.transform = `translateY(-130%) rotateX(15deg) rotateZ(-5deg) scale(0.85)`;
            style.opacity = 0;
            style.zIndex = 10;
          } else if (diff === 0) {
            // Active card: Center stage, slightly offset left to show the stack on right
            style.transform = `translate3d(-10px, 0, 0) scale(1) rotateY(0)`;
            style.opacity = 1;
            style.zIndex = 100;
          } else if (diff > 0) {
            // Stacked cards peaking out to the right
            // We stagger them horizontally and vertically with rotation
            const xOffset = diff * 14; 
            const yOffset = diff * 6;
            const zOffset = diff * -80;
            const rotation = diff * -4;
            
            style.transform = `translate3d(${xOffset}px, ${yOffset}px, ${zOffset}px) rotateY(${rotation}deg)`;
            style.opacity = Math.max(0, 1 - (diff * 0.25));
            style.zIndex = 100 - diff;
            
            // Limit visible stack to 3 cards for performance and aesthetics
            if (diff > 3) style.opacity = 0;
          }

          // Assign a color theme based on index for the "multi-color" edge effect
          const colors = ['bg-blue-500', 'bg-purple-500', 'bg-emerald-500', 'bg-rose-500', 'bg-amber-500'];
          const cardTheme = colors[index % colors.length];

          return (
            <div
              key={`${article.id}-${index}`}
              className="absolute inset-0"
              style={style}
            >
              <div className="h-full w-full relative rounded-[3rem] overflow-hidden shadow-[0_40px_80px_-20px_rgba(0,0,0,0.9)] border border-white/5 flex">
                
                {/* The "Colored Edge" that shows when stacked */}
                <div className={`w-1.5 h-full ${cardTheme} opacity-80 shrink-0`}></div>

                <div className="flex-1 overflow-hidden">
                  <ArticleCard 
                    article={article} 
                    onNext={handleNext} 
                    onPrev={handlePrev}
                    isActive={index === currentIndex}
                  />
                </div>
                
                {/* Visual overlap decoration for stacked cards to separate them */}
                {diff > 0 && (
                   <div className="absolute inset-0 bg-black/40 pointer-events-none"></div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Guide (Vertical) */}
      <div className="fixed right-6 top-1/2 -translate-y-1/2 flex flex-col space-y-3 z-[60]">
        {dataSource.map((_, idx) => {
          const isActive = idx === currentIndex;
          return (
            <div key={idx} className="flex flex-col items-center">
              <div 
                className={`transition-all duration-500 rounded-full ${
                  isActive 
                  ? 'w-1.5 h-8 bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.6)]' 
                  : 'w-1 h-1 bg-white/10'
                }`}
              />
              {isActive && (
                <span className="text-[8px] font-black text-blue-500/60 rotate-90 mt-4 tracking-widest">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Interaction Hint */}
      <div className="absolute bottom-12 left-0 right-0 flex justify-center items-center space-x-4 opacity-30 pointer-events-none">
        <div className="w-10 h-[1px] bg-gradient-to-r from-transparent to-white"></div>
        <i className="fas fa-arrows-up-down text-[10px] text-white"></i>
        <div className="w-10 h-[1px] bg-gradient-to-l from-transparent to-white"></div>
      </div>
    </div>
  );
};

export default ArticleReader;
