
'use client';

import { useEffect } from 'react';
import { RefreshCcw } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Updates page error:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#02103d] text-white">
      <div className="pt-20 md:pt-32 px-4 md:px-6 pb-10 max-w-7xl mx-auto flex flex-col items-center justify-center">
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-8 max-w-md text-center backdrop-blur-sm">
        <h2 className="text-xl font-bold text-red-400 mb-4">加载失败</h2>
        <p className="text-gray-400 mb-6">获取动态列表时遇到问题，请稍后重试。</p>
        <button
          onClick={reset}
          className="flex items-center gap-2 px-6 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-full transition-all mx-auto"
        >
          <RefreshCcw size={16} />
          重试
        </button>
        </div>
      </div>
    </div>
  );
}
