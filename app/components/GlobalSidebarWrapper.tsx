'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Sidebar from './modern/Sidebar';
import { PublicSettingsData, NavigationItem } from '../types';
import { useGlobalSidebar } from '../context/GlobalSidebarContext';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';

interface GlobalSidebarWrapperProps {
  navigation: NavigationItem[];
  settings: PublicSettingsData;
  tags?: string[];
}

export default function GlobalSidebarWrapper({ navigation, settings, tags = [] }: GlobalSidebarWrapperProps) {
  const pathname = usePathname();
  const { isSidebarCollapsed, isSidebarReady, toggleSidebar } = useGlobalSidebar();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 80);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const shouldHide = 
    pathname?.startsWith('/admin') || 
    pathname?.startsWith('/cs/') ||
    pathname === '/install' || 
    pathname === '/handflow';

  if (shouldHide) {
    return null;
  }

  return (
    <>
      <Sidebar 
        isCollapsed={isSidebarCollapsed}
        isStateReady={isSidebarReady}
        onToggle={toggleSidebar}
        isScrolled={isScrolled}
        navigation={navigation}
        siteName={settings.siteName || '智能中台'}
        logo={settings.logo}
        domain={settings.siteDomain}
        tags={tags}
      />
      <div className="site-fallback-toggles fixed right-10 top-5 z-[65] hidden items-center gap-2 md:flex">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </>
  );
}
