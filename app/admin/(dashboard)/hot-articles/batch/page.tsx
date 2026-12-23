"use client";

import { useEffect, useState, useRef } from 'react';
import { ArrowLeft, Play, Loader2, CheckCircle2, AlertCircle, RotateCcw, StopCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

type TaskStatus = 'pending' | 'processing' | 'completed' | 'failed';

type BatchTask = {
  id: string;
  input: string; // Title or URL
  status: TaskStatus;
  result?: string; // Success message or error
  title?: string;
};

export default function BatchCreatePage() {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [tasks, setTasks] = useState<BatchTask[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const stopRef = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.adminEditorActive = 'true';
    window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: true } }));
    return () => {
      delete document.documentElement.dataset.adminEditorActive;
      window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: false } }));
    };
  }, []);

  const handleImport = () => {
    const lines = input.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) {
        alert('请输入至少一行标题或链接');
        return;
    }
    
    const newTasks: BatchTask[] = lines.map(line => ({
        id: Math.random().toString(36).substring(7),
        input: line,
        status: 'pending'
    }));
    
    setTasks(newTasks);
    setProcessedCount(0);
    stopRef.current = false;
  };

  const processTask = async (task: BatchTask) => {
    try {
        // 1. Generate Content
        const rewriteRes = await fetch('/api/ai/rewrite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ input: task.input }) // No type means full generation
        });
        
        const rewriteData = await rewriteRes.json();
        if (!rewriteRes.ok) throw new Error(rewriteData.error || 'AI Generation Failed');

        // 2. Save Article
        const saveRes = await fetch('/api/hot-articles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: rewriteData.title || task.input,
                summary: rewriteData.summary,
                content: rewriteData.body,
                source: 'AI批量生成',
                sourceUrl: task.input.startsWith('http') ? task.input : undefined
            })
        });

        if (!saveRes.ok) throw new Error('Failed to save article');
        
        return { success: true, title: rewriteData.title };
    } catch (e: any) {
        return { success: false, error: e.message };
    }
  };

  const startProcessing = async () => {
    if (tasks.length === 0) return;
    setIsProcessing(true);
    stopRef.current = false;
    
    // Process sequentially to be safe with rate limits
    for (let i = 0; i < tasks.length; i++) {
        if (stopRef.current) break;
        
        const task = tasks[i];
        if (task.status === 'completed') continue; // Skip already done

        // Update status to processing
        setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: 'processing' } : t));

        // Execute
        const result = await processTask(task);

        // Update status to result
        setTasks(prev => prev.map(t => t.id === task.id ? { 
            ...t, 
            status: result.success ? 'completed' : 'failed',
            result: result.success ? 'Created' : result.error,
            title: result.title
        } : t));
        
        setProcessedCount(prev => prev + 1);

        // Small delay between tasks
        await new Promise(r => setTimeout(r, 1000));
    }
    
    setIsProcessing(false);
  };

  const handleStop = () => {
    stopRef.current = true;
    setIsProcessing(false);
  };

  const handleClear = () => {
    setTasks([]);
    setInput('');
    setProcessedCount(0);
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="relative z-30 flex items-center justify-between border-b border-gray-800 bg-gray-900/95 p-3 shadow-xl backdrop-blur-md md:sticky md:top-0 md:rounded-b-xl md:border-x md:p-4">
         <div className="flex items-center gap-4">
             <button onClick={() => router.back()} className="text-gray-400 hover:text-white flex items-center gap-1"><ArrowLeft size={18} /> 返回</button>
             <h1 className="text-xl font-bold text-white">批量生成文章</h1>
         </div>
      </div>

      <div className="p-3 md:p-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          {/* Input Area */}
          <div className="space-y-4">
              <div className="bg-gray-900/90 p-4 md:p-6 rounded-xl border border-gray-800">
                  <h3 className="text-lg font-bold text-white mb-2">1. 输入标题或链接</h3>
                  <p className="text-gray-400 text-sm mb-4">每行一个。如果是标题，AI将根据标题创作；如果是链接，AI将采集并改写。</p>
                  
                  <textarea 
                      value={input}
                      onChange={e => setInput(e.target.value)}
                      className="w-full h-56 md:h-96 bg-gray-950 border border-gray-800 rounded-xl p-4 text-white outline-none focus:border-purple-500 font-mono text-sm resize-none"
                      placeholder={`例如：\n2025年人工智能发展趋势\nhttps://example.com/article/123\n如何学习Next.js`}
                      disabled={isProcessing || tasks.length > 0}
                  />

                  <div className="flex justify-end mt-4 gap-3">
                      {tasks.length > 0 ? (
                          <button 
                             onClick={handleClear}
                             className="px-4 py-2 text-gray-400 hover:text-white"
                             disabled={isProcessing}
                          >
                             重置
                          </button>
                      ) : (
                          <button 
                              onClick={handleImport}
                              disabled={!input.trim()}
                              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                              确认导入 ({input.split('\n').filter(l=>l.trim()).length})
                          </button>
                      )}
                  </div>
              </div>
          </div>

          {/* Task List Area */}
          <div className="space-y-4">
              <div className="bg-gray-900/90 p-4 md:p-6 rounded-xl border border-gray-800 h-full flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                      <h3 className="text-lg font-bold text-white">2. 任务队列</h3>
                      <div className="flex items-center gap-2">
                          {isProcessing ? (
                              <button 
                                  onClick={handleStop}
                                  className="flex items-center gap-2 px-4 py-1.5 bg-red-500/10 text-red-400 border border-red-500/50 rounded-lg hover:bg-red-500/20"
                              >
                                  <StopCircle size={16} /> 停止
                              </button>
                          ) : (
                              tasks.some(t => t.status === 'pending') && (
                                  <button 
                                      onClick={startProcessing}
                                      className="flex items-center gap-2 px-4 py-1.5 bg-green-500/10 text-green-400 border border-green-500/50 rounded-lg hover:bg-green-500/20"
                                  >
                                      <Play size={16} /> 开始生成
                                  </button>
                              )
                          )}
                      </div>
                  </div>

                  <div className="flex-1 overflow-y-auto min-h-[260px] md:min-h-[400px] space-y-2 pr-2 custom-scrollbar">
                      {tasks.length === 0 && (
                          <div className="h-full flex flex-col items-center justify-center text-gray-500">
                              <Loader2 size={32} className="mb-2 opacity-20" />
                              <p>等待导入任务...</p>
                          </div>
                      )}
                      
                      {tasks.map((task, idx) => (
                          <div key={task.id} className="bg-gray-950/90 p-3 rounded-lg border border-gray-800 flex items-center gap-3">
                              <div className="w-6 flex justify-center text-gray-500 font-mono text-xs">{idx + 1}</div>
                              <div className="flex-1 min-w-0">
                                  <div className="text-white text-sm truncate font-medium">
                                      {task.title || task.input}
                                  </div>
                                  <div className="text-gray-500 text-xs truncate">
                                      {task.input}
                                  </div>
                              </div>
                              <div className="w-24 flex justify-end">
                                  {task.status === 'pending' && <span className="text-gray-500 text-xs px-2 py-1 bg-gray-800 rounded">等待中</span>}
                                  {task.status === 'processing' && (
                                      <span className="text-blue-400 text-xs px-2 py-1 bg-blue-500/10 rounded flex items-center gap-1">
                                          <Loader2 size={10} className="animate-spin" /> 生成中
                                      </span>
                                  )}
                                  {task.status === 'completed' && (
                                      <span className="text-green-400 text-xs px-2 py-1 bg-green-500/10 rounded flex items-center gap-1">
                                          <CheckCircle2 size={10} /> 完成
                                      </span>
                                  )}
                                  {task.status === 'failed' && (
                                      <span className="text-red-400 text-xs px-2 py-1 bg-red-500/10 rounded flex items-center gap-1" title={task.result}>
                                          <AlertCircle size={10} /> 失败
                                      </span>
                                  )}
                              </div>
                          </div>
                      ))}
                  </div>
                  
                  {tasks.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-800 flex justify-between text-sm text-gray-400">
                          <span>进度: {processedCount} / {tasks.length}</span>
                          <span>
                              成功: {tasks.filter(t => t.status === 'completed').length} 
                              {' · '}
                              失败: {tasks.filter(t => t.status === 'failed').length}
                          </span>
                      </div>
                  )}
              </div>
          </div>
      </div>
    </div>
  );
}
