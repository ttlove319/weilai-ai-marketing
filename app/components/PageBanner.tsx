'use client';

import { useGlobalSidebar } from '../context/GlobalSidebarContext';

interface PageBannerProps {
  banner?: string;
  title: string;
  description: string;
}

export default function PageBanner({ banner, title, description }: PageBannerProps) {
  const { isSidebarCollapsed } = useGlobalSidebar();

  return (
    <div className="relative w-full h-[200px] md:h-[300px] overflow-hidden bg-[#02103d]">
      {banner && (
        <>
          <div 
            className="absolute inset-0 w-full h-full"
            style={{
              backgroundImage: `url(${banner})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          />
          <div className="absolute inset-y-0 left-0 w-[50%] bg-gradient-to-r from-[#02103d]/95 via-[#02103d]/60 to-transparent z-10" />
        </>
      )}
      
      <div className={`relative h-full z-20 flex items-center justify-center md:justify-start transition-all duration-500 px-6 ${isSidebarCollapsed ? 'md:pl-28' : 'md:pl-80'} md:pr-12`}>
          <div className="w-full max-w-4xl flex flex-col items-center md:items-start text-center md:text-left">
            <h1 
              className="page-banner-title relative text-4xl md:text-6xl font-bold mb-4 md:mb-6 tracking-tight drop-shadow-sm z-10" 
              style={{
                backgroundImage: 'linear-gradient(to right, #00FFCC, #00E5FF, #00B8FF, #0091FF, #E0FFFF)',
                backgroundSize: '100% 100%',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                color: 'transparent'
              }}
              suppressHydrationWarning
            >
              {title}
            </h1>
            <p className="relative text-white text-base md:text-xl max-w-2xl leading-relaxed z-10 " suppressHydrationWarning>
              {description}
            </p>
          </div>
      </div>
    </div>
  );
}
