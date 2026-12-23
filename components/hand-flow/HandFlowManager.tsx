'use client';

import React, { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { useRouter, usePathname } from 'next/navigation';
import { HandFlowState, GestureType, HandFlowConfig, Point } from './types';
import { GestureRecognizer } from './HandGestureLogic';
import VisualFeedback from './VisualFeedback';

// Minimal MediaPipe typings to avoid direct imports
interface Handedness {
  index: number;
  score: number;
  label: 'Right' | 'Left';
}
type NormalizedLandmark = { x: number; y: number; z: number; visibility?: number };
type NormalizedLandmarkList = NormalizedLandmark[];
type NormalizedLandmarkListList = NormalizedLandmarkList[];
interface Results {
  multiHandLandmarks: NormalizedLandmarkListList;
  multiHandWorldLandmarks: any;
  multiHandedness: Handedness[];
  image: any;
}
const CONFIG: HandFlowConfig = {
  activationDuration: 3000,
  cooldownDuration: 1000,
  swipeThreshold: 0.2,
  scrollSpeed: 15,
  enableCursor: true,
  inactivityTimeout: 30000, // 30s timeout
};

export default function HandFlowManager() {
  const router = useRouter();
  const pathname = usePathname();
  const videoRef = useRef<HTMLVideoElement>(null);
  const recognizer = useRef(new GestureRecognizer());
  
  // State
  const [state, setState] = useState<HandFlowState>('IDLE');
  const [gesture, setGesture] = useState<GestureType>('NONE');
  const [cursor, setCursor] = useState<Point | undefined>(undefined);
  const [isHovering, setIsHovering] = useState(false);
  const [activationProgress, setActivationProgress] = useState(0);
  const [handsLibLoaded, setHandsLibLoaded] = useState(false);
  const [navRoutes, setNavRoutes] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  // Internal refs
  const stateRef = useRef<HandFlowState>('IDLE');
  const activationStartRef = useRef<number | null>(null);
  const lastHoveredRef = useRef<Element | null>(null);
  const isCooldownRef = useRef(false);
  const pathnameRef = useRef(pathname);
  const lastGestureTimeRef = useRef<number>(Date.now());

  // Check for inactivity
  useEffect(() => {
    if (state !== 'ACTIVE') return;
    
    const checkInterval = setInterval(() => {
        const now = Date.now();
        const timeout = CONFIG.inactivityTimeout || 30000;
        if (now - lastGestureTimeRef.current > timeout) {
            setState('IDLE');
            stateRef.current = 'IDLE';
            setGesture('NONE');
            setCursor(undefined);
        }
    }, 1000);

    return () => clearInterval(checkInterval);
  }, [state]);

  // Load navigation for gesture routing
  useEffect(() => {
    setMounted(true);
    const fetchNav = async () => {
      if (typeof window === 'undefined') return;
      try {
        const res = await fetch('/api/navigation');
        if (!res.ok) return;
        const data = await res.json();
        
        // Flatten navigation structure: Main items (sorted) -> Children (sorted)
        const mainItems = data.filter((n: any) => (!n.position || n.position === 'main') && !n.parentId)
                              .sort((a: any, b: any) => a.order - b.order);
        
        const routes: string[] = [];
        
        mainItems.forEach((item: any) => {
           // Add parent if it's a valid page
           if (item.href && item.href !== '#' && !item.href.startsWith('#')) {
               routes.push(item.href);
           }
           
           // Add children
           const children = data.filter((n: any) => n.parentId === item.id)
                                .sort((a: any, b: any) => a.order - b.order);
           
           children.forEach((child: any) => {
               if (child.href && child.href !== '#' && !child.href.startsWith('#')) {
                   routes.push(child.href);
               }
           });
        });
        
        setNavRoutes(routes);
      } catch (e) {
        console.error("HandFlow: Failed to load navigation", e);
      }
    };
    
    fetchNav();
  }, []);

  // Sync pathname ref
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // Dispatch state changes and sync with parent if in iframe
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hand-gesture-status', { detail: state }));
      
      // Toggle body class for global styling
      if (state === 'ACTIVE') {
        document.body.classList.add('gesture-mode-active');
      } else if (state !== 'DETECTING') {
        document.body.classList.remove('gesture-mode-active');
      }

      // postMessage to parent if in iframe
      if (window.self !== window.top) {
        window.parent.postMessage({
          type: 'HANDFLOW_UPDATE',
          payload: {
            state,
            gesture,
            cursor,
            activationProgress,
            isHovering
          }
        }, '*');
      }
    }
  }, [state, gesture, cursor, activationProgress, isHovering]);

  // Safety Check
  const shouldDisable = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return true;
    
    // If in iframe, we don't disable based on parent's path or active elements here,
    // the parent will stop sending data or the iframe will just keep running.
    // However, mobile check still applies.
    if (window.innerWidth < 768) return true;

    // If NOT in iframe, keep the original safety checks
    if (window.self === window.top) {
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
    }

    return false;
  };

  const handleStateLogic = (gesture: GestureType, cursor?: Point) => {
    const now = Date.now();
    if (isCooldownRef.current) return;

    // If in iframe, we only handle state transitions, 
    // the actual actions (navigation, scrolling) are handled by the parent
    if (window.self !== window.top) {
      switch (stateRef.current) {
        case 'IDLE':
          if (gesture === 'OPEN_PALM') {
            stateRef.current = 'DETECTING';
            setState('DETECTING');
            activationStartRef.current = now;
          }
          break;

        case 'DETECTING':
          if (gesture !== 'OPEN_PALM') {
            stateRef.current = 'IDLE';
            setState('IDLE');
            activationStartRef.current = null;
            setActivationProgress(0);
          } else {
            if (activationStartRef.current) {
              const elapsed = now - activationStartRef.current;
              const progress = Math.min((elapsed / CONFIG.activationDuration) * 100, 100);
              setActivationProgress(progress);

              if (elapsed >= CONFIG.activationDuration) {
                stateRef.current = 'ACTIVE';
                setState('ACTIVE');
                lastGestureTimeRef.current = now;
                activationStartRef.current = null;
              }
            }
          }
          break;

        case 'ACTIVE':
          lastGestureTimeRef.current = now;
          if (gesture === 'FIST' || gesture.startsWith('SWIPE') || gesture === 'CLICK') {
            triggerCooldown();
          }
          break;
      }
      return;
    }

    // Original logic for direct use
    switch (stateRef.current) {
      case 'IDLE':
        if (gesture === 'OPEN_PALM') {
          stateRef.current = 'DETECTING';
          setState('DETECTING');
          activationStartRef.current = now;
        }
        break;

      case 'DETECTING':
        if (gesture !== 'OPEN_PALM') {
          stateRef.current = 'IDLE';
          setState('IDLE');
          activationStartRef.current = null;
          setActivationProgress(0);
        } else {
          if (activationStartRef.current) {
            const elapsed = now - activationStartRef.current;
            const progress = Math.min((elapsed / CONFIG.activationDuration) * 100, 100);
            setActivationProgress(progress);

            if (elapsed >= CONFIG.activationDuration) {
              stateRef.current = 'ACTIVE';
              setState('ACTIVE');
              lastGestureTimeRef.current = now; // Reset inactivity timer on activation
              activationStartRef.current = null;
              triggerFeedback('ACTIVATED');
            }
          }
        }
        break;

      case 'ACTIVE':
        // Update activity timer as long as hand is detected
        lastGestureTimeRef.current = now;

        if (gesture === 'FIST') {
          router.push('/');
          triggerCooldown();
        } else if (gesture.startsWith('SWIPE')) {
          handleSwipe(gesture);
          triggerCooldown();
        } else if (gesture === 'CLICK') {
          // Double click triggers next page navigation
          handleSwipe('SWIPE_LEFT');
          triggerFeedback('CLICK');
          triggerCooldown();
        } else if (CONFIG.enableCursor && cursor) {
          handleCursor(cursor, gesture);
        }
        break;
      
      case 'COOLDOWN':
        break;
    }
  };

  const triggerCooldown = () => {
    isCooldownRef.current = true;
    // Optional: Visual indication of cooldown
    setTimeout(() => {
      isCooldownRef.current = false;
    }, CONFIG.cooldownDuration);
  };

  const handleSwipe = (gesture: GestureType) => {
    switch (gesture) {
      case 'SWIPE_LEFT':
        // Navigate to next page in the menu sequence
        if (navRoutes.length > 0) {
           const currentPath = pathnameRef.current || '/';
           // Find current index
           const currentIndex = navRoutes.indexOf(currentPath);
           
           if (currentIndex !== -1 && currentIndex < navRoutes.length - 1) {
               router.push(navRoutes[currentIndex + 1]);
           } else if (currentIndex === -1 && currentPath === '/') {
               // If on homepage but homepage is not in the list, go to first item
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

  const handleCursor = (cursor: Point, gesture: GestureType) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const x = cursor.x * window.innerWidth;
    const y = cursor.y * window.innerHeight;
    const el = document.elementFromPoint(x, y);
    
    // Determine if hovering over interactive element
    let interactive = false;
    if (el) {
        const clickable = el.closest('a, button, [role="button"], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (clickable) {
            interactive = true;
        } else {
             const style = window.getComputedStyle(el);
             if (style.cursor === 'pointer') interactive = true;
        }
    }
    setIsHovering(interactive);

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

  const triggerFeedback = (type: string) => {
    // Placeholder for additional sound/haptic feedback
  };

  // Initialize MediaPipe via globals after scripts loaded
    useEffect(() => {
    if (!handsLibLoaded) return;
    let hands: any | null = null;
    let animationFrameId: number;
    let stream: MediaStream | null = null;
    let isMounted = true;

    const onResults = (results: Results) => {
      if (!isMounted) return;
      
      if (shouldDisable()) {
         if (stateRef.current !== 'IDLE') {
             stateRef.current = 'IDLE';
             setState('IDLE');
             setGesture('NONE');
             setCursor(undefined);
         }
         return;
      }

      if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
        if (stateRef.current !== 'IDLE') {
           setGesture('NONE');
           setCursor(undefined);
           
           if (stateRef.current === 'DETECTING') {
             stateRef.current = 'IDLE';
             setState('IDLE');
             setActivationProgress(0);
             activationStartRef.current = null;
           }
        }
        return;
      }

      const landmarks = results.multiHandLandmarks[0];
      const result = recognizer.current.process(landmarks);
      
      const currentGesture = result.gesture;
      const currentCursor = result.cursor; 

      // Mirror X
      if (currentCursor) {
        currentCursor.x = 1 - currentCursor.x;
      }

      setGesture(currentGesture);
      setCursor(currentCursor);

      handleStateLogic(currentGesture, currentCursor);
    };

    const processVideo = async () => {
      if (!videoRef.current || !hands || !isMounted) return;
      
      if (videoRef.current.readyState >= 2) { // HAVE_CURRENT_DATA
        try {
          await hands.send({ image: videoRef.current });
        } catch (e) {
          // Ignore transient errors
        }
      }
      
      if (isMounted) {
        animationFrameId = requestAnimationFrame(processVideo);
      }
    };

    const init = async () => {
      if (!videoRef.current) return;

      const HandsCtor = (window as any).Hands;
      if (!HandsCtor) return;

      hands = new HandsCtor({
        locateFile: (file: string) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`;
        }
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
      });

      hands.onResults(onResults);

      const startCamera = async (retries = 3) => {
          if (!isMounted) return;
          try {
            // Stop any existing stream first
            if (videoRef.current?.srcObject) {
              const oldStream = videoRef.current.srcObject as MediaStream;
              oldStream.getTracks().forEach(track => track.stop());
              videoRef.current.srcObject = null;
              // Give a brief moment for the browser to release the camera
              await new Promise(r => setTimeout(r, 200));
            }

            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                width: { ideal: 640 },
                height: { ideal: 480 },
                facingMode: 'user'
              }
            });

            if (!isMounted) {
               stream.getTracks().forEach(track => track.stop());
               return;
            }

            if (videoRef.current) {
               videoRef.current.srcObject = stream;
               await videoRef.current.play();
               
               // Start processing loop
               processVideo();
            }

          } catch (err: any) {
            const isRecoverable = err.name === 'NotReadableError' || err.name === 'TrackStartError' || err.message?.includes('Device in use');
            
            if (retries > 0 && isRecoverable) {
               console.warn(`Camera unavailable (${err.name}), retrying... (${retries} attempts left)`);
               await new Promise(r => setTimeout(r, 2000));
               await startCamera(retries - 1);
            } else {
               console.error("Failed to acquire camera feed:", err);
               if (isRecoverable) {
                   console.warn("Camera is in use by another application or tab.");
               }
            }
          }
        };

        await startCamera();
    };

    init();

    return () => {
      isMounted = false;
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (hands) {
          try { hands.close(); } catch(e) { console.error("Error closing hands:", e); }
      }
      
      if (stream) {
          stream.getTracks().forEach(track => track.stop());
      }
      
      if (videoRef.current && videoRef.current.srcObject) {
          const s = videoRef.current.srcObject as MediaStream;
          s.getTracks().forEach(track => track.stop());
          videoRef.current.srcObject = null;
      }
    };
  }, [handsLibLoaded]);

  // If disabled, we might want to hide feedback, handled by state='IDLE' logic in loop

  if (!mounted) return null;

  return (
    <>
      <Script
        src="https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js"
        strategy="afterInteractive"
        onLoad={() => setHandsLibLoaded(true)}
      />
      {/* Camera Utils not needed anymore */}
      <video ref={videoRef} className="hidden" playsInline />
      <VisualFeedback 
        state={state} 
        gesture={gesture} 
        cursor={cursor}
        activationProgress={activationProgress}
        isHovering={isHovering}
      />
      <style>{`
        .hand-hover-active {
          outline: none;
          background-color: rgba(6, 182, 212, 0.05);
          box-shadow: 0 0 25px 5px rgba(6, 182, 212, 0.4);
          cursor: pointer;
          transition: all 0.3s ease;
        }
      `}</style>
    </>
  );
}
