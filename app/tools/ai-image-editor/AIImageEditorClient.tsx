'use client';

import { useState, useEffect } from "react";
import AIImageEditor from "../../components/AIImageEditor";

export default function AIImageEditorClient() {
  const [voiceCommand, setVoiceCommand] = useState("");

  // Listen for global AI commands
  useEffect(() => {
    const handleVoiceCommand = (e: Event) => {
      const text = (e as CustomEvent).detail;
      setVoiceCommand(text);
      
      // Reset after processing to allow the same command to be triggered again
      // and to clear the "Listening..." state in the editor UI
      setTimeout(() => {
        setVoiceCommand("");
      }, 2000);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('ai-user-input', handleVoiceCommand);
    }
    
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('ai-user-input', handleVoiceCommand);
      }
    };
  }, []);

  return (
    <div className="flex-1 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-black to-black text-white pt-24 px-6 pb-12 overflow-hidden">
      {/* Background Ambience */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-900/10 rounded-full blur-[120px]" />
      </div>

      <div className="container mx-auto max-w-7xl h-[calc(100vh-140px)] flex flex-col relative z-10">
        <AIImageEditor voiceCommand={voiceCommand} />
      </div>
    </div>
  );
}
