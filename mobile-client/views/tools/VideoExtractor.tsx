import React, { useState } from 'react';
import { ViewType } from '../../types';

interface Props {
  onBack: () => void;
}

interface VideoInfo {
  title: string;
  thumbnail?: string;
  videoUrl?: string;
  platform?: string;
  description?: string;
  error?: string;
}

const VideoExtractor: React.FC<Props> = ({ onBack }) => {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VideoInfo | null>(null);
  const [error, setError] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);

  const handleParse = async () => {
    if (!url.trim()) return;

    setLoading(true);
    setError('');
    setResult(null);
    setIsPlaying(false);

    try {
      const res = await fetch('/api/tools/video-parser', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || '解析失败，请检查链接');
      } else {
        setResult(data);
      }
    } catch (err) {
      setError('网络请求失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (result?.videoUrl) {
      // Create a temporary link to trigger download
      // Using the proxy-download API if available, or direct link
      const downloadUrl = `/api/proxy-download?url=${encodeURIComponent(result.videoUrl)}&filename=${encodeURIComponent(result.title || 'video')}.mp4`;
      
      // Check if user is on a mobile device that might block downloads (like WeChat)
      const isWeChat = /MicroMessenger/i.test(navigator.userAgent);
      if (isWeChat) {
        alert('请点击右上角菜单，选择"在浏览器打开"以进行下载');
        return;
      }
      
      window.open(downloadUrl, '_blank');
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
    } catch (err) {
      // Fallback or ignore if permission denied
      console.log('Clipboard access denied');
    }
  };

  const fillExample = () => {
    setUrl('https://www.bilibili.com/video/BV1uT4y1P7CX'); // Example Bilibili video
  };

  return (
    <div className="h-full bg-[#02040a] flex flex-col text-white relative overflow-hidden">
       {/* Background */}
       <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/20 via-[#02040a] to-[#02040a]"></div>
       
       {/* Header */}
       <div className="relative z-10 p-6 flex items-center">
         <button 
           onClick={onBack}
           className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center border border-white/10 active:scale-95 transition-all hover:bg-white/10"
         >
           <i className="fas fa-arrow-left text-white/70"></i>
         </button>
         <h1 className="ml-4 text-xl font-black tracking-wider text-emerald-400 uppercase">视频提取</h1>
       </div>

       {/* Content */}
       <div className="flex-1 relative z-10 p-6 overflow-y-auto">
         {/* Input Section */}
         <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6 backdrop-blur-xl">
           <label className="text-xs font-bold text-emerald-500/80 uppercase tracking-widest mb-2 block">
             视频链接
           </label>
           <div className="relative">
             <input
               type="text"
               value={url}
               onChange={(e) => setUrl(e.target.value)}
               placeholder="粘贴 YouTube, B站, 抖音等链接..."
               className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none focus:border-emerald-500/50 transition-colors pr-10"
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
               className="w-10 py-3 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-emerald-400/70 hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center"
               title="试一试"
             >
               <i className="fas fa-vial"></i>
             </button>
             <button
               onClick={handleParse}
               disabled={loading || !url}
               className={`flex-[2] py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 flex items-center justify-center space-x-2 transition-all ${loading || !url ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.02] active:scale-95'}`}
             >
               {loading ? (
                 <>
                   <i className="fas fa-circle-notch fa-spin"></i>
                   <span>解析中...</span>
                 </>
               ) : (
                 <>
                   <i className="fas fa-magic"></i>
                   <span>立即解析</span>
                 </>
               )}
             </button>
           </div>
         </div>

         {/* Error Message */}
         {error && (
           <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6 flex items-start space-x-3 animate-in fade-in slide-in-from-top-2">
             <i className="fas fa-exclamation-circle text-red-400 mt-0.5"></i>
             <p className="text-sm text-red-200/80">{error}</p>
           </div>
         )}

         {/* Result Card */}
         {result && (
           <div className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 shadow-2xl">
             {/* Thumbnail Area */}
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
                   {result.thumbnail ? (
                     <img 
                       src={result.thumbnail} 
                       alt="Thumbnail" 
                       className="w-full h-full object-cover cursor-pointer"
                       onClick={() => setIsPlaying(true)}
                     />
                   ) : (
                     <div className="w-full h-full flex items-center justify-center text-white/20">
                       <i className="fas fa-video text-4xl"></i>
                     </div>
                   )}
                   
                   {/* Play Button Overlay */}
                   <div 
                     className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors cursor-pointer"
                     onClick={() => setIsPlaying(true)}
                   >
                     <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center group-hover:scale-110 transition-transform">
                       <i className="fas fa-play text-white ml-1 text-2xl"></i>
                     </div>
                   </div>
                   
                   {/* Platform Tag */}
                   <div className="absolute top-3 left-3 px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg border border-white/10 flex items-center space-x-1">
                     <i className={`fab ${
                       result.platform === 'YouTube' ? 'fa-youtube text-red-500' :
                       result.platform === 'Bilibili' ? 'fa-bilibili text-blue-400' :
                       result.platform === 'TikTok' || result.platform === 'Douyin' ? 'fa-tiktok text-white' :
                       'fa-play-circle text-emerald-400'
                     } text-xs`}></i>
                     <span className="text-[10px] font-bold uppercase tracking-wider">{result.platform || 'VIDEO'}</span>
                   </div>
                 </>
               )}
             </div>

             {/* Info Area */}
             <div className="p-5">
               <h3 className="font-bold text-white leading-tight mb-2 line-clamp-2">
                 {result.title}
               </h3>
               {result.description && (
                 <p className="text-xs text-white/50 line-clamp-2 mb-4">
                   {result.description}
                 </p>
               )}

               {/* Action Buttons */}
               <div className="flex flex-col gap-3">
                 <button
                   onClick={handleDownload}
                   className="w-full py-3.5 rounded-xl bg-white text-black font-bold text-sm shadow-xl flex items-center justify-center space-x-2 active:scale-95 transition-transform"
                 >
                   <i className="fas fa-download"></i>
                   <span>下载无水印视频</span>
                 </button>
                 
                 <div className="flex gap-3">
                   <button
                     onClick={() => {
                        if (result.videoUrl) {
                          navigator.clipboard.writeText(result.videoUrl);
                          // Optional: Add toast feedback
                        }
                     }}
                     className="flex-1 py-3 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white/70 hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center space-x-2"
                   >
                     <i className="fas fa-link"></i>
                     <span>复制链接</span>
                   </button>
                   <button
                     onClick={() => {
                        if (result.thumbnail) {
                           // Open thumbnail in new tab
                           window.open(result.thumbnail, '_blank');
                        }
                     }}
                     className="flex-1 py-3 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white/70 hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center space-x-2"
                   >
                     <i className="fas fa-image"></i>
                     <span>查看封面</span>
                   </button>
                 </div>
               </div>
             </div>
           </div>
         )}
         
         {/* Tips */}
         {!result && !loading && (
           <div className="mt-8 text-center">
             <p className="text-[10px] text-white/20 uppercase tracking-widest mb-4">Supported Platforms</p>
             <div className="flex justify-center space-x-6 text-2xl text-white/30">
               <i className="fab fa-youtube hover:text-red-500 transition-colors"></i>
               <i className="fab fa-tiktok hover:text-white transition-colors"></i>
               <i className="fab fa-bilibili hover:text-blue-400 transition-colors"></i>
               <i className="fab fa-instagram hover:text-pink-500 transition-colors"></i>
             </div>
           </div>
         )}
       </div>
    </div>
  );
};

export default VideoExtractor;
