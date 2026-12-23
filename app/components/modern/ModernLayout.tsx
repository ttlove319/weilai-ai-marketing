'use client';

import React, { useState, useEffect, ReactNode } from 'react';
import { Search } from 'lucide-react';
import { PublicSettingsData, NavigationItem } from '../../types';
import { useGlobalSidebar } from '../../context/GlobalSidebarContext';
import ModernSearch from './ModernSearch';
import TechAtmosphere from './TechAtmosphere';
import LanguageSwitcher from '../LanguageSwitcher';
import ThemeToggle from '../ThemeToggle';

interface ModernLayoutProps {
  children: ReactNode;
  // 以下 props 即使不再用于渲染 Sidebar，仍可能保留在接口中以兼容现有代码，
  // 或者可以选择将其标记为可选/移除。
  // 为了最小化改动，暂时保留接口定义，但实际上可能不再使用它们。
  navigation?: NavigationItem[];
  settings?: PublicSettingsData;
  tags?: string[];
  
  headerContent?: ReactNode;
  topContent?: ReactNode | ((isCollapsed: boolean) => ReactNode);
  className?: string;
}

const ModernLayout: React.FC<ModernLayoutProps> = ({ 
  children, 
  headerContent,
  topContent,
  className
}) => {
  // 不再管理本地 collapsed 状态，而是使用全局 Context
  const { isSidebarCollapsed } = useGlobalSidebar();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const next = window.scrollY > 80;
      setIsScrolled((current) => current === next ? current : next);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className={`min-h-screen flex ${className || 'bg-slate-50 text-slate-900'}`}>
      <TechAtmosphere />
      {/* Sidebar has been moved to GlobalSidebarWrapper in layout.tsx */}
      
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 transition-all duration-500">
        
        {/* Fixed Header 
            Z-index strategy: 
            - Header is z-50.
            - Sidebar is z-70.
            - We want Header CONTENT (like search) to be clickable.
            - We want Header BACKGROUND to be below Sidebar.
            
            Pointer events strategy:
            - Header wrapper: pointer-events-none (allows clicking through to page content/banner)
            - Header background: pointer-events-none
            - Header content wrapper: pointer-events-none (allows clicking through empty space)
            - Actual Header Content (Search input): pointer-events-auto (enabled in child component or here)
        */}
        <header className={`modern-layout-header hidden md:flex fixed top-0 right-0 left-0 z-50 h-20 items-center px-6 md:px-10 justify-between pointer-events-none transition-transform duration-300 ${isScrolled ? '-translate-y-full' : 'translate-y-0'} ${
          isSidebarCollapsed ? 'md:pl-20' : 'md:pl-72'
        }`}>
          <div className={`absolute inset-0 pointer-events-none ${
            'bg-transparent'
          }`} />

          <div className="w-full h-full relative z-[60] pointer-events-none flex items-center gap-3">
            {/* 这里的容器是 pointer-events-none，但是 children 需要是 pointer-events-auto */}
            <div className="min-w-0 flex-1">
              {headerContent || (
                <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
                  <div className="hidden md:block w-full max-w-[320px] ml-auto lg:w-auto lg:max-w-none lg:ml-0 lg:col-start-10 lg:col-span-3 pointer-events-auto">
                    <ModernSearch placeholder="Search..." />
                  </div>
                </div>
              )}
            </div>
            <div className="site-header-toggles pointer-events-auto flex shrink-0 items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Top Content (e.g. Banner) */}
        {topContent && (typeof topContent === 'function' ? topContent(isSidebarCollapsed) : topContent)}

        {/* Content */}
        <div className={`w-full relative z-20 transition-all duration-500 pb-20 md:pb-0 ${isSidebarCollapsed ? 'md:pl-20' : 'md:pl-72'}`}>
            {children}
            

        </div>
      </div>
    </div>
  );
};

export default ModernLayout;
