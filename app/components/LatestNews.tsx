'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { ActivityItem } from '../actions/get-recent-activities';
import { ArrowRight, Flame, Lightbulb, Zap, Pin } from 'lucide-react';

interface LatestNewsProps {
  items: ActivityItem[];
}

export default function LatestNews({ items }: LatestNewsProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const stickyItems = items.filter(i => i.isSticky);
  const normalItems = items.filter(i => !i.isSticky);

  useEffect(() => {
    // Scroll 3 items at a time, or all available if less than 3
    if (normalItems.length <= 3) return;
    
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 3) % normalItems.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [normalItems.length]);

  if (!items || items.length === 0) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'hot': return <Flame size={14} className="text-orange-400" />;
      case 'thought': return <Lightbulb size={14} className="text-purple-400" />;
      case 'update': return <Zap size={14} className="text-cyan-400" />;
      default: return null;
    }
  };

  const getLabelClass = (type: string) => {
    switch (type) {
      case 'hot': return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
      case 'thought': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
      case 'update': return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
      default: return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
    }
  };

  const getLink = (item: ActivityItem) => {
      if (item.type === 'hot') return `/hot/${item.originalId}`; 
      if (item.type === 'thought') return `/thoughts/${item.slug || item.originalId}`;
      return `/updates/${item.originalId}`;
  };

  // Calculate items to display
  // 1. Sticky items always shown (all of them)
  // 2. Scroll items always show 3 lines (or less if not enough items)
  
  const visibleScroll = [];
  const scrollCount = Math.min(3, normalItems.length);
  if (scrollCount > 0) {
      for (let i = 0; i < scrollCount; i++) {
          const index = (currentIndex + i) % normalItems.length;
          visibleScroll.push(normalItems[index]);
      }
  }

  return (
    <div className="w-full max-w-2xl mx-auto mt-8 px-1" suppressHydrationWarning>
      <div className="relative bg-gray-900/40 backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden flex items-stretch px-2 shadow-lg shadow-black/20 py-2 transition-all duration-300 hover:bg-gray-900/60 hover:border-white/20 hover:shadow-purple-500/10" suppressHydrationWarning>
        
        {/* Label Badge */}
        <div className="w-12 shrink-0 hidden md:flex items-center justify-center mr-2" suppressHydrationWarning>
            <div className="w-full h-full min-h-[5rem] rounded-xl bg-gray-800/80 border border-white/5 backdrop-blur-sm flex items-center justify-center py-2" suppressHydrationWarning>
                <span className="text-base font-medium text-gray-300 leading-relaxed tracking-widest" style={{ writingMode: 'vertical-rl' }} suppressHydrationWarning>
                    最新动态
                </span>
            </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1" suppressHydrationWarning>
           {/* Sticky Items (Static) */}
           {stickyItems.map((item) => (
             <Link key={`sticky-${item.id}`} href={getLink(item)} prefetch={false} className="flex items-center gap-3 w-full group py-1 hover:bg-white/5 rounded-lg px-2 -mx-2 transition-colors" suppressHydrationWarning>
                <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-medium border shrink-0 ${getLabelClass(item.type)}`} suppressHydrationWarning>
                  <Pin size={10} className="mr-0.5" fill="currentColor" />
                  {item.source}
                </span>
                <span className="text-base text-gray-300 truncate group-hover:text-white transition-colors flex-1 text-left" suppressHydrationWarning>
                  {item.title}
                </span>
             </Link>
           ))}

           {/* Scroll Items (Animated) */}
           {/* Fixed height container for 3 items. Approx 3 * 36px = 108px? Let's use h-28 (7rem = 112px) for 3 items comfortable spacing */}
           {normalItems.length > 0 && (
             <div className="relative h-28 overflow-hidden" suppressHydrationWarning> 
               <AnimatePresence mode="wait">
                 <motion.div
                   key={currentIndex}
                   initial={{ y: 20, opacity: 0 }}
                   animate={{ y: 0, opacity: 1 }}
                   exit={{ y: -20, opacity: 0 }}
                   transition={{ duration: 0.4 }}
                   className="absolute inset-0 flex flex-col justify-center gap-1"
                   suppressHydrationWarning
                 >
                   {visibleScroll.map((item, idx) => (
                     <Link key={`scroll-${item.id}-${idx}`} href={getLink(item)} prefetch={false} className="flex items-center gap-3 w-full group py-1 hover:bg-white/5 rounded-lg px-2 -mx-2 transition-colors" suppressHydrationWarning>
                       <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-medium border shrink-0 ${getLabelClass(item.type)}`} suppressHydrationWarning>
                         {getIcon(item.type)}
                         {item.source}
                       </span>
                       <span className="text-base text-gray-300 truncate group-hover:text-white transition-colors flex-1 text-left" suppressHydrationWarning>
                         {item.title}
                       </span>
                     </Link>
                   ))}
                 </motion.div>
               </AnimatePresence>
             </div>
           )}
        </div>

        {/* Right decoration */}
        <div className="pr-3 pl-2 text-gray-600 hidden md:flex items-center justify-center" suppressHydrationWarning>
            <ArrowRight size={16} />
        </div>
      </div>
    </div>
  );
}
