
import React, { useState, useRef, useEffect } from 'react';
import DOMPurify from 'isomorphic-dompurify';
import { Article } from '../types';
import { api } from '../services/api';
import { podcastPlayer, type PodcastGenerationMode } from '../services/DoubaoPodcastPlayer';
import { extractPodcastTextFromArticle } from '../services/articleContentSkill';
import { getPodcastVoiceOptions } from '../services/podcastVoiceSkill';

interface ArticleCardProps {
  article: Article;
  onNext: () => void;
  onPrev: () => void;
  isActive: boolean;
}

const ArticleCard: React.FC<ArticleCardProps> = ({ article, onNext, onPrev, isActive }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [podcastState, setPodcastState] = useState<'idle' | 'connecting' | 'playing' | 'buffering' | 'finished' | 'error' | 'paused'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const [isFavorite, setIsFavorite] = useState(false);

  const [isExpanded, setIsExpanded] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [panelTouchStart, setPanelTouchStart] = useState<number | null>(null);

  // Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [userSpeed, setUserSpeed] = useState(1.0);
  const [userVoice, setUserVoice] = useState<string | null>(null);
  const [generationMode, setGenerationMode] = useState<PodcastGenerationMode>('summary');
  const [promptText, setPromptText] = useState('');
  const [dialogText, setDialogText] = useState('');

  useEffect(() => {
    // Add to history
    api.addToHistory(article.id, article.title);

    // Subscribe to Podcast Player
    const unsubscribe = podcastPlayer.subscribe((state: any) => {
        // Only update state if this article is the one playing
        if (podcastPlayer.currentArticleId === article.id) {
            setPodcastState(state);
            if (state === 'playing') {
                setIsPlaying(true);
                setIsLoading(false);
            } else if (state === 'paused') {
                setIsPlaying(false);
                setIsLoading(false);
            } else if (state === 'idle' || state === 'finished' || state === 'error') {
                setIsPlaying(false);
                setIsLoading(false);
                setProgress(0);
                setDuration(0);
            } else if (state === 'connecting' || state === 'buffering') {
                setIsLoading(true);
            }
        } else {
            // If another article is playing, ensure we are reset
            if (isPlaying) {
                setIsPlaying(false);
                setIsLoading(false);
                setPodcastState('idle');
                setProgress(0);
                setDuration(0);
            }
        }
    });

    const unsubscribeProgress = podcastPlayer.subscribeProgress((curr, total) => {
        if (podcastPlayer.currentArticleId === article.id) {
            setProgress(curr);
            setDuration(total);
        }
    });
    
    podcastPlayer.onError = (err) => {
        if (podcastPlayer.currentArticleId === article.id) {
             console.error('Podcast Error:', err);
             setIsLoading(false);
             setErrorMsg(err);
        }
    };

    // Check if favorite
    const checkFavorite = async () => {
      // In a real app, you might want to fetch all favorites once or check specifically
      // For now, we rely on the list fetch in Profile or optimistically
      // But here we might want to check status if we had an endpoint for specific article status
      // Since we don't have check-status endpoint, we assume parent passes correct state or we fetch all
      const favorites = await api.getFavorites();
      setIsFavorite(favorites.some((f: any) => f.articleId === article.id));
    };
    checkFavorite();

    return () => {
        unsubscribe();
        // If we unmount and we are playing, maybe we should stop?
        // But in a list, maybe we want background play?
        // For now, keep behavior: stop if not active
    };
  }, [article.id]);

  useEffect(() => {
    // Check for share ref to credit inviter
    const handleShareVisit = async () => {
      if (typeof window === 'undefined') return;
      
      const urlParams = new URLSearchParams(window.location.search);
      const refId = urlParams.get('ref');
      
      // We also check sessionStorage to avoid duplicate calls in same session
      const visitedKey = `share_visit_${article.id}_${refId}`;
      
      if (refId && !sessionStorage.getItem(visitedKey)) {
        try {
           // Mark as visited immediately to prevent race conditions
           sessionStorage.setItem(visitedKey, '1');
           
           await fetch('/api/app/points/track-share', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({
               inviterId: refId,
               articleId: article.id
             })
           });
        } catch (e) {
           console.error('Track share failed', e);
        }
      }
    };
    
    handleShareVisit();
  }, [article.id]);

  useEffect(() => {
    if (!isActive && isPlaying) {
      stopAudio();
    }
  }, [isActive]);

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Get current user ID (assuming it's stored or available via API token decode)
    // Since we don't have easy access to user ID here, we'll try to get it from profile or local storage
    // For now, let's assume we can get it from a global state or API call if needed.
    // A simple way is to fetch "me" or decode token.
    
    const token = api.getToken();
    let userId = '';
    if (token) {
        try {
            // Simple decode payload (part 2)
            const payload = JSON.parse(atob(token.split('.')[1]));
            userId = payload.id;
        } catch (e) {}
    }

    if (!userId) {
        alert('请先登录后再分享');
        return;
    }

    const shareUrl = `${window.location.origin}/article/${article.id}?ref=${userId}`;
    
    if (navigator.clipboard) {
        navigator.clipboard.writeText(shareUrl).then(() => {
            alert('分享链接已复制！\n发送给好友访问即可获得积分。');
        });
    } else {
        prompt('请复制分享链接发送给好友：', shareUrl);
    }
  };

  const toggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsFavorite(!isFavorite); // Optimistic update
    const result = await api.toggleFavorite(article.id, article.title, article.cover);
    setIsFavorite(result.isFavorite); // Revert or confirm
  };

  const stopAudio = () => {
    if (podcastPlayer.currentArticleId === article.id) {
        podcastPlayer.pause();
    }
    setIsPlaying(false);
  };

  const handlePlayToggle = async (e?: React.MouseEvent) => {
    // Always stop propagation to prevent parent clicks
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    // Pause if playing
    if (isPlaying) {
      await podcastPlayer.pause();
      return;
    }
    
    // Stop if buffering/connecting (cancel)
    if (podcastState === 'buffering' || podcastState === 'connecting') {
      podcastPlayer.stop();
      return;
    }

    // Play or Resume
    console.log('[ArticleCard] Triggering Play/Resume');
    setErrorMsg(null);
    setIsLoading(true);

    const safeText = extractPodcastTextFromArticle(article);
    const voiceOptions = getPodcastVoiceOptions(article);

    // Prefer user settings over auto-detected options
    const finalVoiceId = userVoice !== 'zh_female_vv_uranus_bigtts' ? userVoice : (voiceOptions.voiceId || userVoice);
    const finalSpeed = userSpeed !== 1.0 ? userSpeed : (voiceOptions.speedRatio || 1.0);

    podcastPlayer.play(safeText, String(article.id), {
      voiceId: finalVoiceId,
      speedRatio: finalSpeed,
      pitchRatio: voiceOptions.pitchRatio,
      mode: generationMode,
      promptText,
      dialogText
    });
  };

  const handlePanelTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    setPanelTouchStart(e.targetTouches[0].clientY);
  };

  const handlePanelTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (panelTouchStart === null) return;
    
    const touchEnd = e.changedTouches[0].clientY;
    const dist = panelTouchStart - touchEnd; // positive = swipe up

    // Threshold for swipe
    if (Math.abs(dist) > 30) {
      if (dist > 0 && !isExpanded) {
        // Swipe Up -> Expand
        setIsExpanded(true);
      } else if (dist < 0 && isExpanded) {
        // Swipe Down -> Collapse (only if at top of scroll)
        if (contentRef.current && contentRef.current.scrollTop <= 5) {
          setIsExpanded(false);
        }
      }
    }
    setPanelTouchStart(null);
  };

  return (
    <div className="h-full w-full flex flex-col bg-[#0f1218] text-white overflow-hidden relative">
      {/* Background Ambience */}
      <div className="absolute inset-0 opacity-40 pointer-events-none scale-110">
         <img src={article.cover} className="w-full h-full object-cover blur-3xl" alt="" />
         <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0f1218]/80 to-[#0f1218]"></div>
      </div>

      {/* Header Info */}
      <div className="relative z-10 px-8 pt-2 pb-2 flex justify-between items-start">
        <div className="flex-1">
          <h1 className="text-3xl font-bold line-clamp-2 leading-tight mb-2 min-h-[2.5rem] tracking-tight">
            {article.title}
          </h1>
          <div className="flex items-center text-gray-400 text-[9px] font-black uppercase tracking-[0.2em] space-x-4 opacity-60">
            <span className="flex items-center">
              <i className="fas fa-pencil-alt mr-1.5 text-blue-400"></i> {article.author}
            </span>
            <span className="flex items-center">
              <i className="far fa-eye mr-1.5 text-indigo-400"></i> {article.views.toLocaleString()}
            </span>
          </div>
        </div>
        
        {/* Top Right Share Button - Hidden */}
        {/* <button 
          onClick={handleShare}
          className="ml-4 w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 text-gray-500 hover:text-white hover:bg-white/10 border border-white/5 backdrop-blur-sm"
        >
          <i className="fas fa-share-nodes text-xs"></i>
        </button> */}
      </div>

      {/* Player Section (Reduced Height) */}
      <div className="relative h-[30%] flex flex-col items-center justify-center p-4 z-10 mt-4">
        
        {/* Error Toast */}
        {errorMsg && (
          <div className="absolute top-0 left-4 right-4 bg-red-500/90 text-white text-xs px-4 py-3 rounded-lg z-50 flex justify-between items-center backdrop-blur-sm shadow-lg animate-fade-in-down">
            <span className="flex-1 mr-2"><i className="fas fa-exclamation-circle mr-2"></i>{errorMsg}</span>
            <button onClick={(e) => { e.stopPropagation(); setErrorMsg(null); }} className="text-white/70 hover:text-white">
              <i className="fas fa-times"></i>
            </button>
          </div>
        )}

        <div className="relative group">
          {/* Controls on the Left */}
          <div className="absolute -left-16 top-1/2 -translate-y-1/2 flex flex-col items-center h-32 justify-between">
            <button 
              onClick={toggleFavorite}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 border border-white/5 backdrop-blur-sm ${
                isFavorite ? 'text-red-500 bg-red-500/10' : 'text-gray-500 hover:text-white hover:bg-white/10'
              }`}
            >
              <i className={`${isFavorite ? 'fas' : 'far'} fa-heart text-xs`}></i>
            </button>
            <div className="w-0.5 h-6 bg-gradient-to-b from-transparent via-white/10 to-transparent"></div>
            <button 
              onClick={() => setShowSettings(true)}
              className="w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 text-gray-500 hover:text-white hover:bg-white/10 border border-white/5 backdrop-blur-sm"
            >
              <i className="fas fa-cog text-xs"></i>
            </button>
          </div>

          {/* Smaller Vinyl / CD Cover */}
          <div
            className={`w-48 h-48 rounded-full border-[8px] border-[#1a1f29] shadow-[0_20px_40px_rgba(0,0,0,0.6)] overflow-hidden relative transition-all duration-1000 ${isPlaying ? 'animate-spin-slow scale-105' : 'rotate-[-5deg] group-hover:rotate-0'}`}
            onClick={handlePlayToggle}
          >
             <img src={article.cover} className="w-full h-full object-cover" alt="cover" />
             <div className="absolute inset-0 bg-black/20"></div>
             
             {/* Center Play Button */}
             <button 
                disabled={isLoading}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 bg-[#0f1218]/90 rounded-full border-2 border-white/10 flex items-center justify-center z-30 group/play backdrop-blur-sm transition-transform active:scale-90 hover:scale-110 shadow-2xl"
             >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play ml-1'} text-white text-lg transition-colors ${isPlaying ? 'text-blue-400' : 'group-hover/play:text-blue-400'}`}></i>
                )}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 bg-blue-500 rounded-full blur-[1px] opacity-50"></div>
             </button>
          </div>
          
          {/* Navigation Controls on the Right */}
          <div className="absolute -right-16 top-1/2 -translate-y-1/2 flex flex-col items-center h-32 justify-between">
            <button 
              onClick={onPrev} 
              className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:text-white hover:bg-white/10 active:scale-90 transition-all border border-white/5 backdrop-blur-sm"
            >
              <i className="fas fa-chevron-up text-xs"></i>
            </button>
            <div className="w-0.5 h-6 bg-gradient-to-b from-transparent via-white/10 to-transparent"></div>
            <button 
              onClick={onNext} 
              className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:text-white hover:bg-white/10 active:scale-90 transition-all border border-white/5 backdrop-blur-sm"
            >
              <i className="fas fa-chevron-down text-xs"></i>
            </button>
          </div>
        </div>

        {/* Smaller Progress Tracker */}
        <div className="w-full max-w-[180px] mt-6 px-2">
          <div className="relative h-1 bg-white/10 rounded-full overflow-hidden">
            <div 
              className="absolute top-0 left-0 h-full bg-gradient-to-r from-blue-500 to-indigo-500 shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all duration-300" 
              style={{ width: duration > 0 ? `${Math.min((progress / duration) * 100, 100)}%` : (isPlaying ? '100%' : '0%') }}
            ></div>
          </div>
          <div className="flex justify-between mt-2 text-[8px] text-gray-500 font-black tracking-widest opacity-60 uppercase">
            <span>{podcastState === 'buffering' ? 'Buffering...' : (isPlaying ? (duration > 0 ? `${Math.floor(progress / 60)}:${Math.floor(progress % 60).toString().padStart(2, '0')} / ${Math.floor(duration / 60)}:${Math.floor(duration % 60).toString().padStart(2, '0')}` : 'Playing') : 'Ready')}</span>
            <span>Podcast</span>
          </div>
        </div>
      </div>

      {/* Reading Panel (Expandable) */}
      <div 
        className={`absolute bottom-0 left-0 right-0 bg-white/[0.04] backdrop-blur-3xl border-t border-white/10 z-20 flex flex-col shadow-[0_-25px_60px_rgba(0,0,0,0.7)] transition-all duration-500 cubic-bezier(0.32, 0.72, 0, 1) ${
          isExpanded ? 'h-[92%] rounded-t-3xl' : 'h-[60%] rounded-t-[3.5rem]'
        }`}
        onTouchStart={handlePanelTouchStart}
        onTouchEnd={handlePanelTouchEnd}
        // Stop propagation on move to prevent parent interfering, but allow default scroll
        onTouchMove={(e) => e.stopPropagation()}
      >
        <div 
          className="flex justify-center py-4 pt-6 cursor-pointer"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className={`w-12 h-1.5 bg-white/20 rounded-full transition-colors ${isExpanded ? 'bg-blue-500' : ''}`}></div>
        </div>
        
        <div 
          ref={contentRef}
          className="px-8 flex-1 overflow-y-auto hide-scrollbar pb-24 transition-all duration-500"
        >
          <div className="flex items-center justify-between mb-6 sticky top-0 bg-transparent py-2 backdrop-blur-sm z-10">
             <h3 className="text-[10px] font-black text-blue-400 uppercase tracking-[0.4em] flex items-center">
                阅读原文
                {isExpanded && <span className="ml-2 text-[8px] text-white/30 tracking-normal">(Reading Mode)</span>}
             </h3>
             <div className="flex space-x-1.5 items-center">
                <span className="text-[9px] font-bold text-gray-500 uppercase mr-2">AA</span>
                <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
                <div className="w-1 h-1 bg-blue-500/40 rounded-full"></div>
             </div>
          </div>
          
          <div className={`text-gray-200 leading-relaxed font-medium space-y-4 transition-all duration-500 ${
            isExpanded ? 'text-lg prose prose-invert max-w-none prose-p:text-gray-300 prose-p:leading-relaxed prose-p:my-2 prose-headings:text-white prose-a:text-blue-400' : 'text-base line-clamp-[10]'
          }`}>
            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(article.content) }} />
            
            {/* Added extra dummy content to ensure scrollability and "big" feel */}
            <p className="opacity-60 text-sm italic pt-12 border-t border-white/5 text-center">
              {isExpanded ? 'End of Article' : '上滑进入沉浸阅读模式'}
            </p>
          </div>
        </div>

        {/* Swipe Hint Overlay at Bottom - Only show when collapsed */}
        {!isExpanded && (
          <div className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none bg-gradient-to-t from-[#0f1218] to-transparent flex flex-col items-center justify-end pb-8">
             <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/30 animate-bounce">
                <i className="fas fa-chevron-up text-[12px]"></i>
             </div>
          </div>
        )}
      </div>

      {showSettings && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="w-full bg-[#1a1f29] border border-white/10 rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-white">播放设置</h3>
                <button onClick={() => setShowSettings(false)} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10">
                <i className="fas fa-times"></i>
                </button>
            </div>
            
            {/* Speed Control */}
            <div className="mb-6">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 block">播放速度</label>
                <div className="flex justify-between bg-black/20 rounded-lg p-1 gap-1">
                {[0.8, 1.0, 1.25, 1.5].map(speed => (
                    <button
                    key={speed}
                    onClick={() => setUserSpeed(speed)}
                    className={`flex-1 py-2 rounded-md text-xs font-bold transition-all ${userSpeed === speed ? 'bg-blue-500 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                    >
                    {speed}x
                    </button>
                ))}
                </div>
            </div>

            <div className="mb-6">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 block">生成模式</label>
                <div className="flex justify-between bg-black/20 rounded-lg p-1 gap-1">
                    {[['summary', '智能摘要'], ['prompt', 'Prompt 模式'], ['dialog', '对话剧本']].map(([mode, label]) => (
                        <button
                            key={mode}
                            onClick={() => setGenerationMode(mode as PodcastGenerationMode)}
                            className={`flex-1 py-2 rounded-md text-xs font-bold transition-all ${generationMode === mode ? 'bg-blue-500 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {generationMode === 'prompt' && (
                <div className="mb-6">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 block">Prompt 文本</label>
                    <textarea
                        value={promptText}
                        onChange={(e) => setPromptText(e.target.value)}
                        className="w-full h-24 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/60 resize-none"
                        placeholder="不填则默认使用文章内容作为生成依据"
                    />
                </div>
            )}

            {generationMode === 'dialog' && (
                <div className="mb-6">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 block">对话剧本文本</label>
                    <textarea
                        value={dialogText}
                        onChange={(e) => setDialogText(e.target.value)}
                        className="w-full h-28 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/60 resize-none"
                        placeholder="每行一条台词，将自动在男女声之间轮流播报"
                    />
                </div>
            )}

            {/* Voice Control */}
            <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 block">声音类型</label>
                <div className="grid grid-cols-1 gap-2">
                <button
                    onClick={() => setUserVoice(null)}
                    className={`flex items-center p-3 rounded-xl border transition-all ${userVoice === null ? 'border-purple-500 bg-purple-500/10 text-white' : 'border-white/5 bg-white/5 text-gray-400 hover:bg-white/10'}`}
                >
                    <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center mr-3">
                        <i className="fas fa-magic text-purple-400 text-xs"></i>
                    </div>
                    <div className="flex-1 text-left">
                        <div className="font-bold text-sm">智能推荐</div>
                        <div className="text-[10px] opacity-60">根据文章内容自动选择</div>
                    </div>
                    {userVoice === null && <i className="fas fa-check text-purple-500"></i>}
                </button>

                <button
                    onClick={() => setUserVoice('zh_female_vv_uranus_bigtts')}
                    className={`flex items-center p-3 rounded-xl border transition-all ${userVoice === 'zh_female_vv_uranus_bigtts' ? 'border-blue-500 bg-blue-500/10 text-white' : 'border-white/5 bg-white/5 text-gray-400 hover:bg-white/10'}`}
                >
                    <div className="w-8 h-8 rounded-full bg-pink-500/20 flex items-center justify-center mr-3">
                        <i className="fas fa-venus text-pink-400 text-xs"></i>
                    </div>
                    <div className="flex-1 text-left">
                        <div className="font-bold text-sm">标准女声</div>
                        <div className="text-[10px] opacity-60">清晰自然，适合通用阅读</div>
                    </div>
                    {userVoice === 'zh_female_vv_uranus_bigtts' && <i className="fas fa-check text-blue-500"></i>}
                </button>
                
                <button
                    onClick={() => setUserVoice('zh_male_qn_sirius_bigtts')}
                    className={`flex items-center p-3 rounded-xl border transition-all ${userVoice === 'zh_male_qn_sirius_bigtts' ? 'border-blue-500 bg-blue-500/10 text-white' : 'border-white/5 bg-white/5 text-gray-400 hover:bg-white/10'}`}
                >
                    <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center mr-3">
                        <i className="fas fa-mars text-blue-400 text-xs"></i>
                    </div>
                    <div className="flex-1 text-left">
                        <div className="font-bold text-sm">新闻男声</div>
                        <div className="text-[10px] opacity-60">沉稳专业，适合新闻资讯</div>
                    </div>
                    {userVoice === 'zh_male_qn_sirius_bigtts' && <i className="fas fa-check text-blue-500"></i>}
                </button>
                </div>
            </div>
            </div>
        </div>
        )}
    </div>
  );
};

export default ArticleCard;
