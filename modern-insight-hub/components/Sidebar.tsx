
import React from 'react';
import { Icon } from './Icon';
import { NAV_ITEMS, CATEGORIES } from '../constants';

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  isScrolled: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, onToggle, isScrolled }) => {
  // Theme-based logic
  // Background: Transparent at top to show banner, solid dark slate on scroll
  const bgClass = isScrolled 
    ? 'bg-slate-950 shadow-[4px_0_24px_rgba(0,0,0,0.3)]' 
    : 'bg-transparent';
  
  // Text colors for items that are ALWAYS inside the banner height area (~410px) at the top
  const topTextPrimary = 'text-white';
  const topTextSecondary = 'text-white/60';
  const topIconMuted = 'text-white/40';

  // Text colors for items that fall BELOW the banner height area (Categories and Profile)
  // Before scroll: These are over the white page, so they must be black/dark.
  // After scroll: They are over the dark sidebar background, so they turn white.
  const bottomTextPrimary = isScrolled ? 'text-white' : 'text-slate-900';
  const bottomTextSecondary = isScrolled ? 'text-white/60' : 'text-slate-600';
  const bottomTextMuted = isScrolled ? 'text-white/30' : 'text-slate-400';
  const bottomIconMuted = isScrolled ? 'text-white/40' : 'text-slate-400';
  const bottomHoverBg = isScrolled ? 'hover:bg-white/10' : 'hover:bg-slate-100';

  return (
    <aside 
      className={`fixed left-0 top-0 h-screen z-[70] flex flex-col transition-all duration-300 ease-in-out ${
        isCollapsed ? 'w-20' : 'w-72'
      }`}
    >
      {/* Background layer */}
      <div className={`absolute inset-0 transition-all duration-500 ${bgClass}`} />
      
      {/* 
          Dynamic Vertical Line (竖线) 
          When !isScrolled: 
            - Top part (Banner area): Extremely subtle (white/5)
            - Bottom part (Page area): Prominent (slate-400) for a clear separator.
          When isScrolled: Becomes a consistent subtle light line against the dark sidebar background.
      */}
      <div 
        className={`absolute top-0 bottom-0 right-0 w-[1px] transition-all duration-500 ${
          isScrolled 
            ? 'bg-white/10' 
            : 'bg-gradient-to-b from-white/5 via-white/5 via-[410px] to-slate-400'
        }`} 
      />
      
      {/* Floating Toggle Button */}
      <button 
        onClick={onToggle}
        className={`absolute top-1/2 -right-4 -translate-y-1/2 z-[80] flex items-center justify-center w-8 h-8 rounded-full bg-transparent text-white hover:bg-white/10 hover:scale-110 transition-all !border-2 !border-solid !border-white/80 shadow-md`}
      >
        <Icon name={isCollapsed ? "ChevronRight" : "ChevronLeft"} className="w-5 h-5" />
      </button>

      <div className="relative p-6 flex flex-col h-full z-10 overflow-hidden">
        {/* Top Section with Logo - Always light because it sits over banner or dark sidebar */}
        <div className="flex items-center mb-6 mt-2 h-10">
          {!isCollapsed ? (
            <div className="flex items-center gap-4 animate-fadeIn">
              <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-black text-xl shadow-lg border border-white/10">I</div>
              <span className={`text-xl font-black tracking-tighter whitespace-nowrap transition-colors duration-500 ${topTextPrimary}`}>
                Insight Hub
              </span>
            </div>
          ) : (
            <div className="mx-auto w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-black text-xl shadow-lg border border-white/10">I</div>
          )}
        </div>

        {/* Horizontal Separator - Full width stretching to edges */}
        <div className={`mb-8 border-t transition-all duration-500 -mx-6 ${isScrolled ? 'border-white/10' : 'border-slate-300/30'}`} />

        {/* Main Nav - Stays light because top items are always against a dark background (Banner or Sidebar) */}
        <nav className="space-y-1.5">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              title={isCollapsed ? item.label : ""}
              className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-300 group/item ${
                item.id === 'home' 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 font-bold border border-white/10' 
                  : `${topTextSecondary} hover:bg-white/10 hover:${topTextPrimary}`
              }`}
            >
              <Icon 
                name={item.icon} 
                className={`w-5 h-5 transition-colors ${
                  item.id === 'home' ? 'text-white' : `${topIconMuted} group-hover/item:${topTextPrimary}`
                }`} 
              />
              {!isCollapsed && (
                <span className={`text-[14px] font-bold tracking-wide animate-fadeIn transition-colors duration-500`}>
                  {item.label}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Topics Section - Lower items that turn dark when over the white page background */}
        {!isCollapsed && (
          <div className="mt-14 animate-fadeIn">
            <h3 className={`px-4 text-[10px] font-black uppercase tracking-[0.35em] mb-6 transition-colors duration-500 ${bottomTextMuted}`}>
              Explore Cloud
            </h3>
            <div className="space-y-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`w-full flex items-center gap-4 px-4 py-2.5 rounded-lg transition-all text-sm group/cat ${bottomTextSecondary} ${bottomHoverBg} hover:text-indigo-600`}
                >
                  <div className={`w-2 h-[2px] transition-all group-hover/cat:bg-indigo-500 group-hover/cat:w-4 ${isScrolled ? 'bg-white/20' : 'bg-slate-300'}`} />
                  <span className="font-bold tracking-tight">{cat}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Profile Area - Also turns dark when over the white page background */}
        <div className={`mt-auto pt-8 border-t ${isScrolled ? 'border-white/5' : 'border-slate-300/30'} ${isCollapsed ? 'px-0' : ''}`}>
          <div className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
            isCollapsed 
              ? 'justify-center' 
              : `border ${isScrolled ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-200'} hover:bg-indigo-50/50 cursor-pointer`
          }`}>
            <div className="w-10 h-10 min-w-[40px] rounded-lg bg-indigo-600/10 flex items-center justify-center text-indigo-600 font-bold text-base border border-indigo-600/10">
              AC
            </div>
            {!isCollapsed && (
              <div className="flex-1 min-w-0 animate-fadeIn">
                <p className={`text-sm font-bold truncate tracking-wide transition-colors duration-500 ${bottomTextPrimary}`}>
                  Dev Console
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
                  <p className={`text-[9px] font-black tracking-widest uppercase transition-colors duration-500 ${bottomTextMuted}`}>
                    Live
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
