
'use client';

import React from 'react';

export default function MainWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 flex flex-col min-w-0">
      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
