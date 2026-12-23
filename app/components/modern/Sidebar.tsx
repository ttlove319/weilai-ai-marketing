'use client';

import React from 'react';
import { Home, TrendingUp, Compass, Bookmark, Clock, User, Activity, Wrench, Phone, Wand2, Link as LinkIcon, Menu, ChevronLeft, ChevronRight, Search, Info, Layout, Mail, Flame, Box, Code2, Bot, Sparkles, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { NavigationItem } from '../../types';
import LanguageSwitcher from '../LanguageSwitcher';
import ThemeToggle from '../ThemeToggle';

interface SidebarProps {
  isCollapsed: boolean;
  isStateReady?: boolean;
  onToggle: () => void;
  isScrolled: boolean;
  navigation: NavigationItem[];
  siteName: string;
  logo?: string;
  domain?: string;
  tags?: string[];
}

// Map known hrefs to icons
const getIconForHref = (href: string) => {
  if (href.includes('about') || href.includes('intro') || href.includes('projects')) return User;
  if (href.includes('updates') || href.includes('news')) return Activity;
  if (href.includes('thoughts')) return Wand2;
  if (href.includes('skills')) return Wrench;
  if (href.includes('contact')) return Phone;
  if (href.includes('Aimg') || href.includes('aimg') || href.includes('ai-image-editor')) return Wand2;
  if (href === '/') return Home;
  return LinkIcon;
};

const getLightIconForHref = (href: string) => {
  if (href.includes('hot')) return { icon: Flame, tone: 'sidebar-icon-hot' };
  if (href.includes('updates') || href.includes('news')) return { icon: Activity, tone: 'sidebar-icon-updates' };
  if (href.includes('thoughts')) return { icon: Wand2, tone: 'sidebar-icon-thoughts' };
  if (href.includes('gallery') || href.includes('solution')) return { icon: Box, tone: 'sidebar-icon-solutions' };
  if (href.includes('about') || href.includes('intro') || href.includes('projects')) return { icon: User, tone: 'sidebar-icon-about' };
  if (href.includes('contact')) return { icon: Phone, tone: 'sidebar-icon-contact' };
  if (href === '/') return { icon: Home, tone: 'sidebar-icon-home' };
  return { icon: LinkIcon, tone: 'sidebar-icon-default' };
};

const getLightTagIcon = (tag: string) => {
  const normalized = tag.trim().toLowerCase();
  if (normalized === 'ai') {
    return <span className="sidebar-tag-icon sidebar-tag-icon-ai h-4 w-4 items-center justify-center rounded bg-violet-600 text-[8px] font-black text-white">AI</span>;
  }
  if (tag.includes('具身智能')) {
    return <Bot className="sidebar-tag-icon h-4 w-4 text-violet-600" aria-hidden="true" />;
  }
  if (tag.includes('软件定制') || normalized === 'ai coding') {
    return <Code2 className="sidebar-tag-icon h-4 w-4 text-violet-600" aria-hidden="true" />;
  }
  if (normalized.includes('anthropic')) {
    return <span className="sidebar-tag-icon h-4 w-4 text-sm font-black text-blue-600">A</span>;
  }
  if (tag.includes('人形机器人')) {
    return <Bot className="sidebar-tag-icon h-4 w-4 text-blue-600" aria-hidden="true" />;
  }
  if (normalized.includes('claude')) {
    return <Sparkles className="sidebar-tag-icon h-4 w-4 text-orange-500" aria-hidden="true" />;
  }
  return <Sparkles className="sidebar-tag-icon h-4 w-4 text-indigo-500" aria-hidden="true" />;
};

const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, isStateReady = true, onToggle, isScrolled, navigation = [], siteName = '智能中台', logo, domain, tags = [] }) => {
  const pathname = usePathname();
  const displayName = siteName || '智能中台';
  // Theme-based logic
  // Background: Transparent at top to show banner, solid dark slate on scroll
  const bgClass = isScrolled 
    ? 'bg-[#03174c] shadow-[4px_0_24px_rgba(0,0,0,0.3)]' 
    : 'bg-transparent';
  
  // Text colors for items that are ALWAYS inside the desktop banner height area (~510px) at the top
  const topTextPrimary = 'text-white';
  const topTextSecondary = 'text-slate-300';
  const topIconMuted = 'text-slate-400';

  // Text colors for items that fall BELOW the banner height area (Categories and Profile)
  // Before scroll: These are over the white page, so they must be black/dark.
  // After scroll: They are over the dark sidebar background, so they turn white.
  const bottomTextPrimary = isScrolled ? 'text-white' : 'text-slate-900';
  const bottomTextSecondary = isScrolled ? 'text-slate-300' : 'text-slate-600';
  const bottomTextMuted = isScrolled ? 'text-slate-400' : 'text-slate-400';
  const bottomHoverBg = isScrolled ? 'hover:bg-white/20' : 'hover:bg-slate-400/50';

  const sidebarTags = tags.filter(tag => tag.trim() !== '软件定制开发');

  // Filter main navigation items
  const mainNavItems = navigation.filter(item => (!item.position || item.position === 'main') && !item.parentId && item.label !== '关于' && item.label !== '工具');

  // Define gradient classes
  // Fix: multiple 'via' classes are not supported in Tailwind by default, so we use arbitrary value syntax for the gradient image
  const gradientStyle = "linear-gradient(145deg, #00FFCC, #00E5FF, #00B8FF, #0091FF, #E0FFFF)";
  const gradientTextClass = "text-transparent bg-clip-text animate-gradient bg-[length:200%_auto]";
  const activeBackgroundClass = "animate-gradient bg-[length:200%_auto]";

  return (
    <aside 
      className={`sidebar-shell ${isScrolled ? 'sidebar-is-scrolled' : 'sidebar-is-top'} ${pathname === '/' ? 'sidebar-is-home' : ''} fixed z-[70] opacity-100 ${isStateReady ? 'transition-all duration-300 ease-in-out' : 'transition-none'}
        md:left-0 md:top-0 md:h-screen md:flex-col
        ${isCollapsed ? 'md:w-20' : 'md:w-72'}
        left-0 bottom-0 w-full h-16 flex flex-row items-center justify-between
        bg-[#03174c]/90 backdrop-blur-md border-t md:bg-transparent md:border-t-0 md:backdrop-blur-none
      `}
    >
      {/* Mobile language/theme chrome */}
      <div className="md:hidden fixed top-3 right-3 z-[80] flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      {/* Background layer - Desktop only */}
      <div className={`sidebar-theme-background hidden md:block absolute inset-0 transition-all duration-500 ${bgClass}`} />
      
      {/* 
          Dynamic Vertical Line (竖线) - Desktop only
      */}
      <div 
        className={`hidden md:block absolute top-0 bottom-0 right-0 w-[1px] transition-all duration-500 ${
          isScrolled 
            ? 'bg-white/10' 
            : 'bg-gradient-to-b from-white/5 via-white/5 via-[510px] to-slate-400'
        }`} 
      />
      
      {/* Floating Toggle Button - Desktop only */}
      <button 
        onClick={onToggle}
        className={`sidebar-collapse-toggle hidden md:flex absolute top-1/2 -right-4 -translate-y-1/2 z-[80] items-center justify-center w-8 h-8 rounded-full bg-transparent text-white hover:bg-white/10 hover:scale-110 transition-all !border-2 !border-solid !border-white/80 shadow-md`}
      >
        {isCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
      </button>

      <div className={`relative flex h-full z-10 overflow-hidden transition-all duration-300 w-full flex-row items-center justify-between px-2 md:flex-col md:justify-start md:items-stretch ${isCollapsed ? 'md:p-4' : 'md:p-6'}`}>
        {/* Top Section with Logo - Desktop only */}
        <div className="hidden md:flex items-center mb-4 h-10">
          {!isCollapsed ? (
            <div className="flex items-center gap-4 animate-fadeIn overflow-hidden">
               {logo ? (
                <Image src={logo} alt={displayName} width={40} height={40} className="w-10 h-10 rounded-lg shadow-lg border border-white/10 object-cover" />
              ) : (
                <div className="w-10 h-10 min-w-[40px] bg-indigo-600 rounded-lg flex items-center justify-center text-white font-black text-xl shadow-lg border border-white/10">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span 
                   className="text-xl font-black tracking-tighter whitespace-nowrap transition-colors duration-500 truncate"
                   style={{
                     backgroundImage: 'linear-gradient(to right, #00FFCC, #00E5FF, #00B8FF, #0091FF, #E0FFFF)',
                     backgroundSize: '200% 100%',
                     animation: 'gestureGradientFlowHorizontal 3s linear infinite',
                     backgroundClip: 'text',
                     WebkitBackgroundClip: 'text',
                     color: 'transparent',
                   }}
                 >
                   {displayName}
                 </span>
                 {domain && (
                   <span className="sidebar-domain-label text-[10px] font-medium tracking-widest text-white uppercase truncate opacity-60">
                     {domain}
                   </span>
                 )}
              </div>
            </div>
          ) : (
             logo ? (
                <Image src={logo} alt={displayName} width={40} height={40} className="mx-auto w-10 h-10 rounded-lg shadow-lg border border-white/10 object-cover" />
              ) : (
                <div className="mx-auto w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-black text-xl shadow-lg border border-white/10">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )
          )}
        </div>
        {/* Horizontal Separator - Desktop only */}
        <div className={`hidden md:block mb-8 border-t transition-all duration-500 ${isCollapsed ? '-mx-4' : '-mx-6'} ${isScrolled ? 'border-white/10' : 'border-slate-300/30'}`} />

        {/* Main Nav */}
        <nav className="flex-1 flex flex-row items-center justify-around w-full md:block md:space-y-1.5 md:overflow-y-auto md:sidebar-scrollbar md:-mr-4 md:pr-4">
          {mainNavItems.map((item) => {
            const IconComponent = getIconForHref(item.href);
            const { icon: LightIconComponent, tone: lightIconTone } = getLightIconForHref(item.href);
            
            // Determine active state
            const isActive = (item.href === '/' && pathname === '/') || 
                             (item.href !== '/' && pathname?.startsWith(item.href));
            
            return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={false}
              title={isCollapsed ? item.label : ""}
              className={`nav-energy sidebar-nav-item ${isActive ? 'sidebar-nav-item-active' : ''} flex items-center justify-center transition-all duration-300 group/item
                md:gap-3 md:justify-start md:flex-row
                flex-col gap-1 p-2
                ${isCollapsed ? 'md:w-12 md:h-12 md:justify-center !rounded-2xl' : 'md:w-full md:px-3 md:py-1.5 rounded-xl'} 
                ${isActive
                  ? `${activeBackgroundClass} border border-white/10 shadow-[0_0_15px_rgba(0,255,255,0.1)] md:border` 
                  : `${topTextSecondary} hover:bg-white/15 hover:text-white md:bg-transparent bg-transparent`
                }`}
              style={isActive ? { backgroundImage: gradientStyle } : undefined}
            >
              <IconComponent 
                className={`sidebar-nav-icon-dark transition-all duration-300 ${
                  isActive 
                    ? 'w-6 h-6 min-w-[24px] text-white drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]' 
                    : `w-5 h-5 min-w-[20px] ${topIconMuted} group-hover/item:text-white group-hover/item:w-5.5 group-hover/item:h-5.5`
                }`} 
              />
              <LightIconComponent
                className={`sidebar-nav-icon-light ${lightIconTone} transition-all duration-300 ${
                  isActive
                    ? 'w-6 h-6 min-w-[24px] text-white drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]'
                    : 'w-5 h-5 min-w-[20px] group-hover/item:w-5.5 group-hover/item:h-5.5'
                }`}
              />
              {!isCollapsed && (
                <span className={`hidden md:block font-extrabold tracking-wide animate-fadeIn transition-all duration-500 truncate ${
                    isActive ? 'text-[18px] text-white' : 'text-[15px]'
                }`}>
                  {item.label}
                </span>
              )}
            </Link>
          )})}

          {/* Topics/Tags Section - Desktop only */}
          {!isCollapsed && sidebarTags.length > 0 && (
            <div className="hidden md:block mt-8 animate-fadeIn pt-4 border-t border-slate-300/10">
              <h3 className={`px-4 text-[10px] font-black uppercase tracking-[0.35em] mb-4 transition-colors duration-500 ${bottomTextMuted}`}>
                Popular Tags
              </h3>
              <div className="space-y-1">
                {sidebarTags.map((tag) => {
                  const isTagActive = pathname === `/tags/${encodeURIComponent(tag)}`;
                  return (
                    <Link
                      key={tag}
                      href={`/tags/${encodeURIComponent(tag)}`}
                      prefetch={false}
                      className={`relative w-full flex items-center gap-4 px-4 py-1.5 rounded-lg transition-all text-sm group/cat ${
                        isTagActive 
                          ? 'text-white bg-white/5 shadow-[0_0_15px_rgba(0,255,255,0.05)]' 
                          : `${bottomTextSecondary} ${bottomHoverBg} hover:text-white`
                      }`}
                    >
                      {isTagActive && (
                        <div 
                          className="absolute inset-0 rounded-lg pointer-events-none" 
                          style={{ 
                            padding: '1px',
                            background: gradientStyle,
                            mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                            maskComposite: 'exclude',
                            WebkitMaskComposite: 'xor',
                          }} 
                        />
                      )}
                      <div 
                        className={`sidebar-tag-marker w-2 h-[2px] transition-all group-hover/cat:w-4 ${
                          isTagActive 
                           ? 'w-4'
                           : isScrolled ? 'bg-white/20' : 'bg-slate-300 group-hover/cat:bg-indigo-500'
                        }`}
                        style={isTagActive ? { backgroundImage: gradientStyle } : undefined}
                      />
                      {getLightTagIcon(tag)}
                      <span className={`font-bold tracking-tight truncate ${isTagActive ? 'text-white' : ''}`}>
                        {tag}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Profile Area - Desktop only */}
        <div className={`hidden md:block mt-auto pt-8 border-t ${isScrolled ? 'border-white/5' : 'border-slate-300/30'} ${isCollapsed ? 'px-0' : ''}`}>
          <div className="relative group">
            {/* Menu Dropup */}
            <div className={`sidebar-about-menu absolute bottom-full left-0 w-full mb-2 rounded-xl border overflow-hidden transition-all duration-300 origin-bottom transform scale-95 opacity-0 invisible group-hover:scale-100 group-hover:opacity-100 group-hover:visible z-50 ${
              isScrolled 
                ? 'bg-slate-900/90 border-white/10 backdrop-blur-md shadow-2xl' 
                : 'bg-white/90 border-slate-200 backdrop-blur-md shadow-xl'
            }`}>
              <div className="p-1.5 space-y-0.5">
                {[
                  { label: '关于平台', icon: Layout, href: '/about' },
                  { label: '关于作者', icon: User, href: '/about/author' },
                  { label: '联系我', icon: Mail, href: '/contact' }
                ].map((item, idx) => (
                  <Link 
                    key={idx}
                    href={item.href}
                    prefetch={false}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group/item ${
                      isScrolled 
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white' 
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                     <item.icon className={`w-4 h-4 ${isCollapsed ? 'mx-auto' : ''}`} />
                     {!isCollapsed && <span className="text-xs font-bold">{item.label}</span>}
                  </Link>
                ))}
              </div>
            </div>

            {/* Trigger Button */}
            <div className={`sidebar-about-card flex items-center gap-3 rounded-xl transition-all ${isCollapsed ? 'p-0' : 'p-3'} ${
              isCollapsed 
                ? 'justify-center' 
                : isScrolled
                  ? 'bg-white/10 border border-white/10 shadow-[0_0_15px_rgba(0,255,255,0.1)] hover:bg-white/20 cursor-pointer'
                  : 'bg-slate-950/30 border border-white/10 shadow-[0_0_15px_rgba(99,102,241,0.1)] hover:bg-white/10 cursor-pointer'
            }`}>
              <div className="sidebar-about-icon w-10 h-10 min-w-[40px] rounded-lg bg-indigo-600/10 flex items-center justify-center text-indigo-600 font-bold text-base border border-indigo-600/10">
                <Info className="w-5 h-5" />
              </div>
              {!isCollapsed && (
                <div className="flex-1 min-w-0 animate-fadeIn">
                  <p 
                    className={`sidebar-about-title text-sm font-bold truncate tracking-wide transition-colors duration-500 ${gradientTextClass}`}
                    style={{ backgroundImage: gradientStyle }}
                  >
                    关于
                  </p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <div className="sidebar-about-dot w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
                    <p className={`sidebar-about-subtitle text-[9px] font-black tracking-widest uppercase transition-colors duration-500 ${bottomTextMuted}`}>
                      了解更多
                    </p>
                  </div>
                </div>
              )}
              {!isCollapsed && <ArrowRight className="sidebar-about-arrow hidden h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
