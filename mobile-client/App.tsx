
import React, { useState, useEffect, useRef } from 'react';
import { ViewType, Article } from './types';
import { api } from './services/api';
import Home from './views/Home';
import Articles from './views/Articles';
import SinglePages from './views/SinglePages';
import Profile from './views/Profile';
import AIChat from './views/AIChat';
import ArticleReader from './views/ArticleReader';
import VideoExtractor from './views/tools/VideoExtractor';
import VideoToText from './views/tools/VideoToText';
import Notifications from './views/Notifications';
import AIVoiceButton from './components/AIVoiceButton';

// Global Audio Context to share state between App and Views
export const AudioContext = React.createContext<{
  isPlaying: boolean;
  togglePlay: (url?: string) => void;
  stopPlay: () => void;
  currentAudioUrl: string | null;
}>({
  isPlaying: false,
  togglePlay: () => {},
  stopPlay: () => {},
  currentAudioUrl: null
});

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewType>(ViewType.HOME);
  const [articlesFilter, setArticlesFilter] = useState<'all' | 'favorites'>('all');
  const [readerState, setReaderState] = useState<{ isOpen: boolean; articleId: string; articles?: Article[] }>({
    isOpen: false,
    articleId: "",
    articles: []
  });
  
  // Audio State
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentAudioUrl, setCurrentAudioUrl] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pendingVoiceMessage, setPendingVoiceMessage] = useState<string | null>(null);

  useEffect(() => {
    // Check for existing token on mount
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('app_token');
        if (token) {
            api.setToken(token);
        }
    }

    // Fetch avatar configuration
    fetch('/api/avatar')
      .then(res => res.json())
      .then(data => {
        if (data && data.defaultStateUrl) {
          setAvatarUrl(data.defaultStateUrl);
        }
      })
      .catch(err => console.error('Failed to load avatar config', err));
  }, []);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Initialize audio element
    audioRef.current = new Audio();
    audioRef.current.onended = () => setIsPlaying(false);
    
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const togglePlay = (url?: string) => {
    if (!audioRef.current) return;

    if (url && url !== currentAudioUrl) {
      // New track
      audioRef.current.src = url;
      audioRef.current.play();
      setCurrentAudioUrl(url);
      setIsPlaying(true);
    } else if (isPlaying) {
      // Pause current
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      // Resume current
      if (audioRef.current.src) {
         audioRef.current.play();
         setIsPlaying(true);
      }
    }
  };

  const stopPlay = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    }
  };

  // Stop audio when switching views (optional, per requirements)
  useEffect(() => {
     // stopPlay(); // Uncomment if you want to stop audio on ANY view switch
  }, [currentView]);

  const renderView = () => {
    switch (currentView) {
      case ViewType.HOME:
        return <Home onArticleSelect={(a, list) => setReaderState({ isOpen: true, articleId: String(a.id), articles: list })} onNavigate={setCurrentView} />;
      case ViewType.ARTICLES:
        return <Articles onArticleSelect={(a, list) => setReaderState({ isOpen: true, articleId: String(a.id), articles: list })} filterType={articlesFilter} />;
      case ViewType.SINGLE_PAGE:
        return <SinglePages onNavigate={setCurrentView} />;
      case ViewType.PROFILE:
        return (
          <Profile 
            onNavigate={(view, params) => {
              if (view === ViewType.ARTICLES && params?.filter === 'favorites') {
                // We need a way to pass filter to Articles view
                // For now, let's add a temporary state or just switch view
                // Ideally, currentView could support params
                setArticlesFilter('favorites');
                setCurrentView(ViewType.ARTICLES);
              } else {
                setArticlesFilter('all');
                setCurrentView(view);
              }
            }}
            onArticleSelect={(a, list) => setReaderState({ isOpen: true, articleId: String(a.id), articles: list })}
          />
        );
      case ViewType.AI_CHAT:
        return (
          <AIChat 
            initialMessage={pendingVoiceMessage}
            onMessageConsumed={() => setPendingVoiceMessage(null)}
            onViewArticle={(articleId) => setReaderState({ isOpen: true, articleId, articles: [] })}
          />
        );
      case ViewType.AI_TOOL_VIDEO_EXTRACT:
        return <VideoExtractor onBack={() => setCurrentView(ViewType.SINGLE_PAGE)} />;
      case ViewType.AI_TOOL_VIDEO_TO_TEXT:
        return <VideoToText onBack={() => setCurrentView(ViewType.SINGLE_PAGE)} />;
      case ViewType.NOTIFICATIONS:
        return <Notifications onBack={() => setCurrentView(ViewType.PROFILE)} />;
      default:
        return <Home onArticleSelect={(a, list) => setReaderState({ isOpen: true, articleId: String(a.id), articles: list })} />;
    }
  };

  const navItems = [
    { type: ViewType.HOME, icon: 'fa-house', label: '首页' },
    { type: ViewType.ARTICLES, icon: 'fa-compass', label: '探索' },
    { type: ViewType.AI_CHAT, icon: 'fa-robot', label: 'AI 对话', isSpecial: true },
    { type: ViewType.SINGLE_PAGE, icon: 'fa-circle-info', label: '发现' },
    { type: ViewType.PROFILE, icon: 'fa-user', label: '我的' }
  ];

  return (
    <AudioContext.Provider value={{ isPlaying, togglePlay, stopPlay, currentAudioUrl }}>
    <div className="flex flex-col h-screen w-full max-w-md mx-auto relative bg-gray-50 shadow-2xl overflow-hidden">
      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative">
        {renderView()}
      </main>

      {/* Reader Overlay - Covers full screen when active */}
      {readerState.isOpen && (
        <ArticleReader 
          initialArticleId={readerState.articleId} 
          articles={readerState.articles}
          onClose={() => setReaderState({ isOpen: false, articleId: "", articles: [] })}
        />
      )}

      {/* Bottom Tab Bar with Special Center AI Button */}
      {!readerState.isOpen && (
        <nav className="absolute bottom-0 left-0 right-0 h-16 bg-white/95 backdrop-blur-2xl border-t border-gray-100 flex items-center justify-around px-2 z-[1000]">
          {navItems.map(tab => {
            const isActive = currentView === tab.type;
            
            if (tab.isSpecial) {
              return (
                <AIVoiceButton
                  key={tab.type}
                  isActive={isActive}
                  isPlaying={isPlaying}
                  avatarUrl={avatarUrl}
                  onClick={() => {
                     if (isPlaying) {
                        stopPlay();
                     } else {
                        setCurrentView(tab.type);
                     }
                  }}
                  onVoiceResult={(text) => {
                    if (text && text.trim()) {
                      setPendingVoiceMessage(text);
                      setCurrentView(ViewType.AI_CHAT);
                    }
                  }}
                />
              );
            }

            return (
              <button
                key={tab.type}
                onClick={() => setCurrentView(tab.type)}
                className={`flex flex-col items-center justify-center space-y-1 w-14 transition-colors ${
                  isActive ? 'text-blue-600' : 'text-gray-400'
                }`}
              >
                <div className={`text-lg transition-transform ${isActive ? 'scale-110' : ''}`}>
                  <i className={`fas ${tab.icon}`}></i>
                </div>
                <span className="text-[12px] font-bold tracking-tighter">{tab.label}</span>
                {isActive && (
                  <div className="w-1 h-1 bg-blue-600 rounded-full mt-0.5 opacity-0"></div>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </div>
    </AudioContext.Provider>
  );
};

export default App;
