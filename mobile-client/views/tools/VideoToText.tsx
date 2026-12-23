import React, { useState } from 'react';
import { ViewType } from '../../types';

interface Props {
  onBack: () => void;
}

interface Result {
  title: string;
  cover?: string;
  transcript: string;
  copywriting: string;
  videoUrl?: string; // Added videoUrl for playback
}

const VideoToText: React.FC<Props> = ({ onBack }) => {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'transcript' | 'copywriting'>('copywriting');
  const [isPlaying, setIsPlaying] = useState(false);

  const handleProcess = async () => {
    if (!url.trim()) return;

    setLoading(true);
    setError('');
    setResult(null);
    setIsPlaying(false);

    try {
      const res = await fetch('/api/tools/video-to-text', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || '处理失败，请检查链接或重试');
      } else {
        setResult(data);
      }
    } catch (err) {
      setError('网络请求失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
    } catch (err) {
      console.log('Clipboard access denied');
    }
  };

  const fillExample = () => {
    setUrl('https://www.bilibili.com/video/BV1uT4y1P7CX'); // Example Bilibili video
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    // Could add a toast here
  };

  return (
    <div className="h-full bg-[#02040a] flex flex-col text-white relative overflow-hidden">
       {/* Background */}
       <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-teal-900/20 via-[#02040a] to-[#02040a]"></div>
       
       {/* Header */}
       <div className="relative z-10 p-6 flex items-center">
         <button 
           onClick={onBack}
           className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center border border-white/10 active:scale-95 transition-all hover:bg-white/10"
         >
           <i className="fas fa-arrow-left text-white/70"></i>
         </button>
         <h1 className="ml-4 text-xl font-black tracking-wider text-teal-400 uppercase">视频转文案</h1>
       </div>

       {/* Content */}
       <div className="flex-1 relative z-10 p-6 overflow-y-auto">
         {/* Input Section */}
         <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6 backdrop-blur-xl">
           <label className="text-xs font-bold text-teal-500/80 uppercase tracking-widest mb-2 block">
             视频链接
           </label>
           <div className="relative">
             <input
               type="text"
               value={url}
               onChange={(e) => setUrl(e.target.value)}
               placeholder="粘贴 YouTube, B站, 抖音等链接..."
               className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none focus:border-teal-500/50 transition-colors pr-10"
             />
             {url && (
               <button 
                 onClick={() => setUrl('')}
                 className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white"
               >
                 <i className="fas fa-times-circle"></i>
               </button>
             )}
           </div>
           
           <div className="flex gap-3 mt-4">
             <button
               onClick={handlePaste}
               className="flex-1 py-3 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white/70 hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center space-x-2"
             >
               <i className="fas fa-paste"></i>
               <span>粘贴链接</span>
             </button>
             <button
               onClick={fillExample}
               className="w-10 py-3 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-teal-400/70 hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center"
               title="试一试"
             >
               <i className="fas fa-vial"></i>
             </button>
             <button
               onClick={handleProcess}
               disabled={loading || !url}
               className={`flex-[2] py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-xs font-bold text-white shadow-lg shadow-teal-500/20 flex items-center justify-center space-x-2 transition-all ${loading || !url ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.02] active:scale-95'}`}
             >
               {loading ? (
                 <>
                   <i className="fas fa-circle-notch fa-spin"></i>
                   <span>AI 处理中...</span>
                 </>
               ) : (
                 <>
                   <i className="fas fa-wand-magic-sparkles"></i>
                   <span>生成文案</span>
                 </>
               )}
             </button>
           </div>
           
           {loading && (
             <div className="mt-4 text-center">
                <p className="text-[10px] text-white/40 animate-pulse">
                  视频下载与 AI 分析可能需要 30-60 秒，请耐心等待...
                </p>
             </div>
           )}
         </div>

         {/* Error Message */}
         {error && (
           <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6 flex items-start space-x-3 animate-in fade-in slide-in-from-top-2">
             <i className="fas fa-exclamation-circle text-red-400 mt-0.5"></i>
             <p className="text-sm text-red-200/80">{error}</p>
           </div>
         )}

         {/* Result Area */}
         {result && (
           <div className="animate-in fade-in slide-in-from-bottom-4 space-y-4">
             {/* Header Info */}
             <div className="flex flex-col bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className="relative aspect-video bg-black/50 group">
                  {isPlaying && result.videoUrl ? (
                    <video 
                      src={`/api/proxy-download?url=${encodeURIComponent(result.videoUrl)}`} 
                      controls 
                      autoPlay 
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <>
                      {result.cover ? (
                        <img 
                          src={result.cover} 
                          className="w-full h-full object-cover cursor-pointer" 
                          alt="cover" 
                          onClick={() => setIsPlaying(true)}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/20">
                          <i className="fas fa-video text-4xl"></i>
                        </div>
                      )}
                      
                      {result.videoUrl && (
                        <div 
                          className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors cursor-pointer"
                          onClick={() => setIsPlaying(true)}
                        >
                          <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <i className="fas fa-play text-white ml-1"></i>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
                
                <div className="p-3">
                  <h3 className="text-sm font-bold text-white line-clamp-1">{result.title}</h3>
                  <p className="text-[10px] text-white/50 mt-1">AI 已完成内容提取与改写</p>
                </div>
             </div>

             {/* Tabs */}
             <div className="flex bg-black/20 p-1 rounded-xl">
               <button
                 onClick={() => setActiveTab('copywriting')}
                 className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'copywriting' ? 'bg-white/10 text-white shadow-sm' : 'text-white/40 hover:text-white/60'}`}
               >
                 AI 文案
               </button>
               <button
                 onClick={() => setActiveTab('transcript')}
                 className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'transcript' ? 'bg-white/10 text-white shadow-sm' : 'text-white/40 hover:text-white/60'}`}
               >
                 原始逐字稿
               </button>
             </div>

             {/* Text Content */}
             <div className="bg-white/5 border border-white/10 rounded-2xl p-5 min-h-[200px] relative group">
               <div className="whitespace-pre-wrap text-sm leading-relaxed text-white/90 font-light">
                 {activeTab === 'copywriting' ? result.copywriting : result.transcript}
               </div>
               
               <button
                 onClick={() => handleCopy(activeTab === 'copywriting' ? result.copywriting : result.transcript)}
                 className="absolute top-4 right-4 w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center text-white/60 hover:bg-white/20 hover:text-white transition-all opacity-0 group-hover:opacity-100"
               >
                 <i className="fas fa-copy"></i>
               </button>
             </div>
           </div>
         )}
       </div>
    </div>
  );
};

export default VideoToText;
