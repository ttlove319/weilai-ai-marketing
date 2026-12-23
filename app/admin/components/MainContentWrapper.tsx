"use client";

import React from 'react';
import { useSidebar } from '../context/SidebarContext';

export default function MainContentWrapper({ children }: { children: React.ReactNode }) {
  const { isCollapsed } = useSidebar();

  return (
    <div className={`flex flex-col h-full transition-all duration-300 ${isCollapsed ? 'pl-20' : 'pl-64'}`}>
      {children}
    </div>
  );
}
