'use client';

import { HandFlowManager } from '@/components/hand-flow';

export default function HandFlowPage() {
  return (
    <div className="fixed inset-0 w-screen h-screen pointer-events-none overflow-hidden bg-transparent">
      <HandFlowManager />
    </div>
  );
}
