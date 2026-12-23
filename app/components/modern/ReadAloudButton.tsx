'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Info, Settings, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAudioPlayer } from '../../context/AudioPlayerContext';

interface ReadAloudButtonProps {
  articleId: string | number;
  contentSelector?: string;
  className?: string;
}

interface TextSegment {
  text: string;
  element: HTMLElement;
}

export default function ReadAloudButton({ 
  articleId, 
  contentSelector = 'article',
  className = ''
}: ReadAloudButtonProps) {
  const { 
    playPlaylist, 
    stop, 
    pause, 
    resume, 
    preloadSegment,
    isPlaying, 
    isLoading, 
    currentIndex,
    currentArticleId,
    currentTime,
    duration: segmentDuration
  } = useAudioPlayer();

  const [localStatus, setLocalStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [estimatedDuration, setEstimatedDuration] = useState(0);
  const [progress, setProgress] = useState(0);
  const [currentDisplayTime, setCurrentDisplayTime] = useState(0);
  const segmentsRef = useRef<TextSegment[]>([]);
  
  // Constants for estimation
  const CHARS_PER_MINUTE = 300; // Speed estimation
  const CHARS_PER_SECOND = CHARS_PER_MINUTE / 60;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDurationText = (seconds: number) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      if (mins > 0) {
          return `${mins}分${secs}秒`;
      }
      return `${secs}秒`;
  };

  // Sync local status with global context
  useEffect(() => {
    if (String(currentArticleId) === String(articleId)) {
        if (isLoading) {
            setLocalStatus('loading');
        } else if (isPlaying) {
            setLocalStatus('playing');
        } else {
            setLocalStatus('paused');
        }
    } else {
        setLocalStatus('idle');
        setProgress(0);
        setCurrentDisplayTime(0);
    }
  }, [isPlaying, isLoading, currentArticleId, articleId]);

  const extractContent = useCallback(() => {
    if (typeof document === 'undefined') return [];
    
    const article = document.querySelector(contentSelector);
    if (!article) {
        // Retry once if not found immediately (maybe hydration issue)
        return [];
    }

    const segments: TextSegment[] = [];
    
    const shouldSkip = (el: Element) => {
      const className = el.className || '';
      const id = el.id || '';
      const tag = el.tagName.toLowerCase();
      
      const skipTerms = ['date', 'time', 'author', 'copyright', 'ad', 'recommend', 'comment', 'footer', 'sidebar', 'related'];
      const combined = (className + ' ' + id).toLowerCase();
      
      if (skipTerms.some(term => combined.includes(term))) return true;
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'iframe') return true;
      return false;
    };

    const walker = document.createTreeWalker(article, NodeFilter.SHOW_ELEMENT, {
        acceptNode: (node) => {
          if (shouldSkip(node as Element)) return NodeFilter.FILTER_REJECT;
          const tag = (node as Element).tagName.toLowerCase();
          const blockTags = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'div', 'blockquote', 'section', 'article'];
          return blockTags.includes(tag) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
    });

    let currentNode = walker.nextNode();
    while (currentNode) {
      const el = currentNode as HTMLElement;
      const hasBlockChildren = Array.from(el.children).some(child => 
        ['p', 'div', 'section', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'article', 'main'].includes(child.tagName.toLowerCase())
      );

      if (!hasBlockChildren) {
        let text = el.innerText
            .replace(/[#*`~>\-\+_=\[\]\{\}]/g, '') 
            .replace(/\s+/g, ' ') 
            .trim();
        if (text.length > 2) segments.push({ text, element: el });
      }
      currentNode = walker.nextNode();
    }
    
    const mergedSegments: TextSegment[] = [];
    let i = 0;
    while (i < segments.length) {
        const current = segments[i];
        const isFirst = i === 0;
        const shouldSkipMergeForSpeed = isFirst && current.text.length > 5;

        if (!shouldSkipMergeForSpeed && i + 1 < segments.length) {
            const next = segments[i + 1];
            const currentTag = current.element.tagName.toLowerCase();
            const isHeader = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(currentTag);
            if (isHeader || current.text.length < 30) {
                 mergedSegments.push({
                     text: current.text + '，' + next.text, 
                     element: current.element 
                 });
                 i += 2; 
                 continue;
            }
        }
        mergedSegments.push(current);
        i++;
    }
    return mergedSegments;
  }, [contentSelector]);

  // Initial calculation on mount
  useEffect(() => {
      // Delay slightly to ensure DOM is ready
      const timer = setTimeout(() => {
          const segs = extractContent();
          if (segs.length > 0) {
              segmentsRef.current = segs;
              const totalChars = segs.reduce((acc, curr) => acc + curr.text.length, 0);
              setEstimatedDuration(totalChars / CHARS_PER_SECOND);
          }
      }, 1000);
      return () => clearTimeout(timer);
  }, [extractContent]);

  // Update progress
  useEffect(() => {
      if (localStatus === 'idle' || segmentsRef.current.length === 0) return;

      const segs = segmentsRef.current;
      let charsBefore = 0;
      for (let i = 0; i < currentIndex; i++) {
          if (segs[i]) charsBefore += segs[i].text.length;
      }

      const currentSegText = segs[currentIndex]?.text || '';
      const currentSegDuration = currentSegText.length / CHARS_PER_SECOND;
      
      // Use actual time if available, otherwise estimate
      // segmentDuration from context is the audio duration of current segment
      // currentTime is current playback time
      
      let currentSegProgressRatio = 0;
      if (segmentDuration > 0) {
          currentSegProgressRatio = currentTime / segmentDuration;
      }
      
      const estimatedCurrentSegTime = currentSegProgressRatio * currentSegDuration;
      
      const totalElapsedChars = charsBefore + (currentSegText.length * currentSegProgressRatio);
      const totalChars = segs.reduce((acc, curr) => acc + curr.text.length, 0);
      
      if (totalChars > 0) {
          setProgress((totalElapsedChars / totalChars) * 100);
          setCurrentDisplayTime(totalElapsedChars / CHARS_PER_SECOND);
      }
      
      // Highlight current
      if (segs[currentIndex]) {
          document.querySelectorAll('.tts-highlight').forEach(el => el.classList.remove('tts-highlight'));
          const el = segs[currentIndex].element;
          el.classList.add('tts-highlight');
          // el.scrollIntoView({ behavior: 'smooth', block: 'center' }); // Optional: auto-scroll
      }

  }, [currentIndex, currentTime, segmentDuration, localStatus]);


  const handleStart = async () => {
    let segments = segmentsRef.current;
    if (segments.length === 0) {
        segments = extractContent();
        segmentsRef.current = segments;
    }
    
    if (segments.length === 0) {
        toast.error('未提取到有效文本');
        return;
    }
    
    // Update duration if not set
    const totalChars = segments.reduce((acc, curr) => acc + curr.text.length, 0);
    setEstimatedDuration(totalChars / CHARS_PER_SECOND);
    
    const audioSegments = segments.map(s => ({ text: s.text }));
    await playPlaylist(audioSegments, 0, String(articleId));
  };

  const handleToggle = () => {
    if (localStatus === 'idle') {
      handleStart();
    } else if (localStatus === 'playing') {
      pause();
    } else if (localStatus === 'paused') {
      resume();
    } else if (localStatus === 'loading') {
       stop();
       setLocalStatus('idle');
    }
  };

  if (localStatus === 'idle') {
      return (
        <button 
            onClick={handleToggle}
            className={`article-audio-player article-audio-player-idle group flex items-center gap-3 pl-1 pr-6 py-1 bg-white dark:bg-white/5 rounded-full border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/10 transition-all w-full ${className}`}
        >
            <div className="article-audio-play-button w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white shrink-0 group-hover:scale-105 transition-transform">
                <Play size={20} fill="currentColor" className="ml-0.5" />
            </div>
            <div className="flex flex-col items-start">
                <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-gray-900 dark:text-gray-100">收听文章</span>
                    <Info size={14} className="text-gray-400" />
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                    {estimatedDuration > 0 ? formatDurationText(estimatedDuration) : '计算中...'}
                </span>
            </div>
        </button>
      );
  }

  return (
    <div className={`article-audio-player article-audio-player-active flex items-center gap-3 pl-1 pr-4 py-1 bg-white dark:bg-white/5 rounded-full border border-gray-200 dark:border-white/10 w-full ${className}`}>
        <button 
            onClick={handleToggle}
            className="article-audio-play-button w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white shrink-0 hover:bg-blue-600 transition-colors"
        >
            {localStatus === 'loading' ? (
                <Loader2 size={20} className="animate-spin" />
            ) : localStatus === 'playing' ? (
                <Pause size={20} fill="currentColor" />
            ) : (
                <Play size={20} fill="currentColor" className="ml-0.5" />
            )}
        </button>
        
        <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400 w-8 text-right tabular-nums">
                {formatTime(currentDisplayTime)}
            </span>
            
            <div className="h-1 flex-1 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden relative">
                <div 
                    className="absolute top-0 left-0 h-full bg-blue-500 rounded-full transition-all duration-300 ease-linear"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
            </div>
            
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400 w-8 tabular-nums">
                {formatTime(estimatedDuration)}
            </span>
        </div>

        <button className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
            <Settings size={18} />
        </button>
    </div>
  );
}
