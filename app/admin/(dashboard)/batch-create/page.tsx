"use client";

import { 
  Sparkles, Layers, ListOrdered, FileText, Play, RotateCw, 
  CheckCircle2, XCircle, Clock, ChevronRight, Save, Send, AlertCircle
} from 'lucide-react';
import RichEditor from '../../components/RichEditor';
import { useBatchCreate } from '../../context/BatchCreateContext';

export default function BatchCreatePage() {
  const {
    inputTitles, setInputTitles,
    topicInput, setTopicInput,
    titleCount, setTitleCount,
    isGeneratingTitles,
    mode, setMode,
    model, setModel,
    isGenerating,
    concurrency, setConcurrency,
    topicHistory,
    showHistory, setShowHistory,
    templates,
    selectedTemplate, setSelectedTemplate,
    tasks, 
    activeTaskId, setActiveTaskId,
    selectedTaskIds, setSelectedTaskIds,
    editorTitle, setEditorTitle,
    editorSummary, setEditorSummary,
    editorContent, setEditorContent,
    selectedType, setSelectedType,
    batchSelectedType, setBatchSelectedType,
    isPublishing,
    showPublished, setShowPublished,
    handleStartBatch,
    handleGenerateTitles,
    handleSelectTask,
    toggleSelectTask,
    toggleSelectAll,
    handleBatchPublish,
    handlePublish,
    clearPublishedTasks,
    clearFailedTasks
  } = useBatchCreate();

  const TARGET_TYPES = [
    { id: 'update', name: '动态 (Updates)' },
    { id: 'hot', name: '热点 (Hot Articles)' },
    { id: 'thought', name: '畅想 (Thoughts)' }
  ];

  const activeTask = tasks.find(t => t.id === activeTaskId);
  const visibleTasks = showPublished ? tasks : tasks.filter(t => !t.published);
  const hasPublished = tasks.some(t => t.published);
  const hasFailed = tasks.some(t => t.status === 'failed');
  const allVisibleSelected = visibleTasks.length > 0 && visibleTasks.every(t => selectedTaskIds.has(t.id));
  const handleToggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedTaskIds(new Set());
    } else {
      setSelectedTaskIds(new Set(visibleTasks.map(t => t.id)));
    }
  };

  return (
    <div className="flex h-[calc(100dvh_-_7.5rem_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom))] snap-x snap-mandatory overflow-x-auto overflow-y-hidden bg-black text-white md:h-screen md:snap-none md:overflow-hidden">
      
      {/* Column 1: Request Configuration (Left) */}
      <div className="w-full min-w-full snap-start border-r border-gray-800 flex flex-col bg-gray-950 md:w-[30%] md:min-w-[300px]">
        <div className="p-6 border-b border-gray-800">
          <h2 className="text-lg font-bold flex items-center gap-2 text-purple-400">
            <Sparkles size={20} />
            <span>需求配置</span><span className="ml-auto text-xs font-normal text-gray-500 md:hidden">1 / 3 · 左右滑动</span>
          </h2>
        </div>
        
        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          
          {/* Title Generator */}
          <div className="bg-gray-900 p-4 rounded-xl border border-gray-800 space-y-3">
            <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-purple-400 flex items-center gap-2">
                    <Sparkles size={16} /> 智能标题生成
                </label>
            </div>
            <div className="flex gap-3 relative">
                <div className="relative flex-1">
                    <input 
                        type="text" 
                        value={topicInput}
                        onChange={e => setTopicInput(e.target.value)}
                        onFocus={() => setShowHistory(true)}
                        onBlur={() => setTimeout(() => setShowHistory(false), 200)}
                        placeholder="输入核心主题，如：AI医疗"
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg px-4 py-2.5 text-sm text-white focus:border-purple-500 outline-none placeholder-gray-600 transition-colors hover:border-gray-700"
                    />
                    {showHistory && topicHistory.length > 0 && (
                        <div className="absolute top-full left-0 w-full bg-gray-900 border border-gray-800 rounded-lg mt-1 z-20 shadow-xl max-h-48 overflow-y-auto">
                            {topicHistory.map(h => (
                                <div 
                                    key={h}
                                    className="px-4 py-2 hover:bg-gray-800 cursor-pointer text-sm text-gray-300"
                                    onMouseDown={() => {
                                        setTopicInput(h);
                                        setShowHistory(false);
                                    }}
                                >
                                    {h}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <input 
                    type="number" 
                    value={titleCount}
                    onChange={e => setTitleCount(parseInt(e.target.value) || 5)}
                    className="w-20 bg-gray-950 border border-gray-800 rounded-lg px-2 py-2.5 text-sm text-center text-white focus:border-purple-500 outline-none hover:border-gray-700"
                    min="1" max="20"
                />
                <button 
                    onClick={handleGenerateTitles}
                    disabled={isGeneratingTitles || !topicInput.trim()}
                    className="px-4 py-2.5 bg-purple-600/20 text-purple-400 hover:bg-purple-600 hover:text-white rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-purple-500/20"
                >
                    {isGeneratingTitles ? <RotateCw size={16} className="animate-spin" /> : '生成'}
                </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              文章主题 / 关键词 (每行一个)
            </label>
            <textarea
              value={inputTitles}
              onChange={(e) => setInputTitles(e.target.value)}
              className="w-full h-48 bg-gray-900 border border-gray-800 rounded-xl p-4 text-white placeholder-gray-600 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none resize-none font-mono text-sm"
              placeholder="例如：&#10;2026全球AI技术趋势研究&#10;未来智慧城市架构解析&#10;智能医疗：远程诊断的突破"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">创作模式</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-purple-500 outline-none"
              >
                <option value="深度长文">深度长文</option>
                <option value="深度思考">深度思考</option>
                <option value="短文">短文</option>
                <option value="新闻快讯">新闻快讯</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Prompt 模板</label>
              <select
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-purple-500 outline-none"
              >
                <option value="">默认 Prompt</option>
                {templates.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
             <label className="block text-sm font-medium text-gray-400 mb-2">模型配置</label>
             <div className="grid grid-cols-2 gap-2 bg-gray-900 p-1 rounded-lg border border-gray-800">
                <button
                    onClick={() => setModel('deepseek-chat')}
                    className={`px-3 py-2 rounded-md text-sm transition-all ${model === 'deepseek-chat' ? 'bg-purple-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
                >
                    DeepSeek V3
                </button>
                <button
                    onClick={() => setModel('deepseek-reasoner')}
                    className={`px-3 py-2 rounded-md text-sm transition-all ${model === 'deepseek-reasoner' ? 'bg-purple-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
                >
                    DeepSeek R1
                </button>
             </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">多线程并发</label>
            <select
              value={concurrency}
              onChange={e => setConcurrency(parseInt(e.target.value) || 1)}
              className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-purple-500 outline-none"
            >
              {[1,2,3,4,5,6,7,8].map(n => (
                <option key={n} value={n}>{n} 线程</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleStartBatch}
            disabled={isGenerating || !inputTitles.trim()}
            className="w-full py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold rounded-xl shadow-lg hover:shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2"
          >
            {isGenerating ? <RotateCw className="animate-spin" size={20} /> : <Play size={20} fill="currentColor" />}
            {isGenerating ? '正在批量生成...' : `批量生成 (${inputTitles.split('\n').filter(t => t.trim()).length})`}
          </button>
        </div>
      </div>

      {/* Column 2: Generation Queue (Middle) */}
      <div className="w-full min-w-full snap-start border-r border-gray-800 flex flex-col bg-gray-950/50 md:w-[35%] md:min-w-[320px]">
        <div className="p-6 border-b border-gray-800 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold flex items-center gap-2 text-white">
                <ListOrdered size={20} className="text-blue-400" />
                当前生成队列 <span className="ml-auto text-xs font-normal text-gray-500 md:hidden">2 / 3</span>
            </h2>
            <span className="text-xs px-2 py-1 bg-gray-800 rounded-full text-gray-400 border border-gray-700">
                {tasks.filter(t => t.status === 'generating').length} 个任务正在进行
            </span>
          </div>
          
          {/* Bulk Actions */}
          {tasks.length > 0 && (
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-gray-400 bg-gray-900 p-2 rounded-lg border border-gray-800">
            <div className="flex flex-wrap items-center gap-3 md:gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={allVisibleSelected}
                    onChange={handleToggleSelectAllVisible}
                    className="rounded bg-gray-800 border-gray-700 text-purple-600 focus:ring-purple-500"
                  />
                  全选
              </label>
              <div className="flex items-center gap-2">
                  <span className="text-gray-500">发布至:</span>
                  <select
                    value={batchSelectedType}
                    onChange={(e) => setBatchSelectedType(e.target.value)}
                    className="bg-gray-950 border border-gray-700 text-gray-300 text-xs rounded px-2 py-1 focus:ring-purple-500 focus:border-purple-500 outline-none"
                  >
                      {TARGET_TYPES.map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                  </select>
              </div>
            </div>
              
              {selectedTaskIds.size > 0 && (
                  <div className="flex items-center gap-2">
                      <button 
                        onClick={handleBatchPublish}
                        disabled={isPublishing}
                        className="flex items-center gap-1 px-2 py-1 bg-green-500/10 text-green-400 rounded hover:bg-green-500/20 transition-colors"
                      >
                          <Send size={12} />
                          发布 ({selectedTaskIds.size})
                      </button>
                  </div>
              )}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!showPublished}
                    onChange={(e) => setShowPublished(!e.target.checked ? true : false)}
                    className="rounded bg-gray-800 border-gray-700 text-purple-600 focus:ring-purple-500"
                  />
                  隐藏已发布
                </label>
                <button
                  onClick={() => confirm('确定清理全部已发布任务吗？此操作不可撤销。') && clearPublishedTasks()}
                  disabled={!hasPublished}
                  className="px-2 py-1 rounded border border-gray-700 text-gray-300 hover:bg-gray-800 disabled:opacity-50"
                >
                  清理已发布
                </button>
                <button
                  onClick={() => {
                    if (confirm('确定清理失败任务？')) clearFailedTasks();
                  }}
                  disabled={!hasFailed}
                  className="px-2 py-1 rounded border border-gray-700 text-gray-300 hover:bg-gray-800 disabled:opacity-50"
                >
                  清理失败
                </button>
              </div>
          </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {visibleTasks.length === 0 ? (
            <div className="text-center py-20 text-gray-500">
                <Layers size={48} className="mx-auto mb-4 opacity-20" />
                <p>暂无任务</p>
                <p className="text-xs mt-2">请在左侧添加任务并开始生成</p>
            </div>
          ) : (
            visibleTasks.map(task => (
                <div
                    key={task.id}
                    onClick={() => handleSelectTask(task)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all group relative overflow-hidden ${
                        activeTaskId === task.id 
                        ? 'bg-gray-800 border-purple-500/50 shadow-lg shadow-purple-900/10' 
                        : 'bg-gray-900 border-gray-800 hover:border-gray-700 hover:bg-gray-800/50'
                    }`}
                >
                    {/* Checkbox for selection */}
                    <div className="absolute top-4 left-4 z-10" onClick={e => e.stopPropagation()}>
                        <input 
                            type="checkbox" 
                            checked={selectedTaskIds.has(task.id)}
                            onChange={() => toggleSelectTask(task.id)}
                            className="rounded bg-gray-800 border-gray-600 text-purple-600 focus:ring-purple-500"
                        />
                    </div>

                    {/* Progress Bar for generating items */}
                    {task.status === 'generating' && (
                        <div className="absolute bottom-0 left-0 h-1 bg-purple-500 animate-progress w-full opacity-50"></div>
                    )}
                    
                    <div className="flex justify-between items-start mb-2 pl-8">
                        <div className="font-medium text-gray-200 line-clamp-1 pr-4" title={task.result?.title || task.originalTitle}>
                            {task.result?.title || task.originalTitle}
                        </div>
                        <div className="shrink-0">
                            {task.status === 'pending' && <Clock size={16} className="text-gray-500" />}
                            {task.status === 'generating' && <RotateCw size={16} className="text-blue-400 animate-spin" />}
                            {task.status === 'completed' && (
                              <div className="flex items-center gap-2">
                                <CheckCircle2 size={16} className="text-green-400" />
                                {task.published && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/30">
                                    已发布{task.publishedType ? `·${({update:'动态',hot:'热点',thought:'畅想'} as any)[task.publishedType]}` : ''}
                                  </span>
                                )}
                              </div>
                            )}
                            {task.status === 'failed' && <XCircle size={16} className="text-red-400" />}
                        </div>
                    </div>
                    
                    <div className="flex justify-between items-center text-xs text-gray-500 font-mono pl-8">
                        <span>RID#{task.id}</span>
                        <span>
                          {task.status === 'completed' 
                            ? `生成完成${task.published ? ` · 已发布${task.publishedType ? `(${({update:'Updates',hot:'Hot',thought:'Thoughts'} as any)[task.publishedType]})` : ''}` : ''}`
                            : task.status === 'generating' 
                              ? '正在生成...' 
                              : task.status === 'failed' 
                                ? '失败' 
                                : '等待中'}
                        </span>
                    </div>

                    {task.status === 'failed' && (
                        <div className="mt-3 pt-3 border-t border-gray-800 pl-8">
                            <div
                                className="text-xs text-red-400/90 line-clamp-3"
                                title={task.error || '生成失败'}
                            >
                                {task.error || '生成失败'}
                            </div>
                        </div>
                    )}

                    {task.status === 'completed' && (
                        <div className="mt-3 pt-3 border-t border-gray-800 flex justify-end pl-8">
                            <span className="text-xs text-purple-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                查看详情 <ChevronRight size={12} />
                            </span>
                        </div>
                    )}
                </div>
            ))
          )}
        </div>
      </div>

      {/* Column 3: Smart Editor (Right) */}
      <div className="w-full min-w-full snap-start flex-shrink-0 flex-grow-0 flex flex-col bg-gray-950 md:w-auto md:min-w-0 md:basis-[35%]">
        <div className="p-4 border-b border-gray-800 flex justify-between items-center">
          <h2 className="text-lg font-bold flex items-center gap-2 text-white">
              <FileText size={20} className="text-green-400" />
              智能编辑器 <span className="ml-2 text-xs font-normal text-gray-500 md:hidden">3 / 3</span>
          </h2>
          <div className="flex items-center gap-3">
              <button 
                  onClick={() => {
                      // Reset editor
                      if(confirm('确定重写？这将清除当前编辑内容。')) {
                          const task = tasks.find(t => t.id === activeTaskId);
                          if(task) {
                              setEditorTitle(task.result?.title || task.originalTitle);
                              setEditorSummary(task.result?.summary || '');
                              setEditorContent(task.result?.content || '');
                          }
                      }
                  }}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                  title="重置内容"
                  disabled={!activeTaskId}
              >
                  <RotateCw size={18} />
              </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col p-4 md:p-6">
            {!activeTaskId ? (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-500 border-2 border-dashed border-gray-800 rounded-2xl bg-gray-900/30">
                    <Sparkles size={64} className="mb-6 opacity-20" />
                    <h3 className="text-xl font-medium text-gray-400 mb-2">准备就绪</h3>
                    <p>请从左侧队列中选择一个任务开始编辑和发布</p>
                </div>
            ) : (
                <div className="flex flex-col h-full gap-6 animate-fade-in">
                    {activeTask?.status === 'failed' && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                            {activeTask.error || '生成失败'}
                        </div>
                    )}
                    {/* Editor Form */}
                    <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                        <div>
                            <input
                                type="text"
                                value={editorTitle}
                                onChange={(e) => setEditorTitle(e.target.value)}
                                className="w-full bg-transparent text-3xl font-bold text-white border-b border-gray-800 py-2 focus:border-purple-500 outline-none placeholder-gray-700"
                                placeholder="输入文章标题..."
                            />
                        </div>

                        {/* Summary Box */}
                        <div className="bg-gray-900/50 p-4 rounded-xl border border-gray-800">
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">摘要 / 导语</label>
                            <textarea
                                value={editorSummary}
                                onChange={(e) => setEditorSummary(e.target.value)}
                                className="w-full bg-transparent text-gray-300 text-sm resize-none outline-none min-h-[60px]"
                                placeholder="文章摘要..."
                            />
                        </div>

                        {/* Rich Text Editor */}
                        <div className="flex-1 min-h-[400px]">
                            <RichEditor 
                                content={editorContent} 
                                onChange={setEditorContent}
                            />
                        </div>
                    </div>

                    {/* Action Bar */}
                    <div className="bg-gray-900 p-3 md:p-4 rounded-xl border border-gray-800 flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4 shrink-0 pb-[calc(.75rem+env(safe-area-inset-bottom))] md:pb-4">
                        <div className="flex items-center gap-2">
                             <AlertCircle size={16} className="text-yellow-500" />
                             <span className="text-xs text-yellow-500/80">建议发布前仔细校对内容准确性</span>
                        </div>
                        
                        <div className="flex w-full items-center gap-2 md:w-auto md:gap-4">
                            <select
                                value={selectedType}
                                onChange={(e) => setSelectedType(e.target.value)}
                                className="min-w-0 flex-1 md:flex-none bg-gray-950 border border-gray-700 text-gray-300 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                            >
                                {TARGET_TYPES.map(t => (
                                    <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                            </select>

                            <button
                                onClick={handlePublish}
                                disabled={isPublishing}
                                className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-medium rounded-lg hover:shadow-lg hover:shadow-purple-500/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
                            >
                                {isPublishing ? (
                                    <>
                                        <RotateCw className="animate-spin" size={18} />
                                        发布中...
                                    </>
                                ) : (
                                    <>
                                        <Send size={18} />
                                        确认发布
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>

      <style jsx global>{`
        @keyframes progress {
            0% { width: 0%; }
            50% { width: 70%; }
            100% { width: 90%; }
        }
        .animate-progress {
            animation: progress 15s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
