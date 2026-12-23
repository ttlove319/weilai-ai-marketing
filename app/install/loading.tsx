import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="flex flex-col items-center">
        <Loader2 size={48} className="text-purple-500 animate-spin mb-4" />
        <p className="text-gray-400">正在加载...</p>
      </div>
    </div>
  );
}
