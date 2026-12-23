'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HandFlowState, GestureType, Point } from './types';

interface VisualFeedbackProps {
  state: HandFlowState;
  gesture: GestureType;
  cursor?: Point; // Normalized 0-1
  activationProgress: number; // 0-100
  isHovering?: boolean;
}

const VisualFeedback: React.FC<VisualFeedbackProps> = ({
  state,
  gesture,
  cursor,
  activationProgress,
  isHovering = false,
}) => {
  // Convert normalized coordinates to screen pixels
  const cursorX = cursor ? cursor.x * (typeof window !== 'undefined' ? window.innerWidth : 1000) : 0;
  const cursorY = cursor ? cursor.y * (typeof window !== 'undefined' ? window.innerHeight : 1000) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {/* 1. Status Indicator (Bottom Right) */}
      <div className="hidden md:flex absolute bottom-8 right-8 items-center gap-3">
        <motion.div
          animate={{
            scale: state === 'ACTIVE' ? 1.1 : 1,
            opacity: state === 'IDLE' ? 0.5 : 1,
          }}
          className={`rounded-full px-4 py-2 text-sm font-medium backdrop-blur-md transition-colors duration-300 ${
            state === 'ACTIVE'
              ? 'bg-green-500/20 text-green-400 border border-green-500/30'
              : state === 'DETECTING'
              ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
              : 'bg-gray-800/50 text-gray-400 border border-gray-700/30'
          }`}
        >
          {state === 'IDLE' && 'Waiting for Hand...'}
          {state === 'DETECTING' && `Detecting... ${Math.round(activationProgress)}%`}
          {state === 'ACTIVE' && 'HandFlow Active'}
          {state === 'COOLDOWN' && 'Processing...'}
        </motion.div>
        
        {/* Gesture Icon */}
        <AnimatePresence>
          {gesture !== 'NONE' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-full bg-white/10 p-2 text-white backdrop-blur-md"
            >
              {getGestureIcon(gesture)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. Cursor (Virtual Mouse) */}
      {cursor && (state === 'ACTIVE' || state === 'DETECTING') && (
        <motion.div
          className={`absolute h-6 w-6 -ml-3 -mt-3 rounded-full shadow-[0_0_15px_rgba(255,255,255,0.5)] backdrop-blur-sm flex items-center justify-center overflow-hidden ${
            isHovering ? 'border-2 border-white/80 scale-125' : 'border-0 scale-100'
          }`}
          animate={{
            x: cursorX,
            y: cursorY,
            scale: gesture === 'CLICK' ? 0.8 : (isHovering ? 1.25 : 1),
          }}
          transition={{
            type: 'spring',
            damping: 25,
            stiffness: 300,
            mass: 0.5
          }}
        >
          {/* Circular Dynamic Gradient Background */}
          <div className="absolute inset-0 bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 opacity-90 animate-spin duration-3000" />
          <div className="absolute inset-[2px] rounded-full bg-black/20 backdrop-blur-sm z-0" />

          {/* Activation Ring */}
          {state === 'DETECTING' && (
             <svg className="absolute -inset-2 h-10 w-10 rotate-[-90deg]">
               <circle
                 cx="20"
                 cy="20"
                 r="18"
                 fill="none"
                 stroke="currentColor"
                 strokeWidth="2"
                 className="text-white/30"
               />
               <circle
                 cx="20"
                 cy="20"
                 r="18"
                 fill="none"
                 stroke="currentColor"
                 strokeWidth="2"
                 className="text-cyan-400"
                 strokeDasharray="113"
                 strokeDashoffset={113 - (113 * activationProgress) / 100}
                 strokeLinecap="round"
               />
             </svg>
          )}
        </motion.div>
      )}
      
      {/* 3. Global Feedback (Flash on Action) */}
      <AnimatePresence>
         {gesture === 'SWIPE_LEFT' && <FeedbackFlash position="left" />}
         {gesture === 'SWIPE_RIGHT' && <FeedbackFlash position="right" />}
         {gesture === 'SWIPE_UP' && <FeedbackFlash position="top" />}
         {gesture === 'SWIPE_DOWN' && <FeedbackFlash position="bottom" />}
         {gesture === 'FIST' && <FeedbackFlash position="center" />}
      </AnimatePresence>
    </div>
  );
};

const FeedbackFlash = ({ position }: { position: 'left' | 'right' | 'top' | 'bottom' | 'center' }) => {
  const styleMap = {
    left: 'left-0 top-0 bottom-0 w-32 bg-gradient-to-r from-cyan-500/20 to-transparent',
    right: 'right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-cyan-500/20 to-transparent',
    top: 'top-0 left-0 right-0 h-32 bg-gradient-to-b from-cyan-500/20 to-transparent',
    bottom: 'bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-cyan-500/20 to-transparent',
    center: 'inset-0 bg-white/10',
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className={`absolute ${styleMap[position]} pointer-events-none`}
    />
  );
};

function getGestureIcon(gesture: GestureType) {
  switch (gesture) {
    case 'OPEN_PALM': return '✋';
    case 'FIST': return '✊';
    case 'POINT': return '👆';
    case 'SWIPE_LEFT': return '⬅️';
    case 'SWIPE_RIGHT': return '➡️';
    case 'SWIPE_UP': return '⬆️';
    case 'SWIPE_DOWN': return '⬇️';
    case 'CLICK': return '🖱️';
    default: return null;
  }
}

export default VisualFeedback;
