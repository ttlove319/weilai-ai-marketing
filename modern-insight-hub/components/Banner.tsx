
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Icon } from './Icon';
import { BANNER_ITEMS } from '../constants';

const AUTOPLAY_DURATION = 6000;

// High-contrast status badges based on requested screenshot style
const BADGES = ['热门', '新品', '推荐', '精选', '好礼'];

interface BannerProps {
  isSidebarCollapsed: boolean;
}

const Banner: React.FC<BannerProps> = ({ isSidebarCollapsed }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const handleNext = useCallback(() => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setCurrentIndex((prev) => (prev + 1) % BANNER_ITEMS.length);
    setProgress(0);
    startTimeRef.current = Date.now();
    setTimeout(() => setIsTransitioning(false), 600);
  }, [isTransitioning]);

  useEffect(() => {
    const updateProgress = () => {
      const elapsed = Date.now() - startTimeRef.current;
      const newProgress = Math.min((elapsed / AUTOPLAY_DURATION) * 100, 100);
      setProgress(newProgress);

      if (newProgress >= 100) {
        handleNext();
      } else {
        timerRef.current = requestAnimationFrame(updateProgress);
      }
    };

    timerRef.current = requestAnimationFrame(updateProgress);
    return () => {
      if (timerRef.current) cancelAnimationFrame(timerRef.current);
    };
  }, [handleNext, currentIndex]);

  const selectSlide = (index: number) => {
    if (index === currentIndex || isTransitioning) return;
    setIsTransitioning(true);
    setCurrentIndex(index);
    setProgress(0);
    startTimeRef.current = Date.now();
    setTimeout(() => setIsTransitioning(false), 600);
  };

  return (
    <div className="relative w-full h-[410px] overflow-hidden bg-slate-950 transition-all duration-500">
      {/* Background Slides */}
      <div className="absolute inset-0 w-full h-full">
        {BANNER_ITEMS.map((item, index) => (
          <div
            key={item.id}
            className={`absolute inset-0 transition-all duration-1000 ease-out ${
              index === currentIndex ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-105 z-0'
            }`}
          >
            <img 
              src={item.image} 
              alt={item.title} 
              className="w-full h-full object-cover"
            />
            {/* Dark Gradient Overlays */}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/40 to-transparent z-10" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent z-10" />
          </div>
        ))}
      </div>

      {/* Main Hero Content */}
      <div className={`relative h-full z-20 flex items-center transition-all duration-500 ${isSidebarCollapsed ? 'pl-28' : 'pl-80'} pr-[480px]`}>
        <div className="container mx-auto">
          <div className="max-w-3xl">
            {BANNER_ITEMS.map((item, index) => (
              <div 
                key={item.id}
                className={`transition-all duration-700 delay-100 ${
                  index === currentIndex 
                    ? 'opacity-100 translate-x-0' 
                    : 'opacity-0 -translate-x-12 absolute inset-0 pointer-events-none'
                }`}
              >
                {index === currentIndex && (
                  <>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-2 h-2 bg-indigo-500 rounded-full animate-ping shadow-[0_0_20px_rgba(99,102,241,1)]"></div>
                      <span className="text-[10px] text-indigo-400 font-black uppercase tracking-[0.4em] bg-indigo-900/40 px-2.5 py-1 rounded border border-indigo-500/30">
                        Top Selection
                      </span>
                    </div>
                    
                    <h1 className="text-5xl md:text-6xl font-black text-white mb-5 leading-[1.05] tracking-tighter drop-shadow-2xl">
                      {item.title}
                    </h1>
                    
                    <p className="text-lg text-slate-200 mb-8 max-w-xl leading-relaxed drop-shadow-lg font-medium">
                      {item.subtitle}
                    </p>
                    
                    <div className="flex items-center gap-4">
                      <button className="px-8 py-3.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-600/30 flex items-center gap-2 group/btn">
                        Learn More
                        <Icon name="ChevronRight" className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Navigation Controls */}
      <div className="absolute top-0 bottom-0 right-0 z-[40] w-[460px] flex flex-col justify-center px-16 space-y-1 hidden lg:flex">
        {BANNER_ITEMS.map((item, index) => (
          <button
            key={item.id}
            onClick={() => selectSlide(index)}
            className={`group w-full relative pl-8 py-2.5 flex flex-col items-start text-left transition-all duration-500 opacity-100 ${
              index === currentIndex ? 'scale-[1.02]' : 'hover:bg-white/5 rounded-xl'
            }`}
          >
            {/* Fixed Vertical Left Status Line */}
            <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-[3px] rounded-full transition-all duration-500 ${
              index === currentIndex 
                ? 'bg-indigo-500 h-[70%] shadow-[0_0_20px_rgba(99,102,241,1)]' 
                : 'bg-slate-700 h-1/4'
            }`} />
            
            <div className="flex items-center gap-3.5 mb-2">
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-black text-white transition-all duration-500 ${
                index === currentIndex 
                  ? 'bg-red-600 shadow-[0_4px_10px_rgba(220,38,38,0.4)]' 
                  : 'bg-slate-800'
              }`}>
                {BADGES[index]}
              </span>
              
              <p className={`text-[17px] font-bold tracking-tight transition-all truncate max-w-[260px] ${
                index === currentIndex ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
              }`}>
                {item.title}
              </p>
            </div>

            {/* Horizontal Loading Bar - Updated bg-slate-800 to bg-white/10 to make it fainter */}
            <div className="relative w-full max-w-[200px] h-[2.5px] bg-white/10 rounded-full overflow-hidden ml-1">
              {index === currentIndex && (
                <div 
                  className="absolute left-0 top-0 h-full bg-indigo-500 transition-none shadow-[0_0_10px_rgba(99,102,241,1)]"
                  style={{ width: `${progress}%` }}
                />
              )}
            </div>

            <div className={`absolute bottom-0 left-8 right-0 h-[1px] transition-opacity duration-500 ${
               index === currentIndex ? 'bg-slate-800 opacity-100' : 'bg-transparent opacity-0'
            }`} />
          </button>
        ))}
      </div>
    </div>
  );
};

export default Banner;
