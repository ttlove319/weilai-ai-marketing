'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global Error Boundary caught:', error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-24 text-white bg-black/90">
      <h2 className="text-3xl font-bold mb-4">Something went wrong!</h2>
      <p className="text-gray-400 mb-2">We apologize for the inconvenience.</p>
      <div className="text-red-400 mb-8 max-w-lg overflow-auto p-4 bg-gray-900 rounded border border-red-900/50 font-mono text-sm">
        {error.message || "Unknown error"}
      </div>
      <button
        onClick={() => reset()}
        className="px-6 py-2 bg-blue-600 rounded-full hover:bg-blue-700 transition font-bold"
      >
        Try again
      </button>
    </div>
  );
}
