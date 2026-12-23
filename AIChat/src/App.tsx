import React from 'react';
import { OrbAIChat } from './OrbAIChat';

export default function App() {
  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      {/* 
          OrbAIChat is now a standalone component.
          You can use it as a widget (isStandalone={false}) 
          or as a full-page chat (isStandalone={true}).
      */}
      <OrbAIChat isStandalone={true} />
    </div>
  );
}
