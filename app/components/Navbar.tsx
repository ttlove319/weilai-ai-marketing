"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Home, User, Activity, Wrench, Phone, Link as LinkIcon, Wand2 } from "lucide-react";
import ContentModal from "./ContentModal";
import { generatePageContents } from "../utils/menuData";
import { ContentData, NavigationItem } from "../types";
import Link from "next/link";
import Image from "next/image";
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';

interface NavbarProps {
  contentData: ContentData;
  navigation: NavigationItem[];
  siteName: string;
  siteDomain?: string;
  logo?: string;
}

// Map known hrefs to icons and content IDs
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

const getContentIdForHref = (href: string) => {
  if (href.includes('updates') || href.includes('news')) return 'updates';
  if (href.includes('thoughts')) return 'thoughts';
  if (href.includes('skills')) return 'skills';
  if (href.includes('contact')) return 'contact';
  // Removed aimg check so it navigates to the page
  if (href === '/') return 'home';
  return null;
};

export default function Navbar({ contentData, navigation = [], siteName, siteDomain, logo }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<{ title: string; content: React.ReactNode } | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  const pageContents = useMemo(() => generatePageContents(contentData), [contentData]);

  const shouldHideNavbar = pathname?.startsWith('/admin') || pathname?.startsWith('/cs/') || pathname === '/handflow';

  const handleNavClick = (item: NavigationItem, isMobile = false) => {
    // 1. Special handling for Thoughts and Updates
    // Always navigate to Page, no modal for mobile anymore
    const isThoughts = item.href.toLowerCase().includes('thoughts');
    const isUpdates = item.href.toLowerCase().includes('updates') || item.href.toLowerCase().includes('news');
    const isAbout = item.href.toLowerCase().includes('about');

    if (isThoughts || isUpdates || isAbout) {
        let path = '/';
        if (isThoughts) path = '/thoughts';
        else if (isUpdates) path = '/updates';
        else if (isAbout) {
            // If it's the parent "About" item, do nothing/toggle dropdown
            if (item.href === '/about' && getChildren(item.id).length > 0) return;
            // Otherwise standard navigation
            path = item.href;
        }
        
        window.location.assign(path);
        setIsOpen(false);
        return;
    }

    // 2. Standard logic for other items
    if (item.href === '/') {
      window.location.assign('/');
      setIsOpen(false);
      return;
    }

    const contentId = getContentIdForHref(item.href);
    
    if (contentId && pageContents[contentId]) {
      setActiveModal({
        title: item.label,
        content: pageContents[contentId]
      });
    } else if (item.href.startsWith('http') || item.href.startsWith('/')) {
        // External link or internal route navigation
        if (item.href.startsWith('/')) {
            window.location.assign(item.href);
        } else {
            window.open(item.href, '_blank');
        }
    }
    setIsOpen(false);
  };

  // Split navigation based on 'position' field and handle hierarchy
  const mainNavItems = navigation.filter(item => (!item.position || item.position === 'main') && !item.parentId);
  const collapsedNavItems = navigation.filter(item => item.position === 'collapsed' && !item.parentId);
  
  // Helper to get children for an item
  const getChildren = (parentId: number) => navigation.filter(item => item.parentId === parentId).sort((a, b) => a.order - b.order);

  // State for mobile dropdowns
  const [openDropdowns, setOpenDropdowns] = useState<Record<number, boolean>>({});
  
  // Scroll detection for mobile hide/show
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  // Status State
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');
  const [gestureStatus, setGestureStatus] = useState<'IDLE' | 'DETECTING' | 'ACTIVE' | 'COOLDOWN'>('IDLE');

  // Listen for status updates
  useEffect(() => {
    const handleVoiceStatus = (e: CustomEvent) => setVoiceStatus(e.detail);
    const handleGestureStatus = (e: CustomEvent) => setGestureStatus(e.detail);

    if (typeof window !== 'undefined') {
      window.addEventListener('ai-interaction-status', handleVoiceStatus as any);
      window.addEventListener('hand-gesture-status', handleGestureStatus as any);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('ai-interaction-status', handleVoiceStatus as any);
        window.removeEventListener('hand-gesture-status', handleGestureStatus as any);
      }
    };
  }, []);

  // Helper for Voice UI
  const getVoiceUI = () => {
    switch (voiceStatus) {
      case 'listening':
        return { 
            color: 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]', 
            ping: 'bg-emerald-400', 
            text: 'text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.6)]' 
        };
      case 'thinking':
        return { 
            color: 'bg-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.8)]', 
            ping: 'bg-fuchsia-400', 
            text: 'text-fuchsia-400 drop-shadow-[0_0_8px_rgba(232,121,249,0.6)]' 
        };
      case 'speaking':
        return { 
            color: 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.8)]', 
            ping: 'bg-cyan-400', 
            text: 'text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]' 
        };
      case 'idle':
      default:
        return { 
            color: 'bg-[#00FFFF] shadow-[0_0_12px_rgba(0,255,255,0.8)]', 
            ping: 'bg-[#00FFFF]', 
            text: 'text-[#00FFFF] drop-shadow-[0_0_8px_rgba(0,255,255,0.6)]' 
        };
    }
  };

  // Helper for Gesture UI
  const getGestureUI = () => {
    switch (gestureStatus) {
      case 'DETECTING':
        return { 
            color: 'bg-yellow-400 shadow-[0_0_12px_rgba(250,204,21,0.8)]', 
            ping: 'bg-yellow-400', 
            text: 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]' 
        };
      case 'ACTIVE':
        return { 
            color: 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.8)]', 
            ping: 'bg-cyan-400', 
            text: 'text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]' 
        };
      case 'COOLDOWN':
        return { 
            color: 'bg-gray-400 shadow-[0_0_12px_rgba(156,163,175,0.8)]', 
            ping: 'bg-gray-400', 
            text: 'text-gray-400 drop-shadow-[0_0_8px_rgba(156,163,175,0.6)]' 
        };
      case 'IDLE':
      default:
        return { 
            color: 'bg-[#00FF00] shadow-[0_0_12px_rgba(0,255,0,0.8)]', 
            ping: 'bg-[#00FF00]', 
            text: 'text-[#00FF00] drop-shadow-[0_0_8px_rgba(0,255,0,0.6)]' 
        };
    }
  };

  const voiceUI = getVoiceUI();
  const gestureUI = getGestureUI();

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      // Only affect mobile behavior (or make it global if preferred, user said "mobile")
      // We can use a threshold to prevent jitter
      if (Math.abs(currentScrollY - lastScrollY.current) < 10) return;

      if (currentScrollY > lastScrollY.current && currentScrollY > 100) {
        // Scrolling down & passed threshold -> hide
        setIsVisible(false);
        setIsOpen(false); // Also close menu if open
      } else {
        // Scrolling up -> show
        setIsVisible(true);
      }
      
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleDropdown = (id: number) => {
    setOpenDropdowns(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 200);
  };

  // Keep all hooks unconditional while hiding chrome on app-only routes.
  if (shouldHideNavbar) return null;

  return (
    <>
      <ContentModal 
        isOpen={!!activeModal} 
        onClose={() => setActiveModal(null)}
        title={activeModal?.title || ""}
        content={activeModal?.content}
      />

      {/* 顶部固定导航条 */}
      <nav className={`fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4 bg-black/20 backdrop-blur-md border-b border-white/5 transition-transform duration-300 ${!isVisible ? '-translate-y-full' : 'translate-y-0'}`}>
        
        {/* 左侧：Logo 和 导航项目 */}
        <div className="flex items-center gap-4">
          <div className="flex items-end gap-2 cursor-pointer hover:opacity-80 transition" onClick={() => window.location.assign('/')}>
            {logo ? (
              <Image src={logo} alt={siteName} width={40} height={40} className="rounded-lg object-cover" />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-purple-500 to-blue-500 flex items-center justify-center font-bold text-white">
                AI
              </div>
            )}
            <div className="flex flex-col -space-y-0.5">
              <span className="text-xl font-wenyi font-bold text-white leading-tight">
                {siteName}
              </span>
              {siteDomain && (
                <span className="text-xs font-mono font-medium bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-600 animate-pulse tracking-wider leading-none">
                  {siteDomain}
                </span>
              )}
            </div>
          </div>

          {/* 识别状态指示器 */}
          <div className="hidden md:flex flex-col gap-1.5 justify-center items-center min-w-fit">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${voiceUI.ping} opacity-75`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${voiceUI.color}`}></span>
              </span>
              <span className={`text-[11px] leading-none font-bold ${voiceUI.text} tracking-wider uppercase opacity-90`}>语音交互</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${gestureUI.ping} opacity-75 delay-150`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${gestureUI.color}`}></span>
              </span>
              <span className={`text-[11px] leading-none font-bold ${gestureUI.text} tracking-wider uppercase opacity-90`}>手势交互</span>
            </div>
          </div>

          {/* 导航栏前的竖线分割符 */}
          <div className="hidden md:block h-8 w-[1px] bg-gradient-to-b from-transparent via-white/30 to-transparent mx-6" />

          <div className="hidden md:flex items-center gap-[30px]">
            {mainNavItems.map((item) => {
               const children = getChildren(item.id);
               const hasChildren = children.length > 0;
               const isThoughts = item.href.toLowerCase().includes('thoughts');
               const isUpdates = item.href.toLowerCase().includes('updates') || item.href.toLowerCase().includes('news');
               const isHot = item.href.toLowerCase().includes('hot');
               const isTools = item.href.toLowerCase().includes('tool');

               const useLink = (isThoughts || isUpdates) && !hasChildren;
               const targetHref = isThoughts ? '/thoughts' : '/updates';
               
               const isActive = (item.href === '/' && pathname === '/') ||
                                (isThoughts && pathname?.startsWith('/thoughts')) ||
                                (isUpdates && pathname?.startsWith('/updates')) ||
                                (isHot && pathname?.startsWith('/hot')) ||
                                (isTools && pathname?.startsWith('/tools')) ||
                                (children.some(child => child.href.startsWith('/') && pathname?.startsWith(child.href)));

               const baseClasses = "flex items-center gap-1 text-[17px] font-extrabold transition-all duration-300 ease-in-out transform hover:scale-150 hover:text-transparent hover:bg-clip-text hover:bg-gradient-to-r hover:from-[#00FFCC] hover:via-[#00E5FF] hover:via-[#00B8FF] hover:via-[#0091FF] hover:to-[#E0FFFF] hover:animate-gradient hover:bg-[length:200%_auto]";
               const activeClasses = isActive 
                  ? "scale-150 text-transparent bg-clip-text bg-gradient-to-r from-[#00FFCC] via-[#00E5FF] via-[#00B8FF] via-[#0091FF] to-[#E0FFFF] animate-gradient bg-[length:200%_auto]" 
                  : "text-gray-300";
               
               const navItemClasses = `${baseClasses} ${activeClasses}`;

               return (
               <div key={item.id} className="relative group">
                 {useLink ? (
                   <Link
                     href={targetHref}
                     prefetch={false}
                     className={navItemClasses}
                   >
                     {item.label}
                   </Link>
                 ) : (
                 <button
                   onClick={() => !hasChildren && handleNavClick(item)}
                   className={navItemClasses}
                   >
                   {item.label}
                   {hasChildren && <span className="text-[10px] opacity-70">▼</span>}
                 </button>
                 )}
                 
                 {/* Desktop Dropdown */}
                {hasChildren && (
                  <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-[120px] bg-gray-900/95 backdrop-blur-xl border border-white/20 rounded-xl shadow-[0_0_30px_rgba(147,51,234,0.3)] overflow-hidden opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 transform translate-y-4 group-hover:translate-y-0 z-50">
                    <div className="py-2">
                      {children.map(child => (
                        <button
                          key={child.id}
                          onClick={() => handleNavClick(child)}
                          className="relative block w-full text-left px-4 py-3 text-sm font-medium text-gray-300 hover:text-white transition-all group/item overflow-hidden"
                        >
                          <div className="absolute inset-0 bg-gradient-to-r from-purple-600/20 to-blue-600/20 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-500 to-blue-500 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                          <span className="relative z-10">{child.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
               </div>
            )})}
          </div>
        </div>

        {/* 右侧：语言、主题与折叠菜单 */}
        <div className="flex items-center gap-2 sm:gap-3" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
          <LanguageSwitcher />
          <ThemeToggle />
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="site-chrome-control grid h-10 w-10 place-items-center rounded-full text-white transition-colors hover:bg-white/10 focus:outline-none"
            aria-label={isOpen ? '关闭导航菜单' : '打开导航菜单'}
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {/* 下拉折叠菜单 (使用 AnimatePresence 实现进出场动画) */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed top-16 right-2 z-40 w-[7.5rem] bg-gray-900/95 backdrop-blur-xl border border-white/20 rounded-xl shadow-[0_0_30px_rgba(147,51,234,0.3)] overflow-hidden overflow-y-auto max-h-[80vh]"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <div className="flex flex-col py-2">
              {/* Mobile: Main Menu Items */}
              {mainNavItems.map((item) => {
                const Icon = getIconForHref(item.href);
                const children = getChildren(item.id);
                const hasChildren = children.length > 0;
                const isExpanded = openDropdowns[item.id];

                return (
                  <div key={item.id} className="md:hidden">
                    <div
                      className="relative flex items-center justify-between px-4 py-3 text-sm font-bold text-gray-300 hover:text-white cursor-pointer transition-all group/item overflow-hidden"
                      onClick={() => hasChildren ? toggleDropdown(item.id) : handleNavClick(item, true)}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-purple-600/20 to-blue-600/20 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-500 to-blue-500 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                      <div className="relative z-10 flex items-center gap-3">
                        <Icon size={18} />
                        <span>{item.label}</span>
                      </div>
                      {hasChildren && <span className={`relative z-10 transition-transform ${isExpanded ? 'rotate-180' : ''}`}>▼</span>}
                    </div>
                    {hasChildren && isExpanded && (
                      <div className="bg-white/5 py-1">
                         {children.map(child => (
                           <div
                             key={child.id}
                             onClick={() => handleNavClick(child, true)}
                             className="relative pl-12 pr-4 py-2 text-sm text-gray-400 hover:text-white cursor-pointer transition-all group/item overflow-hidden"
                           >
                             <div className="absolute inset-0 bg-gradient-to-r from-purple-600/10 to-blue-600/10 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                             <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-500/50 to-blue-500/50 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                             <span className="relative z-10">{child.label}</span>
                           </div>
                         ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Collapsed Menu Items (Always Visible) */}
              {collapsedNavItems.map((item) => {
                const Icon = getIconForHref(item.href);
                const children = getChildren(item.id);
                const hasChildren = children.length > 0;
                const isExpanded = openDropdowns[item.id];

                return (
                  <div key={item.id}>
                    <div
                      className="relative flex items-center justify-between px-4 py-3 text-sm font-bold text-gray-300 hover:text-white cursor-pointer transition-all group/item overflow-hidden"
                      onClick={() => hasChildren ? toggleDropdown(item.id) : handleNavClick(item, true)}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-purple-600/20 to-blue-600/20 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-500 to-blue-500 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                      <div className="relative z-10 flex items-center gap-3">
                        <Icon size={18} />
                        <span>{item.label}</span>
                      </div>
                      {hasChildren && <span className={`relative z-10 transition-transform ${isExpanded ? 'rotate-180' : ''}`}>▼</span>}
                    </div>
                    {hasChildren && isExpanded && (
                      <div className="bg-white/5 py-1">
                         {children.map(child => (
                           <div
                             key={child.id}
                             onClick={() => handleNavClick(child, true)}
                             className="relative pl-12 pr-4 py-2 text-sm text-gray-400 hover:text-white cursor-pointer transition-all group/item overflow-hidden"
                           >
                             <div className="absolute inset-0 bg-gradient-to-r from-purple-600/10 to-blue-600/10 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                             <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-500/50 to-blue-500/50 opacity-0 group-hover/item:opacity-100 transition-opacity duration-300" />
                             <span className="relative z-10">{child.label}</span>
                           </div>
                         ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
