'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { GestureType, Point, HandFlowState } from '@/components/hand-flow/types';

interface HandFlowBridgeProps {
  enabled: boolean;
}

export default function HandFlowBridge({ enabled }: HandFlowBridgeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [navRoutes, setNavRoutes] = useState<string[]>([]);
  const lastHoveredRef = useRef<Element | null>(null);
  const pathnameRef = useRef(pathname);

  // Sync pathname
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // Load navigation
  useEffect(() => {
    const fetchNav = async () => {
      try {
        const res = await fetch('/api/navigation');
        if (!res.ok) return;
        const data = await res.json();
        
        const mainItems = data.filter((n: any) => (!n.position || n.position === 'main') && !n.parentId)
                              .sort((a: any, b: any) => a.order - b.order);
        
        const routes: string[] = [];
        mainItems.forEach((item: any) => {
           if (item.href && item.href !== '#' && !item.href.startsWith('#')) routes.push(item.href);
           const children = data.filter((n: any) => n.parentId === item.id)
                                .sort((a: any, b: any) => a.order - b.order);
           children.forEach((child: any) => {
               if (child.href && child.href !== '#' && !child.href.startsWith('#')) routes.push(child.href);
           });
        });
        setNavRoutes(routes);
      } catch (e) {
        // console.error("HandFlowBridge: Failed to load navigation", e);
      }
    };
    fetchNav();
  }, []);

  const handleSwipe = (gesture: GestureType) => {
    // console.log('HandFlowBridge: handleSwipe', gesture, 'navRoutes:', navRoutes);
    switch (gesture) {
      case 'SWIPE_LEFT':
        if (navRoutes.length > 0) {
           const currentPath = pathnameRef.current || '/';
           const currentIndex = navRoutes.indexOf(currentPath);
           // console.log('HandFlowBridge: currentPath', currentPath, 'currentIndex', currentIndex);
           if (currentIndex !== -1 && currentIndex < navRoutes.length - 1) {
               // console.log('HandFlowBridge: pushing next route', navRoutes[currentIndex + 1]);
               router.push(navRoutes[currentIndex + 1]);
           } else if (currentIndex === -1 && currentPath === '/') {
               // console.log('HandFlowBridge: pushing first route', navRoutes[0]);
               router.push(navRoutes[0]);
           }
        }
        break;
      case 'SWIPE_RIGHT':
        router.back();
        break;
      case 'SWIPE_UP':
        window.scrollBy({ top: window.innerHeight * 0.5, behavior: 'smooth' });
        break;
      case 'SWIPE_DOWN':
        window.scrollBy({ top: -window.innerHeight * 0.5, behavior: 'smooth' });
        break;
    }
  };

  const handleCursor = (cursor: Point) => {
    const x = cursor.x * window.innerWidth;
    const y = cursor.y * window.innerHeight;
    const el = document.elementFromPoint(x, y);
    
    if (el !== lastHoveredRef.current) {
      if (lastHoveredRef.current) {
        lastHoveredRef.current.classList.remove('hand-hover-active');
        lastHoveredRef.current.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
      }
      if (el) {
        el.classList.add('hand-hover-active');
        el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      }
      lastHoveredRef.current = el;
    }
  };

  const handleClick = (cursor: Point) => {
    const x = cursor.x * window.innerWidth;
    const y = cursor.y * window.innerHeight;
    const el = document.elementFromPoint(x, y);
    
    if (el) {
      const clickable = el.closest('a, button, [role="button"], input[type="button"], input[type="submit"]');
      if (clickable) {
        (clickable as HTMLElement).click();
        return true;
      }
    }
    return false;
  };

  const shouldDisable = () => {
    // 1. Mobile Check
    if (window.innerWidth < 768) return true;

    // 2. Form/Input Check
    const activeEl = document.activeElement;
    if (activeEl && (
      activeEl.tagName === 'INPUT' || 
      activeEl.tagName === 'TEXTAREA' || 
      activeEl.getAttribute('contenteditable') === 'true'
    )) {
      return true;
    }

    // 3. Path Check (Blacklist)
    const disabledPaths = ['/login', '/register', '/admin'];
    if (pathnameRef.current && disabledPaths.some(p => pathnameRef.current!.startsWith(p))) {
      return true;
    }

    return false;
  };

  useEffect(() => {
    if (!enabled) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'HANDFLOW_UPDATE') {
        const { state, gesture, cursor } = event.data.payload;

        // Global state sync
        if (state === 'ACTIVE') {
          document.body.classList.add('gesture-mode-active');
        } else if (state !== 'DETECTING') {
          document.body.classList.remove('gesture-mode-active');
        }

        if (state !== 'ACTIVE' || shouldDisable()) return;

        if (gesture === 'FIST') {
          router.push('/');
        } else if (gesture.startsWith('SWIPE')) {
          handleSwipe(gesture);
        } else if (gesture === 'CLICK') {
          const clicked = cursor ? handleClick(cursor) : false;
          if (!clicked) {
            handleSwipe('SWIPE_LEFT');
          }
        } else if (cursor) {
          handleCursor(cursor);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      document.body.classList.remove('gesture-mode-active');
    };
  }, [enabled, navRoutes, router]);

  if (!enabled) return null;

  return (
    <div id="handflow-bridge-container">
      <iframe
        src="/handflow"
        className="fixed inset-0 w-full h-full border-none pointer-events-none z-[9999]"
        allow="camera"
        title="HandFlow System"
      />
      <style dangerouslySetInnerHTML={{ __html: `
        .hand-hover-active {
          outline: none !important;
          background-color: rgba(6, 182, 212, 0.1) !important;
          box-shadow: 0 0 25px 5px rgba(6, 182, 212, 0.4) !important;
          transition: all 0.3s ease !important;
        }
        
        .gesture-mode-active a, 
        .gesture-mode-active button {
          cursor: none !important;
        }
      `}} />
    </div>
  );
}
