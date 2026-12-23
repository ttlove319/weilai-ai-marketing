
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  Music, 
  Mic, 
  Upload, 
  Play, 
  Pause,
  X,
  Volume2
} from 'lucide-react';
import VisualizerCanvas from './components/VisualizerCanvas';
import { VisualTheme } from './types';

const THEME: VisualTheme = {
  primaryColor: '#00f2ff', // 亮青
  secondaryColor: '#7000ff', // 紫色
  backgroundColor: '#050505',
};

const App: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [sourceType, setSourceType] = useState<'mic' | 'file' | null>(null);
  const [showUI, setShowUI] = useState(true);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioTagRef = useRef<HTMLAudioElement | null>(null);

  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 512;
      analyserRef.current.smoothingTimeConstant = 0.85;
    }
  }, []);

  const stopAll = useCallback(() => {
    if (sourceRef.current) {
      sourceRef.current.disconnect();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    if (audioTagRef.current) {
      audioTagRef.current.pause();
      audioTagRef.current.src = "";
    }
    setSourceType(null);
    setIsPlaying(false);
  }, []);

  const handleMicStart = async () => {
    initAudio();
    stopAll();
    try {
      if (audioContextRef.current?.state === 'suspended') {
        await audioContextRef.current.resume();
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const source = audioContextRef.current!.createMediaStreamSource(stream);
      source.connect(analyserRef.current!);
      sourceRef.current = source;
      setSourceType('mic');
      setIsPlaying(true);
    } catch (err) {
      console.error("Mic access denied", err);
      alert("无法访问麦克风，请检查权限。");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    initAudio();
    stopAll();

    try {
      if (audioContextRef.current?.state === 'suspended') {
        await audioContextRef.current.resume();
      }
      const objectUrl = URL.createObjectURL(file);
      const audio = new Audio(objectUrl);
      audioTagRef.current = audio;
      
      const source = audioContextRef.current!.createMediaElementSource(audio);
      source.connect(analyserRef.current!);
      analyserRef.current!.connect(audioContextRef.current!.destination);
      
      setSourceType('file');
      audio.play();
      setIsPlaying(true);
    } catch (err) {
      console.error("File play error", err);
    }
  };

  const togglePlay = () => {
    if (sourceType === 'file' && audioTagRef.current) {
      if (isPlaying) {
        audioTagRef.current.pause();
      } else {
        audioTagRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  // 交互反馈：点击背景可以隐藏/显示 UI
  const handleBackgroundClick = () => {
    if (sourceType) setShowUI(!showUI);
  };

  return (
    <div 
      className="relative min-h-screen w-full flex flex-col items-center justify-center select-none bg-[#050505] overflow-hidden"
      onClick={handleBackgroundClick}
    >
      <VisualizerCanvas 
        analyser={analyserRef.current} 
        theme={THEME} 
      />

      {/* UI Overlay */}
      <main className={`z-20 w-full max-w-lg px-6 flex flex-col items-center transition-all duration-700 ${showUI ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'}`}>
        {!sourceType ? (
          <div className="text-center">
            <div className="mb-12 relative">
                <div className="absolute inset-0 bg-cyan-500 blur-[80px] opacity-20"></div>
                <h1 className="relative text-7xl font-black tracking-tighter text-white leading-tight">
                  SONIC<br/>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500">
                    PULSE
                  </span>
                </h1>
                <p className="text-white/30 tracking-[0.4em] text-[10px] mt-4 font-bold uppercase">Dynamic Audio Visualizer</p>
            </div>
            
            <div className="flex flex-col gap-4 w-full max-w-xs mx-auto">
              <button 
                onClick={(e) => { e.stopPropagation(); handleMicStart(); }}
                className="flex items-center justify-center gap-4 bg-white text-black py-5 rounded-3xl font-bold hover:scale-105 transition-all active:scale-95 shadow-2xl shadow-cyan-500/20"
              >
                <Mic size={22} className="text-cyan-600" />
                监听麦克风
              </button>
              
              <label 
                className="flex items-center justify-center gap-4 bg-white/5 border border-white/10 text-white py-5 rounded-3xl font-bold hover:bg-white/10 cursor-pointer transition-all hover:border-white/20 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <Upload size={22} className="text-purple-400" />
                选择本地音乐
                <input type="file" className="hidden" accept="audio/*" onChange={handleFileUpload} />
              </label>
            </div>
          </div>
        ) : (
          <div 
            className="fixed bottom-12 left-1/2 -translate-x-1/2 flex items-center gap-6 bg-black/60 backdrop-blur-3xl p-5 rounded-[2.5rem] border border-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-4 px-2">
                <div className="p-3 bg-white/5 rounded-2xl">
                    <Volume2 size={20} className={isPlaying ? 'text-cyan-400' : 'text-white/20'} />
                </div>
                <div className="hidden sm:block">
                    <p className="text-[10px] font-black text-white/20 uppercase tracking-widest">Status</p>
                    <p className="text-xs font-bold text-white tracking-wide">
                        {isPlaying ? 'ACTIVE' : 'PAUSED'}
                    </p>
                </div>
            </div>
            
            <div className="w-px h-10 bg-white/10"></div>
            
            <div className="flex gap-4">
                <button 
                    onClick={togglePlay}
                    className="w-14 h-14 rounded-2xl flex items-center justify-center bg-white text-black hover:scale-110 active:scale-90 transition-all shadow-xl shadow-cyan-500/10"
                >
                    {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="ml-1" />}
                </button>
                <button 
                    onClick={stopAll}
                    className="w-14 h-14 rounded-2xl flex items-center justify-center bg-white/5 text-white/60 hover:bg-red-500/20 hover:text-red-500 transition-all border border-white/5"
                >
                    <X size={24} />
                </button>
            </div>
          </div>
        )}
      </main>

      {/* Decorative Atmosphere */}
      <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] blur-[150px] rounded-full bg-cyan-500/10 animate-pulse duration-[4s]"></div>
          <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] blur-[150px] rounded-full bg-purple-500/10 animate-pulse duration-[6s]"></div>
      </div>
    </div>
  );
};

export default App;
