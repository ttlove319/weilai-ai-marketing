'use client';

import { useState, useRef, useEffect } from 'react';
import DOMPurify from 'isomorphic-dompurify';
import AvatarPlayer from './AvatarPlayer';
import MusicWave from './MusicWave';

interface AuthorCardProps {
  name: string;
  avatar: string | null;
  musicUrl: string | null;
  content: string;
}

export default function AuthorCard({ name, avatar, musicUrl, content }: AuthorCardProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  // Add a state to trigger re-render when analyser is ready
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);

  useEffect(() => {
    if (musicUrl) {
      // 1. Create Audio Element
      const audio = new Audio();
      audio.src = musicUrl;
      audio.loop = true;
      // audio.crossOrigin = "anonymous"; // Removed to avoid issues with local files
      audioRef.current = audio;

      audio.addEventListener('ended', () => setIsPlaying(false));
      
      return () => {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
           audioContextRef.current.close();
        }
      };
    }
  }, [musicUrl]);

  const initAudioContext = () => {
     if (!audioRef.current) return;
     if (audioContextRef.current) return; // Already initialized

     try {
         const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
         const ctx = new AudioContext();
         const analyser = ctx.createAnalyser();
         analyser.fftSize = 256; 
         
         const source = ctx.createMediaElementSource(audioRef.current);
         source.connect(analyser);
         analyser.connect(ctx.destination);

         audioContextRef.current = ctx;
         analyserRef.current = analyser;
         sourceRef.current = source;
         
         // Update state to pass analyser to child
         setAnalyserNode(analyser);
     } catch (e) {
         console.error("Web Audio API setup failed:", e);
     }
  };

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        // Ensure AudioContext is initialized and running
        if (!audioContextRef.current) {
            initAudioContext();
        }
        if (audioContextRef.current?.state === 'suspended') {
            audioContextRef.current.resume();
        }

        audioRef.current.play().catch((err) => {
          console.error("Failed to play audio:", err);
          setIsPlaying(false);
        });
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying]);

  const togglePlay = () => {
    if (!musicUrl) {
      alert('未配置背景音乐');
      return;
    }
    setIsPlaying(!isPlaying);
  };

  return (
    <div className="bg-gradient-to-br from-gray-900/80 to-black/60 backdrop-blur-2xl border border-gray-700/50 rounded-[2.5rem] p-8 md:p-16 shadow-[0_0_50px_-12px_rgba(100,100,255,0.1)] relative overflow-hidden group">
         {/* Decorative Elements */}
         <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-[100px] pointer-events-none group-hover:bg-purple-600/20 transition-colors duration-1000"></div>
         <div className="absolute bottom-0 left-0 w-80 h-80 bg-blue-600/10 rounded-full blur-[100px] pointer-events-none group-hover:bg-blue-600/20 transition-colors duration-1000"></div>
         
         {/* Music Wave Visualizer */}
         <MusicWave isPlaying={isPlaying} analyser={analyserNode} />

         <div className="flex flex-col md:flex-row gap-12 items-center md:items-start relative z-10">
             {/* Avatar Player */}
             <AvatarPlayer 
                avatarUrl={avatar} 
                name={name} 
                isPlaying={isPlaying} 
                onToggle={togglePlay} 
             />

             {/* Content */}
             <div className="flex-1 text-center md:text-left space-y-8">
                 <div className="space-y-4">
                     <h1 className="text-5xl md:text-6xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#00FFCC] via-[#00E5FF] via-[#00B8FF] via-[#0091FF] to-[#E0FFFF] animate-gradient bg-[length:200%_auto] tracking-tight drop-shadow-sm">{name}</h1>
                     <div className="h-2 w-32 bg-gradient-to-r from-[#0091FF] to-[#00FFCC] rounded-full mx-auto md:mx-0 shadow-[0_0_20px_rgba(0,229,255,0.5)]"></div>
                 </div>
                 
                 <div 
                    className="prose prose-invert prose-lg max-w-none text-gray-300 leading-relaxed [&>p]:mb-6 [&>h3]:text-[#00E5FF] [&>h3]:text-xl [&>h3]:font-bold [&>h3]:mt-8 [&>ul]:list-disc [&>ul]:pl-5 [&>li]:mb-2"
                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }}
                 />
             </div>
         </div>
     </div>
  );
}
