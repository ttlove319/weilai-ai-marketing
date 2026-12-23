
import React, { useState, useEffect, useContext } from 'react';
import { SinglePage, ViewType } from '../types';
import { AudioContext } from '../App.tsx';

interface SinglePagesProps {
  onNavigate?: (view: ViewType) => void;
}

const FALLBACK_PAGES = [
  {
    id: 'ai-tools',
    slug: 'ai-tools',
    title: 'AI 工具箱',
    description: '提高效率的实用 AI 工具',
    icon: 'fa-toolbox',
    color: 'from-emerald-600 to-teal-700',
    subPages: [
      { title: '视频提取', description: '支持主流视频平台无水印视频提取与下载，一键保存高清原画。' },
      { title: '视频转文案', description: '智能提取视频语音内容，自动转换为高质量文案，支持多语言识别与总结。' }
    ]
  },
  {
    id: 'about-platform',
    slug: 'about-platform',
    title: '关于平台',
    description: '探索 AI Explorer 的核心价值与愿景',
    icon: 'fa-rocket',
    color: 'from-blue-600 to-indigo-700',
    subPages: [
      { title: '智能语音交互系统', description: '集成豆包、DeepSeek等大模型，支持实时语音对话、专业知识库问答及站内指令执行。' },
      { title: '手势隔空交互系统', description: '基于 HandFlow 技术，支持手掌激活、滑动手势翻页、握拳返回等沉浸式交互体验。' },
      { title: '定时文章采集系统', description: '支持多源站点定时采集，设定不同任务执行自动抓取，助力内容快速填充。' },
      { title: '文章自动改写系统', description: 'AI 驱动的内容创作，支持根据链接或标题自动采集、改写并扩写，确保内容原创性。' },
      { title: '标题自动创建文章', description: '输入一个话题即可自动生成高质量文章标题、摘要及详细正文内容。' },
      { title: '智能客服系统', description: '全渠道消息记录，支持 AI 自动回复与人工客服实时介入，带语音播报功能。' },
      { title: '网站访问统计系统', description: '内置精细化统计，包含今日浏览量、来路分析、受访页面等实时数据监控。' },
      { title: 'RBAC 权限管理系统', description: '精细化角色权限访问控制，支持用户、角色及权限编码的灵活配置与安全管理。' },
      { title: '系统一键升级系统', description: '支持在线检查新版本，一键自动化完成系统更新、依赖安装与数据库迁移。' },
      { title: '多端响应式布局', description: '基于 Tailwind CSS 完美适配 PC、平板及移动端，提供一致的视觉与交互体验。' },
      { title: '素材管理中心', description: '统一管理图片、视频、音频等资源，支持分类存储、批量上传与可视化预览。' },
      { title: '各种AI小工具等', description: '内置 AI 图片编辑、视频解析。后续将上线 Markdown 转 Word 等更多实用工具。' }
    ]
  },
  {
    id: 'about-author',
    slug: 'about-author',
    title: '关于作者',
    description: '了解创造者的故事与初衷',
    icon: 'fa-user-astronaut',
    color: 'from-purple-600 to-pink-700',
    subPages: [
      { title: '个人简介', description: '我是一名热衷于人工智能和前端开发的工程师。致力于将前沿的 AI 技术与直观的用户界面相结合，创造出色的用户体验。' },
      { title: '开发历程', description: '从零开始构建，历经多次迭代，最终打造出这个集成了最新 AI 技术的智能平台。' },
      { title: '联系方式', description: '欢迎通过邮件或社交媒体与我联系，交流技术心得或合作机会。' }
    ]
  }
];

const SinglePages: React.FC<SinglePagesProps> = ({ onNavigate }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [pages, setPages] = useState<any[]>(FALLBACK_PAGES); // Use any to allow flexible structure
  const [loading, setLoading] = useState(true);
  const [expandedFeature, setExpandedFeature] = useState<{pageId: string, featureIndex: number} | null>(null);
  const { togglePlay, currentAudioUrl, isPlaying } = useContext(AudioContext);

  useEffect(() => {
    const fetchPages = async () => {
      setLoading(true);
      try {
        const slugs = ['ai-tools', 'about-platform', 'about-author'];
        const fetchedPages = [];

        // Check if DB fetch returned valid data, otherwise use fallback structure
        const isValidFeatures = (features: any[]) => {
            return Array.isArray(features) && features.length > 0;
        };

        for (const slug of slugs) {
          try {
            const res = await fetch(`/api/single-pages/${slug}`);
            let pageData = null;
            
            if (res.ok) {
              const data = await res.json();
              let features = [];
              try {
                features = typeof data.features === 'string' ? JSON.parse(data.features) : data.features;
              } catch (e) {
                console.error('Error parsing features:', e);
              }
              
              if (isValidFeatures(features)) {
                  pageData = {
                    id: data.id || slug,
                    slug: slug,
                    title: slug === 'about-platform' ? '关于平台' : (data.title || '关于作者'),
                description: data.description || (data.content ? data.content.substring(0, 30) + '...' : ''),
                    icon: slug === 'about-platform' ? 'fa-rocket' : 'fa-user-astronaut',
                    color: slug === 'about-platform' ? 'from-blue-600 to-indigo-700' : 'from-purple-600 to-pink-700',
                    subPages: features
                  };
              }
            }

            // If API failed or returned empty features, use fallback content
            if (!pageData) {
                const fallback = FALLBACK_PAGES.find(p => p.id === slug);
                if (fallback) {
                    pageData = fallback;
                }
            }
            
            if (pageData) {
                fetchedPages.push(pageData);
            }

          } catch (err) {
            console.warn(`Failed to fetch ${slug}, using fallback.`);
             const fallback = FALLBACK_PAGES.find(p => p.id === slug);
             if (fallback) {
                fetchedPages.push(fallback);
             }
          }
        }

        if (fetchedPages.length > 0) {
          setPages(fetchedPages);
        }
        // If fetch fails, we stick to initial FALLBACK_PAGES
      } catch (error) {
        console.error('Error in fetchPages:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPages();
  }, []);

  // Swipe Gesture Handling
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const minSwipeDistance = 50;

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe && activeIndex < pages.length - 1) {
      // Next Card
      setActiveIndex(prev => prev + 1);
    }
    if (isRightSwipe && activeIndex > 0) {
      // Prev Card
      setActiveIndex(prev => prev - 1);
    }
  };

  const activePage = pages[activeIndex] || pages[0];

  return (
    <div 
      className="h-full bg-[#050608] flex flex-col pt-10 overflow-hidden relative text-white pb-24 touch-pan-y"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <style>{`
        .vibrant-card {
          box-shadow: 0 30px 60px -12px rgba(0, 0, 0, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        
        .card-shine {
          background: linear-gradient(110deg, 
            transparent 0%, 
            rgba(255, 255, 255, 0.1) 45%, 
            rgba(255, 255, 255, 0.2) 50%, 
            rgba(255, 255, 255, 0.1) 55%, 
            transparent 100%);
          background-size: 200% 200%;
          animation: shine-sweep 8s infinite linear;
        }

        @keyframes shine-sweep {
          0% { background-position: -100% -100%; }
          100% { background-position: 100% 100%; }
        }

        .ambient-stars {
          background-image: radial-gradient(circle, #fff 1px, transparent 1px);
          background-size: 50px 50px;
          opacity: 0.1;
        }
        
        @keyframes float-gentle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        .animate-float { animation: float-gentle 5s ease-in-out infinite; }
      `}</style>

      {/* Background Decor */}
      <div className="absolute inset-0 ambient-stars pointer-events-none"></div>

      {/* Header Section: L1 and L2 Titles replacing Avatar and Date */}
      <header className="px-8 mb-6 relative z-10">
        <div className="flex flex-col">
          {/* First Line: Level 1 Title (Replacing Avatar) */}
          <div className="flex items-center space-x-4 mb-1">
            <div className={`w-1.5 h-10 rounded-full bg-gradient-to-b ${activePage.color || 'from-blue-500 to-indigo-600'} shadow-[0_0_15px_rgba(59,130,246,0.5)]`}></div>
            <h1 className="text-4xl font-black tracking-tighter uppercase leading-none bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">
              {activePage.slug === 'about-platform' ? '关于平台' : activePage.title}
            </h1>
          </div>
          
          {/* Second Line: Level 2 Title (Replacing Date) */}
          <div className="flex items-center space-x-3 pl-6">
            <div className="w-4 h-px bg-blue-500/50"></div>
            <h2 className="text-sm font-black text-blue-400 uppercase tracking-[0.4em] italic drop-shadow-sm">
              {activePage.subPages?.[0]?.title || 'Section Exploration'}
            </h2>
          </div>
        </div>

        {/* Status Mini Navigator */}
        <div className="flex space-x-2 mt-6 pl-6">
          {pages.map((_, i) => (
            <div 
              key={i} 
              className={`h-1.5 rounded-full transition-all duration-500 ${
                i === activeIndex ? 'w-10 bg-white shadow-[0_0_10px_white]' : 'w-2 bg-white/10'
              }`}
            ></div>
          ))}
        </div>
      </header>

      {/* Main Opaque Card Deck Interaction Area */}
      <div className="flex-1 relative flex items-center justify-center mb-2 overflow-visible">
        {pages.map((page, idx) => {
          const offset = idx - activeIndex;
          const isActive = idx === activeIndex;
          
          let translateX = 0;
          let translateY = 0;
          let rotateZ = 0;
          let scale = 1;
          let opacity = 1;

          if (offset === 0) {
            // Active card
            translateX = 0;
            translateY = 0;
            rotateZ = 0;
            scale = 1;
            opacity = 1;
          } else if (offset > 0) {
            // Stacked to the right with multi-color fanned effect
            translateX = offset * 45; 
            translateY = offset * 18; 
            rotateZ = offset * 12;     
            scale = 1 - (offset * 0.05);
            opacity = 1 - (offset * 0.15);
            if (offset > 3) opacity = 0;
          } else {
            // Exited card
            translateX = -250;
            translateY = -80;
            rotateZ = -20;
            opacity = 0;
          }

          const themeColor = page.color || 'from-indigo-600 to-blue-700';

          return (
            <div 
              key={page.id}
              onClick={() => setActiveIndex(idx)}
              className={`absolute w-[330px] h-[520px] transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer ${isActive ? 'animate-float' : ''}`}
              style={{
                transform: `translate3d(${translateX}px, ${translateY}px, 0) rotateZ(${rotateZ}deg) scale(${scale})`,
                zIndex: 50 - Math.abs(offset), // Using lower z-index values so global nav (z-1000) stays on top
                opacity: opacity
              }}
            >
              <div className={`h-full w-full bg-gradient-to-br ${themeColor} vibrant-card rounded-[3.5rem] p-6 relative flex flex-col overflow-hidden`}>
                {/* Opaque vibrant finish with subtle sweep shine */}
                <div className="absolute inset-0 card-shine pointer-events-none opacity-30"></div>
                
                {/* Card Content Header */}
                <div className="relative z-10 pt-2 flex flex-col mb-2">
                  {page.slug === 'about-author' ? (
                     <div className="flex items-center justify-between w-full pr-2">
                        <div className="flex items-center space-x-4 mb-2">
                           {/* Author Avatar - Extracted from subPages if available, or fallback icon */}
                           <div className={`w-16 h-16 rounded-full border-2 border-white/20 shadow-xl overflow-hidden shrink-0 bg-white/10 flex items-center justify-center relative ${isPlaying ? 'animate-[spin_8s_linear_infinite]' : ''}`}>
                              {(() => {
                                 const avatarItem = page.subPages?.find((s: any) => s.title === '头像' && s.description.startsWith('/'));
                                 return avatarItem ? (
                                   <img src={avatarItem.description} alt="Author" className="w-full h-full object-cover opacity-80" />
                                 ) : (
                                   <i className="fas fa-user-astronaut text-3xl text-white/50"></i>
                                 );
                              })()}
                           </div>
                           <div className="flex flex-col">
                              {/* Author Name - Extracted from subPages if available, or fallback title */}
                              <h2 className="text-3xl font-black tracking-tighter text-white drop-shadow-2xl leading-none">
                                 {(() => {
                                    const nameItem = page.subPages?.find((s: any) => s.title === '姓名');
                                    return nameItem ? nameItem.description : 'Mr.Dou';
                                 })()}
                              </h2>
                              <h3 className="text-[10px] font-bold text-white/70 uppercase tracking-widest italic mt-1 line-clamp-2">
                              {page.description || '独立开发者 / 全栈工程师'}
                            </h3>
                           </div>
                        </div>
                        
                        {/* Music Control */}
                        {(() => {
                           const musicItem = page.subPages?.find((s: any) => s.title === '背景音乐' && s.description.startsWith('/'));
                           if (!musicItem) return null;
                           return (
                             <button 
                               onClick={() => togglePlay(musicItem.description)}
                               className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/80 hover:bg-white/20 transition-all active:scale-95"
                             >
                               {isPlaying && currentAudioUrl === musicItem.description ? (
                                 <i className="fas fa-pause text-sm animate-pulse"></i>
                               ) : (
                                 <i className="fas fa-music text-sm"></i>
                               )}
                             </button>
                           );
                        })()}
                     </div>
                  ) : (
                     <>
                      <h2 className="text-2xl font-black tracking-tighter text-white drop-shadow-2xl leading-none mb-1">
                        {page.slug === 'about-platform' ? '关于平台' : page.title}
                      </h2>
                      <h3 className="text-[10px] font-bold text-white/70 uppercase tracking-widest italic line-clamp-2">
                         {page.description || '详细信息'}
                       </h3>
                     </>
                  )}
                </div>

                {/* Content Detail Area */}
                <div className="flex-1 flex flex-col relative z-10 overflow-hidden min-h-0 mt-2">
                  {page.subPages && page.subPages.length > 0 ? (
                    <div className={`${page.slug === 'about-author' ? 'flex flex-col space-y-3' : 'grid grid-cols-2 gap-2'} overflow-y-auto pr-1 h-full [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-thumb]:rounded-full pb-2`}>
                      {page.subPages.map((sub: any, i: number) => {
                        const isExpanded = expandedFeature?.pageId === page.id && expandedFeature?.featureIndex === i;
                        
                        // Filter out empty items in Author view (Avatar/Name are in header)
                        if (page.slug === 'about-author' && (sub.title === '头像' || sub.title === '姓名')) {
                          return null;
                        }
                        
                        return (
                          <React.Fragment key={i}>
                            {/* Inline Expand for Author View, Overlay for Platform View */}
                            {isExpanded && page.slug !== 'about-author' && (
                              <div 
                                className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in duration-200"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedFeature(null);
                                }}
                              >
                                <div 
                                  className="w-full max-w-sm bg-[#1a1a2e] border border-white/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden"
                                  onClick={e => e.stopPropagation()}
                                >
                                  <div className={`absolute inset-0 opacity-20 bg-gradient-to-br ${page.color || 'from-indigo-600 to-blue-700'}`}></div>
                                  <div className="relative z-10">
                                    <div className="flex items-center justify-between mb-4">
                                      <div className="flex items-center space-x-3">
                                        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white border border-white/10">
                                          <span className="font-black text-lg">{i + 1}</span>
                                        </div>
                                        <h3 className="text-xl font-bold text-white">{sub.title}</h3>
                                      </div>
                                      <button 
                                        onClick={() => setExpandedFeature(null)}
                                        className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:bg-white/20"
                                      >
                                        <i className="fas fa-times"></i>
                                      </button>
                                    </div>
                                    
                                    <div className="bg-white/5 rounded-2xl p-4 border border-white/5 max-h-[60vh] overflow-y-auto">
                                      {sub.title === '头像' && sub.description.startsWith('/') ? (
                                        <div className="flex justify-center py-4">
                                          <img src={sub.description} alt="Avatar" className="w-32 h-32 rounded-full object-cover border-4 border-white/10 shadow-xl" />
                                        </div>
                                      ) : sub.title === '背景音乐' && sub.description.startsWith('/') ? (
                                        <div className="py-4">
                                           <audio controls className="w-full h-12">
                                             <source src={sub.description} type="audio/mpeg" />
                                           </audio>
                                        </div>
                                      ) : (
                                        <p className="text-base text-white/80 leading-relaxed whitespace-pre-wrap">
                                          {sub.description || '暂无详细描述'}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Grid/List Item Card */}
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();

                                // Special handling for AI Tools navigation
                                if (page.slug === 'ai-tools' && onNavigate) {
                                  if (sub.title === '视频提取') {
                                    onNavigate(ViewType.AI_TOOL_VIDEO_EXTRACT);
                                    return;
                                  }
                                  if (sub.title === '视频转文案') {
                                    onNavigate(ViewType.AI_TOOL_VIDEO_TO_TEXT);
                                    return;
                                  }
                                }

                                if (isExpanded) {
                                   setExpandedFeature(null);
                                } else {
                                   setExpandedFeature({ pageId: page.id, featureIndex: i });
                                }
                              }}
                              className={`group bg-white/5 hover:bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-3 transition-all duration-300 cursor-pointer active:scale-95 ${
                                page.slug === 'about-author' 
                                  ? 'flex flex-col text-left min-h-[50px] h-auto py-2' 
                                  : 'flex flex-col items-center justify-center text-center h-24'
                              }`}
                            >
                               {/* Inner Flex Container for Author View to handle icon/content alignment */}
                               <div className={`${page.slug === 'about-author' ? 'flex flex-row items-center w-full' : 'flex flex-col items-center justify-center w-full'}`}>
                                  {/* Number/Icon - Hidden for Author view, shown for Platform view */}
                                  {page.slug !== 'about-author' && (
                                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/80 group-hover:bg-white/20 transition-colors mb-2">
                                      <span className="font-black text-xs">{i + 1}</span>
                                    </div>
                                  )}
                                  
                                  <div className="flex-1 min-w-0">
                                    {/* Title - Hidden for '头像'/'姓名' in Author view to avoid redundancy, shown for others */}
                                    {(page.slug !== 'about-author' || (sub.title !== '头像' && sub.title !== '姓名')) && (
                                       <h4 className={`font-bold text-white line-clamp-1 ${page.slug === 'about-author' ? 'text-xs mb-0.5 text-white/50 uppercase tracking-wider' : 'text-xs'}`}>
                                         {sub.title}
                                       </h4>
                                    )}
                                    
                                    {page.slug === 'about-author' ? (
                                      // Author view: Show preview of content
                                      <>
                                        {/* Skip Avatar display in list as it's now in header */}
                                        {sub.title === '头像' ? null : 
                                         /* Skip Name display in list if it matches header */
                                         sub.title === '姓名' ? null :
                                         sub.title === '背景音乐' && sub.description.startsWith('/') ? (
                                           <div 
                                             className="flex items-center mt-1 space-x-2 text-white/80 cursor-pointer hover:text-white transition-colors"
                                             onClick={(e) => {
                                               e.stopPropagation();
                                               togglePlay(sub.description);
                                             }}
                                           >
                                              <div className={`w-6 h-6 rounded-full bg-white/10 flex items-center justify-center ${isPlaying && currentAudioUrl === sub.description ? 'animate-pulse bg-blue-500/50' : ''}`}>
                                                {isPlaying && currentAudioUrl === sub.description ? (
                                                  <i className="fas fa-pause text-[10px]"></i>
                                                ) : (
                                                  <i className="fas fa-play text-[10px]"></i>
                                                )}
                                              </div>
                                              <span className="text-xs font-bold">
                                                {isPlaying && currentAudioUrl === sub.description ? '正在播放中...' : '听听我的AI音乐吧'}
                                              </span>
                                           </div>
                                        ) : (
                                            <p className={`text-sm font-bold text-white leading-tight ${isExpanded ? 'hidden' : 'line-clamp-2'}`}>{sub.description}</p>
                                         )}
                                       </>
                                     ) : (
                                      // Platform view: Only show title (and special types), hide text description to keep grid clean
                                      <>
                                        {sub.title === '头像' && sub.description.startsWith('/') ? (
                                          <div className="w-full mt-1 flex justify-center">
                                            <img src={sub.description} alt="Avatar" className="w-16 h-16 rounded-full object-cover border-2 border-white/20 shadow-lg" />
                                          </div>
                                        ) : sub.title === '背景音乐' && sub.description.startsWith('/') ? (
                                          <div className="w-full mt-1">
                                             <audio controls className="w-full h-6 opacity-80 scale-90 origin-left">
                                               <source src={sub.description} type="audio/mpeg" />
                                             </audio>
                                          </div>
                                        ) : null}
                                      </>
                                    )}
                                  </div>
                                  
                                  {page.slug === 'about-author' && (
                                    <div className={`ml-2 transition-all duration-300 ${isExpanded ? 'rotate-90 opacity-100' : 'opacity-30 group-hover:opacity-100'}`}>
                                      <i className="fas fa-chevron-right text-white text-xs"></i>
                                    </div>
                                  )}
                               </div>
                               
                               {/* Expanded Content Area for Author View */}
                                   {isExpanded && page.slug === 'about-author' && (
                                      <div className="mt-2 pt-2 border-t border-white/10 animate-in slide-in-from-top-2 duration-300 w-full">
                                         <p className="text-sm font-bold text-white leading-relaxed whitespace-pre-wrap break-words">
                                            {sub.description || '暂无详细描述'}
                                         </p>
                                      </div>
                                   )}
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center p-6 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
                       <p className="text-center text-white/70 leading-relaxed font-medium">
                         {page.description || '暂无详细内容'}
                       </p>
                    </div>
                  )}
                </div>

                {/* Index / Footer Metadata */}
                <div className="relative z-10 flex justify-center items-center border-t border-white/10 pt-4 mt-2">
                   <div className="flex space-x-1">
                      <div className="w-1 h-1 bg-white rounded-full"></div>
                      <div className="w-1 h-1 bg-white/30 rounded-full"></div>
                      <div className="w-1 h-1 bg-white/10 rounded-full"></div>
                   </div>
                </div>
              </div>

              {/* Overlay for stack depth */}
              {!isActive && (
                <div className="absolute inset-0 bg-black/45 pointer-events-none rounded-[3.5rem] transition-opacity duration-500"></div>
              )}
            </div>
          );
        })}
      </div>

      {/* Global Deck Interaction Hint - Moved further up from bottom (bottom-24) to avoid the nav bar (h-20) */}
      <div className="absolute bottom-24 left-0 right-0 flex flex-col items-center pointer-events-none z-10">
        <div className="flex items-center space-x-4 mb-2">
          <div className="w-10 h-px bg-white/10"></div>
          <span className="text-[9px] font-black text-white/20 uppercase tracking-[1em]">Scroll</span>
          <div className="w-10 h-px bg-white/10"></div>
        </div>
        
        <div className="flex space-x-3 p-2 bg-white/5 rounded-full border border-white/10 backdrop-blur-xl">
          {pages.map((_, i) => (
            <div 
              key={i} 
              className={`transition-all duration-700 rounded-full h-1.5 ${
                i === activeIndex 
                ? 'w-12 bg-white shadow-[0_0_20px_white]' 
                : 'w-1.5 bg-white/10'
              }`}
            ></div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SinglePages;
