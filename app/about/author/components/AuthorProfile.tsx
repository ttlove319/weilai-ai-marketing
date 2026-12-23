
'use client';

import { useEffect, useState, useRef } from 'react';
import HeroSection from './HeroSection';
import AboutSection from './AboutSection';
import SkillsSection from './SkillsSection';
import ProjectsSection from './ProjectsSection';
import { AuthorData, defaultAuthorData } from '../data';
import ContactClient from '@/app/contact/ContactClient';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronUp } from 'lucide-react';

interface AuthorProfileProps {
  initialData?: any; // JSON from Prisma
  avatar?: string | null;
}

/**
 * 合并服务端数据与默认值。
 * 关键：必须在 useState 的初始值里就用上 initialData —— 否则 SSR 输出的是
 * defaultAuthorData 的占位内容（Alex Chen / 5+ 年经验），爬虫只能看到假数据。
 */
function mergeAuthorData(raw?: any): AuthorData {
  if (raw && (raw.hero || raw.about)) {
    return { ...defaultAuthorData, ...raw };
  }
  return defaultAuthorData;
}

export default function AuthorProfile({ initialData, avatar }: AuthorProfileProps) {
  const [data, setData] = useState<AuthorData>(() => mergeAuthorData(initialData));
  const [showContact, setShowContact] = useState(false);
  const contactRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialData && (initialData.hero || initialData.about)) {
      setData((prev) => ({ ...prev, ...initialData }));
    }
  }, [initialData]);

  useEffect(() => {
    // Observer to detect when user reaches bottom of Author Profile
    const options = {
      root: null,
      rootMargin: '0px',
      threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setShowContact(true);
        }
      });
    }, options);

    if (triggerRef.current) {
      observer.observe(triggerRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (showContact && contactRef.current) {
      setTimeout(() => {
         contactRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [showContact]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setShowContact(false); // Hide contact section when going back up
  };

  return (
    <div className="min-h-screen bg-[#02103d] text-white">
      {/* Author Content */}
      <div className="relative z-10 bg-[#02103d] pb-20">
        <HeroSection data={data.hero} avatar={avatar} stats={data.skills.stats} />
        <AboutSection data={data.about} />
        <SkillsSection data={data.skills} />
        <ProjectsSection data={data.projects} />
        
        {/* Trigger for Lazy Load */}
        <div ref={triggerRef} className="h-20 w-full flex items-center justify-center text-gray-500 opacity-50">
           {!showContact && (
             <div className="animate-bounce flex flex-col items-center gap-2">
               <span className="text-sm">继续滑动以联系我</span>
               <ChevronUp className="rotate-180" size={20} />
             </div>
           )}
        </div>
      </div>

      {/* Contact Section (Lazy Loaded / Revealed) */}
      <AnimatePresence>
        {showContact && (
          <motion.div
            ref={contactRef}
            initial={{ opacity: 0, y: '100vh' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100vh' }}
            transition={{ type: "spring", stiffness: 50, damping: 20 }}
            className="min-h-screen relative z-20 bg-[#02103d] border-t border-slate-900"
          >
             <div className="relative">
                <button 
                  onClick={scrollToTop}
                  className="absolute top-8 right-8 p-3 bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md transition-all z-50 group border border-white/10"
                  title="返回顶部"
                >
                  <ChevronUp size={24} className="text-white group-hover:-translate-y-1 transition-transform" />
                </button>
                <ContactClient onNavigateToAuthor={scrollToTop} />
              </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
