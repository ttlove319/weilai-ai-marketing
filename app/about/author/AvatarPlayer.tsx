'use client';

import { User, Disc } from 'lucide-react';
import Image from 'next/image';

interface AvatarPlayerProps {
  avatarUrl: string | null;
  name: string;
  isPlaying: boolean;
  onToggle: () => void;
}

export default function AvatarPlayer({ avatarUrl, name, isPlaying, onToggle }: AvatarPlayerProps) {
  return (
    <div className="shrink-0 relative group/player cursor-pointer z-20" onClick={onToggle}>
        {/* Glow effect */}
        <div className={`absolute inset-0 bg-gradient-to-r from-purple-500 to-blue-500 rounded-full blur-2xl transition-opacity duration-700 ${isPlaying ? 'opacity-60 animate-pulse' : 'opacity-20 group-hover/player:opacity-40'}`}></div>
        
        {/* Vinyl Record Container */}
        <div className={`w-48 h-48 md:w-64 md:h-64 rounded-full overflow-hidden border-4 border-gray-900 shadow-2xl relative ring-4 ring-white/5 hover:ring-purple-500/30 transition-all duration-500 flex items-center justify-center bg-gray-900 ${isPlaying ? 'animate-[spin_4s_linear_infinite]' : ''}`}>
            
            {/* Vinyl Texture (Grooves) */}
            <div className="absolute inset-0 rounded-full" 
                 style={{
                     background: 'repeating-radial-gradient(#111 0, #111 2px, #222 3px, #222 4px)'
                 }}>
            </div>
            
            {/* Record Shine/Reflection */}
             <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-transparent rounded-full pointer-events-none"></div>

            {/* Avatar Label */}
            <div className="relative w-[70%] h-[70%] rounded-full overflow-hidden border-2 border-gray-800 shadow-lg z-10">
                {avatarUrl ? (
                    <Image src={avatarUrl} alt={name} fill className="object-cover" />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center text-gray-400">
                        <User size={40} />
                    </div>
                )}
            </div>
            
            {/* Play/Pause Overlay Hint (only when not playing and hovered) */}
            {!isPlaying && (
                <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 opacity-0 group-hover/player:opacity-100 transition-opacity duration-300 rounded-full">
                    <Disc className="w-12 h-12 text-white/80" />
                </div>
            )}
        </div>
    </div>
  );
}
