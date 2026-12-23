'use client';

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import ClientErrorBoundary from "./ClientErrorBoundary";
import HandFlowBridge from './HandFlowBridge';

// Load components dynamically with ssr: false to prevent hydration errors and build issues
const OrbAIChat = dynamic(() => import("./OrbAIChat"), { ssr: false });

export default function ClientLayoutWrapper({ initialHandFlowEnabled = true }: { initialHandFlowEnabled?: boolean }) {
  const [isMounted, setIsMounted] = useState(false);
  const [handFlowEnabled, setHandFlowEnabled] = useState(initialHandFlowEnabled);
  const pathname = usePathname();

  useEffect(() => {
    // console.log('ClientLayoutWrapper: Mounted, pathname:', pathname);
    setIsMounted(true);
    // If initialHandFlowEnabled is provided, we might not need to fetch, 
    // but fetching ensures we have the latest client-side state if it changes without reload.
    // However, to avoid double-state flip, we use the prop as initial state.
    
    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          setHandFlowEnabled(data.handFlowEnabled ?? true);
        }
      } catch (e) {
        // console.error("Failed to fetch settings for HandFlow:", e);
      }
    };
    fetchSettings();
  }, []);

  if (!isMounted) {
    return null;
  }

  // Prevent infinite recursion on the handflow page itself
  // Also disable on admin pages to avoid interference
  if (pathname === '/handflow' || pathname.startsWith('/admin') || pathname.startsWith('/cs/') || pathname === '/install') {
    return null;
  }

  return (
    <>
      <ClientErrorBoundary>
        <OrbAIChat isStandalone={false} />
      </ClientErrorBoundary>
      <ClientErrorBoundary>
        <HandFlowBridge enabled={handFlowEnabled} />
      </ClientErrorBoundary>
    </>
  );
}
