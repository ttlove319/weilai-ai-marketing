'use client';

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';

export interface AudioSegment {
  text: string;
  url?: string; 
}

interface AudioPlayerContextType {
  isPlaying: boolean;
  isLoading: boolean;
  currentIndex: number;
  playlist: AudioSegment[];
  playPlaylist: (segments: AudioSegment[], startIndex?: number, articleId?: string) => Promise<void>;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  preloadSegment: (text: string, articleId?: string) => Promise<void>;
  currentAudioUrl: string | null;
  currentArticleId: string | null;
  currentTime: number;
  duration: number;
  seek: (time: number) => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | undefined>(undefined);

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playlist, setPlaylist] = useState<AudioSegment[]>([]);
  const [currentAudioUrl, setCurrentAudioUrl] = useState<string | null>(null);
  const [currentArticleId, setCurrentArticleId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playlistRef = useRef<AudioSegment[]>([]);
  const currentArticleIdRef = useRef<string>('default');
  const currentIndexRef = useRef(0);
  
  // Cache: Map<hash(text), url>
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const fetchingRef = useRef<Map<string, Promise<string>>>(new Map());

  // Update refs when state changes
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { playlistRef.current = playlist; }, [playlist]);

  // Fetch helper
  const getCacheKey = (text: string, articleId: string) => `${articleId}:${text.slice(0, 30)}`;

  const fetchAudioUrl = async (text: string, articleId: string): Promise<string> => {
    const key = getCacheKey(text, articleId);
    if (audioCacheRef.current.has(key)) {
        return audioCacheRef.current.get(key)!;
    }
    
    if (fetchingRef.current.has(key)) {
        return fetchingRef.current.get(key)!;
    }

    const fetchPromise = (async () => {
        try {
            const response = await fetch('/api/doubao-tts/persistence', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, articleId }),
            });

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || 'Fetch failed');
            }

            const data = await response.json();
            const url = data.url;
            audioCacheRef.current.set(key, url);
            fetchingRef.current.delete(key);
            return url;
        } catch (error) {
            fetchingRef.current.delete(key);
            throw error;
        }
    })();

    fetchingRef.current.set(key, fetchPromise);
    return fetchPromise;
  };

  const preloadSegment = useCallback(async (text: string, articleId: string = 'default') => {
      try {
          await fetchAudioUrl(text, articleId);
      } catch (e) {
          // console.warn('Preload failed', e);
      }
  }, []);

  const playSegmentInternal = async (index: number) => {
    if (index >= playlistRef.current.length) {
        setIsPlaying(false);
        setCurrentIndex(0);
        toast.success('朗读结束');
        return;
    }

    setCurrentIndex(index);
    const segment = playlistRef.current[index];
    
    try {
        setIsLoading(true);
        // Preload next 2 segments
        for (let i = 1; i <= 2; i++) {
            if (index + i < playlistRef.current.length) {
                preloadSegment(playlistRef.current[index + i].text, currentArticleIdRef.current);
            }
        }

        const url = await fetchAudioUrl(segment.text, currentArticleIdRef.current);
        
        if (audioRef.current) {
            // Remove timestamp to allow caching and prevent breaking signed URLs
            const audioUrl = url;
            audioRef.current.src = audioUrl;
            setCurrentAudioUrl(audioUrl);
            
            try {
                await audioRef.current.play();
                setIsPlaying(true);
                setIsLoading(false);
            } catch (playError) {
                // console.error('Play failed', playError);
                setIsPlaying(false);
                setIsLoading(false);
            }
        }
    } catch (error) {
        // console.error('Play segment failed', error);
        setIsLoading(false);
        // Skip to next if failed
        // Delay slightly to avoid rapid loops
        setTimeout(() => playSegmentInternal(index + 1), 1000);
    }
  };

  const stop = useCallback(() => {
      if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
          // Don't set src = '' as it causes error events in some browsers
          // audioRef.current.src = ''; 
      }
      setIsPlaying(false);
      setIsLoading(false);
      setCurrentIndex(0);
      setPlaylist([]);
      setCurrentAudioUrl(null);
      setCurrentArticleId(null);
  }, []);

  const pause = useCallback(() => {
      if (audioRef.current) {
          audioRef.current.pause();
      }
      setIsPlaying(false);
  }, []);

  const resume = useCallback(() => {
      if (audioRef.current && audioRef.current.src && playlistRef.current.length > 0) {
          audioRef.current.play()
            .then(() => setIsPlaying(true))
            .catch(() => playSegmentInternal(currentIndexRef.current));
      } else if (playlistRef.current.length > 0) {
          playSegmentInternal(currentIndexRef.current);
      }
  }, []);

  const playPlaylist = useCallback(async (segments: AudioSegment[], startIndex = 0, articleId = 'default') => {
      // If we are already playing this exact playlist and index, just resume?
      // No, usually "Play" button means start over or play specific content.
      
      // Stop current playback
      if (audioRef.current) audioRef.current.pause();
      
      setPlaylist(segments);
      playlistRef.current = segments;
      currentArticleIdRef.current = articleId;
      setCurrentArticleId(articleId);
      
      await playSegmentInternal(startIndex);
  }, []);

  const seek = useCallback((time: number) => {
      if (audioRef.current) {
          audioRef.current.currentTime = time;
          setCurrentTime(time);
      }
  }, []);

  // Initialize audio listeners
  useEffect(() => {
    audioRef.current = new Audio();
    audioRef.current.preload = 'auto';
    
    const handleTimeUpdate = () => {
        if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
        }
    };

    const handleLoadedMetadata = () => {
        if (audioRef.current) {
            setDuration(audioRef.current.duration);
        }
    };

    const handleEnded = () => {
        // Use ref to get latest index
        playSegmentInternal(currentIndexRef.current + 1);
    };
    
    const handleError = (e: Event) => {
        const error = audioRef.current?.error;
        // Ignore errors if playlist is empty (stopped) or if error code is ABORTED (1)
        if (playlistRef.current.length === 0 || error?.code === 1) return;
        
        /* console.error('Audio playback error:', {
            code: error?.code,
            message: error?.message,
            src: audioRef.current?.src,
            event: e
        }); */
        
        // Try next segment on error
        playSegmentInternal(currentIndexRef.current + 1);
    };

    audioRef.current.addEventListener('timeupdate', handleTimeUpdate);
    audioRef.current.addEventListener('loadedmetadata', handleLoadedMetadata);
    audioRef.current.addEventListener('ended', handleEnded);
    audioRef.current.addEventListener('error', handleError);

    return () => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.removeEventListener('timeupdate', handleTimeUpdate);
            audioRef.current.removeEventListener('loadedmetadata', handleLoadedMetadata);
            audioRef.current.removeEventListener('ended', handleEnded);
            audioRef.current.removeEventListener('error', handleError);
            audioRef.current = null;
        }
    };
  }, []);

  return (
    <AudioPlayerContext.Provider value={{
        isPlaying,
        isLoading,
        currentIndex,
        playlist,
        playPlaylist,
        stop,
        pause,
        resume,
        preloadSegment,
        currentAudioUrl,
        currentArticleId,
        currentTime,
        duration,
        seek
    }}>
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const context = useContext(AudioPlayerContext);
  if (context === undefined) {
    throw new Error('useAudioPlayer must be used within a AudioPlayerProvider');
  }
  return context;
}
