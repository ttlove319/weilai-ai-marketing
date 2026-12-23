"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { BackgroundConfig } from '../types';

// src/app/components/BackgroundLayer.jsx
export default function BackgroundLayer({ config }: { config?: BackgroundConfig }) {
  const pathname = usePathname();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!config || !config.items || config.items.length <= 1) return;
    if (config.type === 'html') return;

    const item = config.items[currentIndex];
    const duration = item?.duration || 5000;

    const timer = setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % config.items.length);
    }, duration);

    return () => clearTimeout(timer);
  }, [config, currentIndex]);

  // Disable background on HandFlow page (often used in iframe)
  if (pathname === '/handflow') return null;

  // Helper to determine if content is video
  const isVideo = (url: string, type?: string, globalType?: string) => {
    if (!url) return type === 'video' || (!type && globalType === 'video');
    const isVideoExt = /\.(mp4|webm|ogg|mov|avi|mkv)$/i.test(url);
    const isImageExt = /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(url);
    
    if (isVideoExt) return true;
    if (isImageExt) return false;
    
    // Fallback to type
    return type === 'video' || (!type && globalType === 'video');
  };

  // Check for home page background
  const isHomePage = pathname === '/';
  const homeConfig = config?.homePage;

  if (isHomePage && homeConfig?.enabled) {
      if (homeConfig.type === 'html') {
          return (
            <div className="site-background-layer fixed top-0 left-0 w-full h-full -z-10">
              <iframe
                title="Home Background"
                srcDoc={homeConfig.htmlContent}
                className="w-full h-full border-none"
                sandbox="allow-scripts"
              />
              <div className="absolute inset-0 bg-black/20 pointer-events-none" />
            </div>
          );
      }
      
      // Image or Video
      const isHomeVideo = isVideo(homeConfig.url || '', homeConfig.type);

      return (
        <div className="site-background-layer fixed top-0 left-0 w-full h-full -z-10 overflow-hidden bg-[#02103d]">
             <div className="absolute inset-0">
                    {isHomeVideo ? (
                         <video
                            src={homeConfig.url}
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                        />
                    ) : (
                    <Image
                        src={homeConfig.url || ''}
                        alt="Home Background"
                        fill
                        className="object-cover"
                        priority
                    />
                )}
             </div>
             <div className="absolute inset-0 bg-black/40 pointer-events-none z-10" />
        </div>
      );
  }

  // 这里模拟一个用户上传的简单 HTML 背景（流动的渐变色）
  const demoHtml = `
    <html>
      <style>
        body { margin: 0; overflow: hidden; background: #02103d; }
        .blob {
          position: absolute;
          width: 500px; height: 500px;
          background: linear-gradient(180deg, #1d2f7c, #101d56);
          border-radius: 50%;
          filter: blur(80px);
          animation: move 10s infinite alternate;
          opacity: 0.6;
        }
        @keyframes move {
          from { transform: translate(-20%, -20%); }
          to { transform: translate(20%, 20%); }
        }
      </style>
      <body>
        <div class="blob" style="top: 20%; left: 30%;"></div>
        <div class="blob" style="top: 60%; left: 60%; background: #0070f3; animation-duration: 15s;"></div>
      </body>
    </html>
  `;

  // Use default if no config or html type with no content
  if (!config || (config.type === 'html' && !config.htmlContent) || (config.type !== 'html' && (!config.items || config.items.length === 0))) {
      return (
        <div className="site-background-layer fixed top-0 left-0 w-full h-full -z-10">
          <iframe
            title="User Background"
            srcDoc={demoHtml} // 关键点：使用 srcDoc 直接渲染 HTML 代码
            className="w-full h-full border-none"
            sandbox="allow-scripts" // 安全沙箱，只允许脚本运行，不允许弹出窗口等
          />
          {/* 遮罩层：为了让前面的文字看得更清楚，加一层淡淡的黑纱 */}
          <div className="absolute inset-0 bg-black/20 pointer-events-none" />
        </div>
      );
  }

  if (config.type === 'html') {
    return (
        <div className="site-background-layer fixed top-0 left-0 w-full h-full -z-10">
          <iframe
            title="User Background"
            srcDoc={config.htmlContent} 
            className="w-full h-full border-none"
            sandbox="allow-scripts" 
          />
          <div className="absolute inset-0 bg-black/20 pointer-events-none" />
        </div>
      );
  }

  return (
    <div className="site-background-layer fixed top-0 left-0 w-full h-full -z-10 overflow-hidden bg-[#02103d]">
        {config.items.map((item, index) => {
            const isActive = index === currentIndex;
            const isItemVideo = isVideo(item.url, item.type, config.type);
            
            return (
                <div
                    key={item.id}
                    className={`absolute inset-0 transition-opacity duration-1000 ${isActive ? 'opacity-100' : 'opacity-0'}`}
                    style={{ zIndex: isActive ? 1 : 0 }}
                >
                    {isItemVideo ? (
                        item.url ? (
                             <video
                                src={item.url}
                                autoPlay
                                muted
                                loop
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover"
                            />
                        ) : null
                    ) : (
                        <img
                            src={item.url}
                            alt="Background"
                            className="w-full h-full object-cover"
                        />
                    )}
                </div>
            );
        })}
        {/* 遮罩层 */}
        <div className="absolute inset-0 bg-black/40 pointer-events-none z-10" />
    </div>
  );
}
