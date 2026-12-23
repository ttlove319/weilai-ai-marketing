'use client';

import React, { createContext, useContext, useState, useLayoutEffect, ReactNode } from 'react';

interface GlobalSidebarContextType {
  isSidebarCollapsed: boolean;
  isSidebarReady: boolean;
  toggleSidebar: () => void;
}

const GlobalSidebarContext = createContext<GlobalSidebarContextType | undefined>(undefined);

export function GlobalSidebarProvider({ children, initialCollapsed = null }: { children: ReactNode; initialCollapsed?: boolean | null }) {
  // 默认展开，或者可以从 localStorage 读取
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(initialCollapsed ?? false);
  const [isSidebarReady, setIsSidebarReady] = useState(false);

  // 尝试从 localStorage 恢复状态
  useLayoutEffect(() => {
    const saved = localStorage.getItem('sidebar_collapsed');
    let resolved = initialCollapsed;

    if (saved !== null) {
      resolved = saved === 'true';
    } else if (resolved === null) {
      // 如果没有保存的状态，检查是否是移动端，移动端默认收起
      resolved = window.innerWidth < 768;
    }

    const nextCollapsed = resolved ?? false;
    setIsSidebarCollapsed(nextCollapsed);
    localStorage.setItem('sidebar_collapsed', String(nextCollapsed));
    document.cookie = `sidebar_collapsed=${nextCollapsed}; Path=/; Max-Age=31536000; SameSite=Lax`;

    const frame = window.requestAnimationFrame(() => setIsSidebarReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, [initialCollapsed]);

  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const newState = !prev;
      localStorage.setItem('sidebar_collapsed', String(newState));
      document.cookie = `sidebar_collapsed=${newState}; Path=/; Max-Age=31536000; SameSite=Lax`;
      return newState;
    });
  };

  return (
    <GlobalSidebarContext.Provider value={{ isSidebarCollapsed, isSidebarReady, toggleSidebar }}>
      {children}
    </GlobalSidebarContext.Provider>
  );
}

export function useGlobalSidebar() {
  const context = useContext(GlobalSidebarContext);
  if (context === undefined) {
    throw new Error('useGlobalSidebar must be used within a GlobalSidebarProvider');
  }
  return context;
}
