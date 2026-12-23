"use client";

import { useEffect, useRef, useState } from "react";
import { ContentData } from "../types";
import ContentModal from "./ContentModal";
import AIImageEditor from "./AIImageEditor";
import LatestNews from "./LatestNews";
import { ActivityItem } from "../actions/get-recent-activities";
import { Sparkles, Command } from 'lucide-react';

interface HomeClientProps {
  heroData: ContentData['hero'];
  icp?: string;
  recentActivities?: ActivityItem[];
}

export default function HomeClient({ heroData, icp, recentActivities = [] }: HomeClientProps) {
  const h1Ref = useRef<HTMLHeadingElement>(null);
  // Store mouse percentage (0-100)
  const mouseXRef = useRef(50);
  
  // Modal State for AI Image Editor
  const [showAIEditor, setShowAIEditor] = useState(false);
  
  // Command suggestions
  const suggestions = [
    "打开修图",
    "联系作者",
    "查看作品",
    "切换背景",
    "随便聊聊"
  ];
  const [currentSuggestion, setCurrentSuggestion] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSuggestion(prev => (prev + 1) % suggestions.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Listen for global events from AIInteractionSystem
  useEffect(() => {
    const handleOpenModal = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail === 'image_editor') {
        setShowAIEditor(true);
      }
    };

    window.addEventListener('open-modal', handleOpenModal);
    return () => window.removeEventListener('open-modal', handleOpenModal);
  }, []);
  
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = e.clientX;
      const width = window.innerWidth;
      mouseXRef.current = (x / width) * 100;
    };

    window.addEventListener('mousemove', handleMouseMove);
    
    // Animation loop
    let animationFrameId: number;
    let autoOffset = 0;

    const render = () => {
      // Speed of auto-scrolling
      autoOffset += 0.5; 
      
      if (h1Ref.current) {
        // On mobile, let the CSS animation handle the background position (vertical flow)
        if (window.innerWidth < 768) {
          h1Ref.current.style.backgroundPosition = '';
        } else {
          // On desktop, use the JS parallax effect
          // Combine auto movement with mouse influence
          // The background is 300% wide.
          // We want to loop smoothly. 
          // A simple incrementing position works if the gradient is seamless.
          const combinedPos = (autoOffset + mouseXRef.current * 0.5) % 300; // Increased modulus to match larger bg
          h1Ref.current.style.backgroundPosition = `${combinedPos}% 50%`;
        }
      }
      
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  const toggleListening = () => {
    // Legacy: No-op
  };

  return (
    <div className="relative flex-1 text-white overflow-hidden font-sans flex flex-col justify-center items-center w-full" suppressHydrationWarning>
      {/* Voice-Triggered Modal */}
      <ContentModal 
        isOpen={showAIEditor} 
        onClose={() => setShowAIEditor(false)}
        title="AI 智能修图 (语音模式)"
        content={
            <div className="h-[600px]">
                <AIImageEditor voiceCommand="" />
            </div>
        }
      />

      {/* 3. 主要内容区域 */}
      <div className="relative z-10 container mx-auto px-6 pt-32 flex justify-center -mt-[200px]" suppressHydrationWarning>
        <div className="w-full max-w-3xl mx-auto flex flex-col items-center justify-center text-center" suppressHydrationWarning>
          <h1 
            ref={h1Ref}
            className="text-6xl md:text-8xl font-extrabold mb-6 text-white whitespace-pre-line pb-2 mobile-title-gradient"
            suppressHydrationWarning
          >
            {heroData?.title || "Creative AI\nPortfolio"}
          </h1>

          <p className="text-lg md:text-xl text-gray-300 leading-relaxed mb-8 whitespace-pre-line" suppressHydrationWarning>
            {heroData?.subtitle || "这是一个由代码驱动的沉浸式空间。\n点击右侧的语音球，或者使用顶部的菜单来探索。"}
          </p>

          <LatestNews items={recentActivities} />
        </div>
      </div>
    </div>
  );
}
