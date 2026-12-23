import React, { useState, useEffect, useRef } from 'react';

interface TypewriterTextProps {
  text: string;
  speed?: number;
  className?: string;
}

export default function TypewriterText({ text, speed = 50, className = '' }: TypewriterTextProps) {
  const [displayedText, setDisplayedText] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef(text);
  const indexRef = useRef(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Reset when text changes significantly (not just appending)
  useEffect(() => {
    // If the new text is not an extension of the current text (or we are starting over)
    if (!text.startsWith(textRef.current) && text !== textRef.current) {
      setDisplayedText('');
      indexRef.current = 0;
    }
    textRef.current = text;
    
    // Clear existing timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    timerRef.current = setInterval(() => {
      if (indexRef.current < text.length) {
        setDisplayedText((prev) => text.slice(0, indexRef.current + 1));
        indexRef.current++;
        
        // Auto scroll to bottom
        if (containerRef.current) {
          containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
      } else {
        if (timerRef.current) {
          clearInterval(timerRef.current);
        }
      }
    }, speed);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [text, speed]);

  // Ensure scroll sticks to bottom when content updates
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [displayedText]);

  return (
    <div 
      ref={containerRef}
      className={`overflow-y-auto scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-transparent ${className}`}
      style={{ maxHeight: '4.5em', lineHeight: '1.5em' }}
    >
      <span className="whitespace-pre-wrap">{displayedText}</span>
      <span className="inline-block w-2 h-4 bg-green-400 ml-1 animate-pulse align-middle"></span>
    </div>
  );
}
