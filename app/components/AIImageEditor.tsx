"use client";

import { useState, useRef, useEffect } from "react";
import { Upload, Wand2, Download, X, RefreshCw, Sliders, Image as ImageIcon, Crop, Layers, Zap, Circle, Square } from "lucide-react";

interface AIImageEditorProps {
  voiceCommand?: string;
  onProcessComplete?: (result: string) => void;
}

type FilterType = 'brightness' | 'contrast' | 'saturation' | 'grayscale' | 'sepia';

interface ImageFilters {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
}

const DEFAULT_FILTERS: ImageFilters = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
};

export default function AIImageEditor({ voiceCommand, onProcessComplete }: AIImageEditorProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ai' | 'adjust'>('ai');
  const [filters, setFilters] = useState<ImageFilters>(DEFAULT_FILTERS);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isRound, setIsRound] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewImageRef = useRef<HTMLImageElement>(null);

  // Handle Voice Commands
  const lastProcessedCmd = useRef("");

  useEffect(() => {
    // Reset lastProcessedCmd when voiceCommand is cleared (e.g. when starting a new recording)
    if (!voiceCommand) {
      lastProcessedCmd.current = "";
      return;
    }
    
    if (voiceCommand === lastProcessedCmd.current) return;
    
    const cmd = voiceCommand.toLowerCase();
    // Only process command if it's different from the last one
    
    console.log("AI Editor received command:", cmd);
    lastProcessedCmd.current = voiceCommand;

    if (cmd.includes("上传") || cmd.includes("选择图片")) {
      fileInputRef.current?.click();
      setStatusMessage("正在打开文件选择器...");
    } 
    else if (cmd.includes("清除") || cmd.includes("删除") || cmd.includes("重置")) {
      clearImage();
      setStatusMessage("已清除图片");
    }
    else if (cmd.includes("去背景") || cmd.includes("抠图")) {
        handleAIAction('remove-bg');
    }
    else if (cmd.includes("增强") || cmd.includes("清晰")) {
        handleAIAction('enhance');
    }
    else if (cmd.includes("风格") || cmd.includes("卡通")) {
        handleAIAction('style');
    }
    else if (cmd.includes("变亮") || cmd.includes("亮一点")) {
        adjustFilter('brightness', 10);
    }
    else if (cmd.includes("变暗") || cmd.includes("暗一点")) {
        adjustFilter('brightness', -10);
    }
    else if (cmd.includes("对比度") && (cmd.includes("高") || cmd.includes("加"))) {
        adjustFilter('contrast', 10);
    }
    else if (cmd.includes("黑白") || cmd.includes("去色")) {
        setFilters(prev => ({ ...prev, grayscale: 100 }));
        setStatusMessage("已应用黑白滤镜");
    }
    else if (cmd.includes("复原") || cmd.includes("还原")) {
        setFilters(DEFAULT_FILTERS);
        setStatusMessage("已重置所有调整");
    }
    
    // Clear status message after 5 seconds
    const timer = setTimeout(() => setStatusMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [voiceCommand]);

  const adjustFilter = (type: FilterType, amount: number) => {
    setFilters(prev => {
        const newVal = Math.max(0, Math.min(200, prev[type] + amount));
        // Also show the action in console for debugging
        console.log(`Adjusting ${type} by ${amount}, new value: ${newVal}`);
        setStatusMessage(`已调整 ${type}: ${newVal}%`);
        return { ...prev, [type]: newVal };
    });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setSelectedImage(e.target?.result as string);
        setProcessedImage(null);
        setFilters(DEFAULT_FILTERS);
        setStatusMessage("图片上传成功");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAIAction = (action: string) => {
    if (!selectedImage) {
        setStatusMessage("请先上传图片");
        return;
    }
    
    setIsProcessing(true);
    setStatusMessage("AI 正在处理中...");
    
    // Simulate AI processing
    setTimeout(() => {
      // In a real app, this would call an API
      // For now, we'll just pretend we did something and maybe apply a filter to visualize it
      if (action === 'remove-bg') {
         // Mock: just assume success
         setStatusMessage("背景移除成功 (模拟)");
      } else if (action === 'enhance') {
         setFilters(prev => ({ ...prev, contrast: 110, saturation: 110, brightness: 105 }));
         setStatusMessage("画质增强成功");
      } else if (action === 'style') {
         setFilters(prev => ({ ...prev, sepia: 50, contrast: 120 }));
         setStatusMessage("风格迁移成功");
      }
      
      setProcessedImage(selectedImage); 
      setIsProcessing(false);
      if (onProcessComplete) onProcessComplete(selectedImage);
    }, 2000);
  };

  const clearImage = () => {
    setSelectedImage(null);
    setProcessedImage(null);
    setFilters(DEFAULT_FILTERS);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const getFilterString = () => {
    return `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) grayscale(${filters.grayscale}%) sepia(${filters.sepia}%)`;
  };

  return (
    <div className="w-full h-full flex flex-col gap-6 text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-2">
        <h2 className="text-2xl font-bold flex items-center gap-3 text-white">
          <Wand2 className="text-purple-400" size={28} />
          AI 智能修图
        </h2>
        <div className="flex items-center gap-4">
            {statusMessage && (
                <span className="text-sm font-medium text-green-400 animate-pulse bg-green-400/10 px-4 py-1.5 rounded-full border border-green-400/20">
                    {statusMessage}
                </span>
            )}
            <div className="text-sm text-gray-400 flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                <div className={`w-2 h-2 rounded-full ${voiceCommand ? 'bg-green-500 animate-pulse' : 'bg-gray-600'}`} />
                {voiceCommand ? "正在聆听指令..." : "支持语音控制"}
            </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-col lg:flex-row gap-8 flex-1 min-h-[500px]">
        
        {/* Left: Toolbar */}
        <div className="w-full lg:w-80 flex flex-col gap-6">
            <div className="flex p-1.5 bg-gray-900/60 backdrop-blur-xl border border-white/10 rounded-xl shadow-lg">
                <button 
                    onClick={() => setActiveTab('ai')}
                    className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all duration-300 ${activeTab === 'ai' ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-900/20' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                >
                    AI 工具箱
                </button>
                <button 
                    onClick={() => setActiveTab('adjust')}
                    className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all duration-300 ${activeTab === 'adjust' ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-900/20' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                >
                    手动调节
                </button>
            </div>

            <div className="flex-1 bg-gray-900/40 backdrop-blur-xl border border-white/10 rounded-2xl p-5 overflow-y-auto custom-scrollbar shadow-xl">
                {activeTab === 'ai' ? (
                    <div className="space-y-4">
                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">智能处理</div>
                        <button onClick={() => handleAIAction('remove-bg')} disabled={!selectedImage || isProcessing} className="w-full p-4 rounded-xl bg-gradient-to-br from-white/5 to-white/[0.02] hover:from-purple-600/20 hover:to-blue-600/20 border border-white/10 hover:border-purple-500/50 flex items-center gap-4 transition-all group text-left disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-purple-500/10 hover:-translate-y-0.5 duration-300">
                            <div className="p-3 rounded-lg bg-purple-500/20 text-purple-400 group-hover:bg-purple-500 group-hover:text-white transition-colors shadow-inner">
                                <Crop size={20} />
                            </div>
                            <div>
                                <div className="font-bold text-gray-200 group-hover:text-white transition-colors">智能抠图</div>
                                <div className="text-xs text-gray-500 group-hover:text-gray-400 transition-colors mt-0.5">一键移除复杂背景</div>
                            </div>
                        </button>
                        <button onClick={() => handleAIAction('enhance')} disabled={!selectedImage || isProcessing} className="w-full p-4 rounded-xl bg-gradient-to-br from-white/5 to-white/[0.02] hover:from-blue-600/20 hover:to-cyan-600/20 border border-white/10 hover:border-blue-500/50 flex items-center gap-4 transition-all group text-left disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-blue-500/10 hover:-translate-y-0.5 duration-300">
                            <div className="p-3 rounded-lg bg-blue-500/20 text-blue-400 group-hover:bg-blue-500 group-hover:text-white transition-colors shadow-inner">
                                <Zap size={20} />
                            </div>
                            <div>
                                <div className="font-bold text-gray-200 group-hover:text-white transition-colors">画质增强</div>
                                <div className="text-xs text-gray-500 group-hover:text-gray-400 transition-colors mt-0.5">提升清晰度与细节</div>
                            </div>
                        </button>
                        <button onClick={() => handleAIAction('style')} disabled={!selectedImage || isProcessing} className="w-full p-4 rounded-xl bg-gradient-to-br from-white/5 to-white/[0.02] hover:from-pink-600/20 hover:to-rose-600/20 border border-white/10 hover:border-pink-500/50 flex items-center gap-4 transition-all group text-left disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-pink-500/10 hover:-translate-y-0.5 duration-300">
                            <div className="p-3 rounded-lg bg-pink-500/20 text-pink-400 group-hover:bg-pink-500 group-hover:text-white transition-colors shadow-inner">
                                <Layers size={20} />
                            </div>
                            <div>
                                <div className="font-bold text-gray-200 group-hover:text-white transition-colors">风格迁移</div>
                                <div className="text-xs text-gray-500 group-hover:text-gray-400 transition-colors mt-0.5">转换为艺术风格</div>
                            </div>
                        </button>
                    </div>
                ) : (
                    <div className="space-y-8">
                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">基础调节</div>
                        
                        <div className="bg-white/5 rounded-xl p-4 mb-4">
                            <div className="text-xs font-medium text-gray-400 mb-3 flex items-center gap-2">
                                <Crop size={14} />
                                图片形状
                            </div>
                            <div className="flex bg-black/20 rounded-lg p-1 border border-white/5">
                                <button
                                    onClick={() => setIsRound(false)}
                                    className={`flex-1 py-2 rounded-md text-xs font-medium transition-all ${!isRound ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                                >
                                    方形
                                </button>
                                <button
                                    onClick={() => setIsRound(true)}
                                    className={`flex-1 py-2 rounded-md text-xs font-medium transition-all ${isRound ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                                >
                                    圆形
                                </button>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex justify-between text-xs font-medium text-gray-400">
                                <span className="flex items-center gap-2"><Sliders size={12} /> 亮度</span>
                                <span className="font-mono text-blue-400">{filters.brightness}%</span>
                            </div>
                            <input 
                                type="range" min="0" max="200" 
                                value={filters.brightness} 
                                onChange={(e) => setFilters(p => ({...p, brightness: Number(e.target.value)}))}
                                className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white/20 hover:[&::-webkit-slider-thumb]:scale-110 transition-all"
                            />
                        </div>
                        <div className="space-y-3">
                            <div className="flex justify-between text-xs font-medium text-gray-400">
                                <span className="flex items-center gap-2"><Sliders size={12} /> 对比度</span>
                                <span className="font-mono text-blue-400">{filters.contrast}%</span>
                            </div>
                            <input 
                                type="range" min="0" max="200" 
                                value={filters.contrast} 
                                onChange={(e) => setFilters(p => ({...p, contrast: Number(e.target.value)}))}
                                className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white/20 hover:[&::-webkit-slider-thumb]:scale-110 transition-all"
                            />
                        </div>
                        <div className="space-y-3">
                            <div className="flex justify-between text-xs font-medium text-gray-400">
                                <span className="flex items-center gap-2"><Sliders size={12} /> 饱和度</span>
                                <span className="font-mono text-blue-400">{filters.saturation}%</span>
                            </div>
                            <input 
                                type="range" min="0" max="200" 
                                value={filters.saturation} 
                                onChange={(e) => setFilters(p => ({...p, saturation: Number(e.target.value)}))}
                                className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white/20 hover:[&::-webkit-slider-thumb]:scale-110 transition-all"
                            />
                        </div>

                        <div className="pt-6 border-t border-white/10">
                            <button 
                                onClick={() => setFilters(DEFAULT_FILTERS)}
                                className="w-full py-3 text-xs font-bold text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition-all flex items-center justify-center gap-2"
                            >
                                <RefreshCw size={14} />
                                重置所有参数
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>

        {/* Right: Image Preview */}
        <div className="flex-1 bg-gray-900/40 backdrop-blur-xl rounded-3xl border border-white/10 relative overflow-hidden group flex items-center justify-center shadow-2xl min-h-[500px]">
            {!selectedImage ? (
            <div 
                className="absolute inset-4 rounded-2xl border-2 border-dashed border-white/10 flex flex-col items-center justify-center cursor-pointer hover:bg-white/[0.02] hover:border-purple-500/30 transition-all duration-300 group/upload"
                onClick={() => fileInputRef.current?.click()}
            >
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500/10 to-blue-500/10 flex items-center justify-center mb-6 group-hover/upload:scale-110 transition-transform duration-300 shadow-[0_0_30px_rgba(168,85,247,0.1)] border border-white/5">
                    <Upload className="text-purple-400 group-hover/upload:text-purple-300 transition-colors" size={40} />
                </div>
                <p className="text-white font-bold text-xl mb-2">点击或拖拽上传图片</p>
                <p className="text-gray-500 text-sm">支持 JPG, PNG, WEBP (最大 10MB)</p>
            </div>
            ) : (
            <div className="w-full h-full p-8 relative flex items-center justify-center">
                <div className={`relative max-w-full max-h-full shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden ring-1 ring-white/10 ${isRound ? 'rounded-full aspect-square' : 'rounded-lg'}`}>
                    <img 
                        ref={previewImageRef}
                        src={selectedImage} 
                        alt="Preview" 
                        className={`max-w-full max-h-[70vh] transition-all duration-300 ${isRound ? 'object-cover w-full h-full' : 'object-contain'}`}
                        style={{ filter: getFilterString() }}
                    />
                    
                    {isProcessing && (
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center z-10">
                            <div className="w-16 h-16 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mb-4" />
                            <span className="text-white font-bold text-lg tracking-wide animate-pulse">AI 正在处理...</span>
                        </div>
                    )}
                </div>

                {/* Floating Actions */}
                <div className="absolute top-6 right-6 flex gap-3">
                    <button 
                        onClick={() => setIsRound(!isRound)}
                        className="p-3 bg-black/40 hover:bg-blue-500/80 backdrop-blur-md border border-white/10 rounded-full text-white transition-all shadow-lg hover:scale-110 duration-300"
                        title={isRound ? "切换方图" : "切换圆图"}
                    >
                        {isRound ? <Square size={20} /> : <Circle size={20} />}
                    </button>
                    <button 
                        onClick={clearImage}
                        className="p-3 bg-black/40 hover:bg-red-500/80 backdrop-blur-md border border-white/10 rounded-full text-white transition-all shadow-lg hover:rotate-90 duration-300"
                        title="清除"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4">
                     <a
                        href={selectedImage}
                        download="edited-image.png"
                        className="px-8 py-3 rounded-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold flex items-center gap-2 shadow-lg shadow-purple-900/30 transition-all hover:-translate-y-1 hover:shadow-purple-600/40"
                    >
                        <Download size={20} />
                        保存图片
                    </a>
                </div>
            </div>
            )}
            <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="image/*"
            className="hidden"
            />
        </div>

      </div>
    </div>
  );
}
