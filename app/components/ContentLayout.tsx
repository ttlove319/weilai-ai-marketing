'use client';

import React from 'react';
import { useGlobalSidebar } from '../context/GlobalSidebarContext';

interface ContentLayoutProps {
  children: React.ReactNode;
  className?: string;
}

export default function ContentLayout({ children, className = '' }: ContentLayoutProps) {
  const { isSidebarCollapsed } = useGlobalSidebar();
  
  return (
    <div className={`w-full relative transition-all duration-500 pb-20 md:pb-0 ${isSidebarCollapsed ? 'md:pl-20' : 'md:pl-72'} ${className}`}>
      {children}
    </div>
  );
}
