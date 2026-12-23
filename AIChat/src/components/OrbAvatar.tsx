import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export type Emotion = 'neutral' | 'happy' | 'sad' | 'angry' | 'surprised' | 'thinking';

interface OrbAvatarProps {
  emotion?: Emotion;
  isThinking?: boolean;
  size?: number;
}

const emotionConfig: Record<Emotion, { color: string; glow: string; eyeScale?: number }> = {
  neutral: { color: 'rgba(34, 211, 238, 0.8)', glow: 'rgba(34, 211, 238, 0.4)' },
  happy: { color: 'rgba(250, 204, 21, 0.8)', glow: 'rgba(250, 204, 21, 0.4)', eyeScale: 1.2 },
  sad: { color: 'rgba(59, 130, 246, 0.8)', glow: 'rgba(59, 130, 246, 0.4)', eyeScale: 0.8 },
  angry: { color: 'rgba(239, 68, 68, 0.8)', glow: 'rgba(239, 68, 68, 0.4)' },
  surprised: { color: 'rgba(168, 85, 247, 0.8)', glow: 'rgba(168, 85, 247, 0.4)', eyeScale: 1.5 },
  thinking: { color: 'rgba(34, 197, 94, 0.8)', glow: 'rgba(34, 197, 94, 0.4)' },
};

export const OrbAvatar: React.FC<OrbAvatarProps> = ({ 
  emotion = 'neutral', 
  isThinking = false,
  size = 120 
}) => {
  const [eyePos, setEyePos] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);

  const currentEmotion = isThinking ? 'thinking' : emotion;
  const config = emotionConfig[currentEmotion];

  // Random eye movement
  useEffect(() => {
    const moveInterval = setInterval(() => {
      if (Math.random() > 0.7) {
        setEyePos({
          x: (Math.random() - 0.5) * 15,
          y: (Math.random() - 0.5) * 10,
        });
      } else {
        setEyePos({ x: 0, y: 0 });
      }
    }, 2000);

    return () => clearInterval(moveInterval);
  }, []);

  // Random blinking
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      if (Math.random() > 0.8) {
        setIsBlinking(true);
        setTimeout(() => setIsBlinking(false), 150);
      }
    }, 3000);

    return () => clearInterval(blinkInterval);
  }, []);

  return (
    <div 
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* Outer Glow */}
      <motion.div
        animate={{
          scale: [1, 1.1, 1],
          opacity: [0.3, 0.6, 0.3],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className="absolute inset-0 rounded-full blur-2xl"
        style={{ backgroundColor: config.glow }}
      />

      {/* Main Orb Body */}
      <motion.div
        animate={{
          y: [0, -5, 0],
          scale: isThinking ? [1, 1.05, 1] : 1,
        }}
        transition={{
          duration: isThinking ? 1.5 : 4,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className="relative w-full h-full rounded-full overflow-hidden border border-white/20 shadow-inner"
        style={{
          background: `radial-gradient(circle at 30% 30%, white 0%, ${config.color} 40%, rgba(0,0,0,0.4) 100%)`,
          backdropFilter: 'blur(8px)',
        }}
      >
        {/* Fluid Highlight */}
        <motion.div
          animate={{
            rotate: [0, 360],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute inset-0 opacity-30"
          style={{
            background: `conic-gradient(from 0deg, transparent, white, transparent)`,
          }}
        />

        {/* Eyes Container */}
        <motion.div
          animate={{
            x: eyePos.x,
            y: eyePos.y,
          }}
          transition={{ type: 'spring', stiffness: 100, damping: 15 }}
          className="absolute inset-0 flex items-center justify-center gap-4"
        >
          {[0, 1].map((i) => (
            <motion.div
              key={i}
              animate={{
                height: isBlinking ? 2 : (size * 0.15 * (config.eyeScale || 1)),
                scaleX: currentEmotion === 'angry' ? 1.2 : 1,
                rotate: currentEmotion === 'angry' ? (i === 0 ? 15 : -15) : 0,
              }}
              className="bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)]"
              style={{
                width: size * 0.08,
              }}
            />
          ))}
        </motion.div>
      </motion.div>

      {/* Thinking Ring */}
      <AnimatePresence>
        {isThinking && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1.2, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            className="absolute inset-0 rounded-full border-2 border-dashed border-green-400/50"
            style={{
              animation: 'spin 3s linear infinite'
            }}
          />
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}} />
    </div>
  );
};
