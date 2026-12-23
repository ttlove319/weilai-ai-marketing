"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// Types
type TaskStatus = 'pending' | 'generating' | 'completed' | 'failed';

export interface GenerationTask {
  id: string;
  originalTitle: string;
  status: TaskStatus;
  published?: boolean;
  publishedType?: 'update' | 'hot' | 'thought';
  publishedId?: number;
  result?: {
    title: string;
    summary: string;
    content: string;
  };
  error?: string;
  createdAt: number;
}

interface BatchCreateContextType {
  // State: Configuration
  inputTitles: string;
  setInputTitles: (val: string) => void;
  topicInput: string;
  setTopicInput: (val: string) => void;
  titleCount: number;
  setTitleCount: (val: number) => void;
  isGeneratingTitles: boolean;
  mode: string;
  setMode: (val: string) => void;
  model: string;
  setModel: (val: string) => void;
  isGenerating: boolean;
  concurrency: number;
  setConcurrency: (val: number) => void;
  topicHistory: string[];
  showHistory: boolean;
  setShowHistory: (val: boolean) => void;

  // State: Templates
  templates: {id: string, name: string}[];
  selectedTemplate: string;
  setSelectedTemplate: (val: string) => void;

  // State: Queue
  tasks: GenerationTask[];
  setTasks: React.Dispatch<React.SetStateAction<GenerationTask[]>>;
  activeTaskId: string | null;
  setActiveTaskId: (val: string | null) => void;
  selectedTaskIds: Set<string>;
  setSelectedTaskIds: (val: Set<string>) => void;

  // State: Editor
  editorTitle: string;
  setEditorTitle: (val: string) => void;
  editorSummary: string;
  setEditorSummary: (val: string) => void;
  editorContent: string;
  setEditorContent: (val: string) => void;
  selectedType: string;
  setSelectedType: (val: string) => void;
  batchSelectedType: string;
  setBatchSelectedType: (val: string) => void;
  isPublishing: boolean;
  showPublished: boolean;
  setShowPublished: (val: boolean) => void;

  // Actions
  handleStartBatch: () => Promise<void>;
  handleGenerateTitles: () => Promise<void>;
  handleSelectTask: (task: GenerationTask) => void;
  toggleSelectTask: (taskId: string) => void;
  toggleSelectAll: () => void;
  handleBatchPublish: () => Promise<void>;
  handlePublish: () => Promise<void>;
  clearPublishedTasks: () => void;
  clearFailedTasks: () => void;
}

const BatchCreateContext = createContext<BatchCreateContextType | undefined>(undefined);

export function BatchCreateProvider({ children }: { children: ReactNode }) {
  // --- State: Configuration ---
  const [inputTitles, setInputTitles] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [titleCount, setTitleCount] = useState(5);
  const [isGeneratingTitles, setIsGeneratingTitles] = useState(false);
  const [mode, setMode] = useState('深度思考');
  const [model, setModel] = useState('deepseek-chat');
  const [isGenerating, setIsGenerating] = useState(false);
  const [concurrency, setConcurrency] = useState(2);
  const [topicHistory, setTopicHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  
  // --- State: Templates ---
  const [templates, setTemplates] = useState<{id: string, name: string}[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');

  // --- State: Queue ---
  const [tasks, setTasks] = useState<GenerationTask[]>([]);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());

  // --- State: Editor ---
  const [editorTitle, setEditorTitle] = useState('');
  const [editorSummary, setEditorSummary] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [selectedType, setSelectedType] = useState('update');
  const [batchSelectedType, setBatchSelectedType] = useState('update');
  const [isPublishing, setIsPublishing] = useState(false);
  const [showPublished, setShowPublished] = useState(true);

  const TARGET_TYPES = [
    { id: 'update', name: '动态 (Updates)' },
    { id: 'hot', name: '热点 (Hot Articles)' },
    { id: 'thought', name: '畅想 (Thoughts)' }
  ];

  // Initialization Effect
  useEffect(() => {
    // Load topic history
    try {
        const history = localStorage.getItem('batch_topic_history');
        if (history) {
            setTopicHistory(JSON.parse(history));
        }
        
        // Load tasks
        const savedTasks = localStorage.getItem('batch_tasks');
        if (savedTasks) {
            setTasks(JSON.parse(savedTasks));
        }
    } catch (e) {
        console.error('Failed to load history or tasks', e);
    }

    // Fetch templates
    fetch('/api/admin/prompt-templates')
        .then(res => res.json())
        .then(data => {
            if (Array.isArray(data)) {
                const batchTemplates = data.filter((t: any) => 
                    t.scene?.startsWith('batch_') || 
                    t.category === 'batch_create' ||
                    t.PromptCategory?.code === 'batch_create'
                );
                
                const finalTemplates = batchTemplates.length > 0 ? batchTemplates : data;

                setTemplates(finalTemplates.map((t: any) => ({ id: t.id, name: t.name })));

                const defaultTemplate = finalTemplates.find((t: any) => t.scene === 'batch_general');
                if (defaultTemplate) {
                    setSelectedTemplate(defaultTemplate.id);
                }
            }
        })
        .catch(console.error);
  }, []);

  // Save tasks to localStorage whenever they change
  useEffect(() => {
      try {
          localStorage.setItem('batch_tasks', JSON.stringify(tasks));
      } catch (e) {
          console.error('Failed to save tasks', e);
      }
  }, [tasks]);

  // --- Actions ---

  const processQueue = async (queueTasks: GenerationTask[]) => {
    const queue = [...queueTasks];
    const worker = async () => {
      while (true) {
        const task = queue.shift();
        if (!task) break;

        setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: 'generating', error: undefined } : t));
        try {
          const res = await fetch('/api/ai/batch-generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: task.originalTitle,
              mode,
              model,
              templateId: selectedTemplate
            })
          });
          const raw = await res.text();
          let data: any = null;
          try {
            data = raw ? JSON.parse(raw) : null;
          } catch (_) {
            data = null;
          }
          if (res.ok && data && !data.error) {
            setTasks(prev => prev.map(t => t.id === task.id ? {
              ...t,
              status: 'completed',
              result: {
                title: data.title || task.originalTitle,
                summary: data.summary || '',
                content: data.content || ''
              }
            } : t));
          } else {
            const errMsg = data?.error || (raw ? raw.slice(0, 200) : '生成失败');
            throw new Error(errMsg);
          }
        } catch (error: any) {
          setTasks(prev => prev.map(t => t.id === task.id ? {
            ...t,
            status: 'failed',
            error: error.message
          } : t));
        }
      }
    };
    const size = Math.max(1, Math.min(10, concurrency));
    try {
      await Promise.all(Array.from({ length: size }, () => worker()));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStartBatch = async () => {
    const titles = inputTitles.split('\n').map(t => t.trim()).filter(t => t);
    if (titles.length === 0) {
      alert('请输入文章主题或关键词');
      return;
    }

    const newTasks: GenerationTask[] = titles.map(t => ({
      id: Math.random().toString(36).substr(2, 9),
      originalTitle: t,
      status: 'pending',
      createdAt: Date.now()
    }));

    setTasks(prev => [...newTasks, ...prev]);
    setInputTitles(''); 
    setIsGenerating(true);

    processQueue(newTasks);
  };

  const handleSelectTask = (task: GenerationTask) => {
    setActiveTaskId(task.id);
    if (task.status === 'completed' && task.result) {
      setEditorTitle(task.result.title);
      setEditorSummary(task.result.summary);
      setEditorContent(task.result.content);
    } else {
      setEditorTitle(task.result?.title || task.originalTitle);
      setEditorSummary(task.result?.summary || '');
      setEditorContent(task.result?.content || '');
    }
  };

  const toggleSelectTask = (taskId: string) => {
    const newSelected = new Set(selectedTaskIds);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTaskIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedTaskIds.size === tasks.length) {
      setSelectedTaskIds(new Set());
    } else {
      setSelectedTaskIds(new Set(tasks.map(t => t.id)));
    }
  };

  const handleBatchPublish = async () => {
    const selectedCompleted = tasks.filter(
      t => selectedTaskIds.has(t.id) && t.status === 'completed' && !!t.result
    );
    if (selectedCompleted.length === 0) {
      alert('请选择已生成完成的任务进行发布');
      return;
    }
    const totalSelected = selectedTaskIds.size;
    const msg =
      totalSelected === selectedCompleted.length
        ? `确定要批量发布 ${selectedCompleted.length} 篇文章吗？`
        : `已选择 ${totalSelected} 篇，其中可发布 ${selectedCompleted.length} 篇（仅发布“生成完成”的任务）。是否继续？`;
    if (!confirm(msg)) return;

    setIsPublishing(true);
    let successCount = 0;
    
    const idsToPublish = selectedCompleted.map(t => t.id);
    console.log(`Batch publishing ${idsToPublish.length} tasks to ${batchSelectedType}`);

    for (const taskId of idsToPublish) {
        const task = tasks.find(t => t.id === taskId);
        if (!task || task.status !== 'completed' || !task.result) continue;

        try {
            let url = '';
            let payload = {};
            
            switch (batchSelectedType) {
                case 'update':
                    url = '/api/admin/updates';
                    payload = {
                        title: task.result.title,
                        content: task.result.summary || task.result.content.substring(0, 100),
                        body: task.result.content,
                        date: new Date().toISOString().split('T')[0],
                        type: 'purple',
                        isSticky: false,
                        tags: ''
                    };
                    break;
                case 'hot':
                    url = '/api/hot-articles';
                    payload = {
                        title: task.result.title,
                        summary: task.result.summary,
                        content: task.result.content,
                        source: '批量创作',
                        status: 'published'
                    };
                    break;
                case 'thought':
                    url = '/api/thoughts';
                    payload = {
                        title: task.result.title,
                        slug: `thought-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                        summary: task.result.summary,
                        content: task.result.content,
                        date: new Date().toISOString().split('T')[0],
                        tags: ''
                    };
                    break;
            }

            if (!url) continue;

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                successCount++;
                let publishedId: number | undefined;
                try {
                  const data = await res.json();
                  if (data && typeof data.id === 'number') {
                    publishedId = data.id;
                  }
                } catch {}
                setTasks(prev => prev.map(t => t.id === taskId ? { 
                  ...t, 
                  published: true, 
                  publishedType: batchSelectedType as any,
                  publishedId: publishedId 
                } : t));
                setSelectedTaskIds(prev => {
                  const next = new Set(prev);
                  next.delete(taskId);
                  return next;
                });
            } else {
                const errText = await res.text();
                console.error(`Failed to publish task ${taskId}:`, errText);
                alert(`发布任务 ${taskId} 失败: ${errText}`);
            }
        } catch (e: any) {
            console.error('Batch publish error for task ' + taskId, e);
            alert(`发布任务 ${taskId} 出错: ${e.message}`);
        }
    }

    setIsPublishing(false);
    
    if (successCount > 0) {
        const typeName = TARGET_TYPES.find(t => t.id === batchSelectedType)?.name;
        alert(`批量发布完成，成功发布 ${successCount} 篇到 [${typeName}]。已在队列中标记为“已发布”。`);
    }
    
    if (activeTaskId && selectedTaskIds.has(activeTaskId)) {
        setActiveTaskId(null);
    }
  };

  const handlePublish = async () => {
    if (!activeTaskId) return;
    if (!editorTitle || !editorContent) {
      alert('标题和内容不能为空');
      return;
    }

    setIsPublishing(true);
    try {
      let url = '';
      let payload = {};

      switch (selectedType) {
        case 'update':
            url = '/api/admin/updates';
            payload = {
                title: editorTitle,
                content: editorSummary || editorContent.substring(0, 100),
                body: editorContent,
                date: new Date().toISOString().split('T')[0],
                type: 'purple',
                isSticky: false,
                tags: ''
            };
            break;
        case 'hot':
            url = '/api/hot-articles';
            payload = {
                title: editorTitle,
                summary: editorSummary,
                content: editorContent,
                source: '批量创作',
                status: 'published'
            };
            break;
        case 'thought':
            url = '/api/thoughts';
            payload = {
                title: editorTitle,
                slug: `thought-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                summary: editorSummary,
                content: editorContent,
                date: new Date().toISOString().split('T')[0],
                tags: ''
            };
            break;
        default:
             alert('未知的发布类型');
             setIsPublishing(false);
             return;
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        let publishedId: number | undefined;
        try {
          const data = await res.json();
          if (data && typeof data.id === 'number') {
            publishedId = data.id;
          }
        } catch {}
        alert('发布成功！已在队列中标记为“已发布”。');
        setTasks(prev => prev.map(t => t.id === activeTaskId ? {
          ...t,
          published: true,
          publishedType: selectedType as any,
          publishedId
        } : t));
        setActiveTaskId(null);
        setEditorTitle('');
        setEditorSummary('');
        setEditorContent('');
      } else {
        const data = await res.json();
        alert('发布失败: ' + (data.error || '未知错误'));
      }
    } catch (error) {
      console.error(error);
      alert('发布出错');
    } finally {
      setIsPublishing(false);
    }
  };

  const clearPublishedTasks = () => {
    setTasks(prev => prev.filter(t => !t.published));
  };

  const clearFailedTasks = () => {
    setTasks(prev => {
      const failedIds = new Set(prev.filter(t => t.status === 'failed').map(t => t.id));
      if (failedIds.size === 0) return prev;

      setSelectedTaskIds(sel => new Set(Array.from(sel).filter(id => !failedIds.has(id))));

      if (activeTaskId && failedIds.has(activeTaskId)) {
        setActiveTaskId(null);
        setEditorTitle('');
        setEditorSummary('');
        setEditorContent('');
      }

      return prev.filter(t => !failedIds.has(t.id));
    });
  };

  const handleGenerateTitles = async () => {
    if (!topicInput.trim()) {
      alert('请输入核心主题');
      return;
    }
    
    setIsGeneratingTitles(true);
    try {
      const res = await fetch('/api/ai/generate-titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicInput,
          count: titleCount,
          model
        })
      });
      
      const data = await res.json();
      if (res.ok && data.titles) {
        const newTitles = data.titles.join('\n');
        setInputTitles(prev => prev ? `${prev}\n${newTitles}` : newTitles);
        
        const newHistory = [topicInput, ...topicHistory.filter(h => h !== topicInput)].slice(0, 10);
        setTopicHistory(newHistory);
        localStorage.setItem('batch_topic_history', JSON.stringify(newHistory));
      } else {
        alert(data.error || '生成标题失败');
      }
    } catch (e) {
      console.error(e);
      alert('生成出错');
    } finally {
      setIsGeneratingTitles(false);
    }
  };

  return (
    <BatchCreateContext.Provider value={{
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
      tasks, setTasks,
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
    }}>
      {children}
    </BatchCreateContext.Provider>
  );
}

export function useBatchCreate() {
  const context = useContext(BatchCreateContext);
  if (context === undefined) {
    throw new Error('useBatchCreate must be used within a BatchCreateProvider');
  }
  return context;
}
