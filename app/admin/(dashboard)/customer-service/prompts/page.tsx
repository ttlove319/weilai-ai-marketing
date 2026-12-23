'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Plus, Edit, Trash, Save, X, Loader2, Code, Terminal, ArrowLeft, Copy, Check, Sparkles } from 'lucide-react';

interface PromptTemplate {
  id: string;
  name: string;
  scene: string;
  content: string;
  variables: string; // JSON string
  description: string | null;
  isActive: boolean;
}

export default function PromptTemplatesPage() {
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [currentTemplate, setCurrentTemplate] = useState<Partial<PromptTemplate>>({});
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const res = await fetch('/api/admin/prompt-templates');
      const data = await res.json();
      if (Array.isArray(data)) {
        setTemplates(data);
      } else {
        console.error('Invalid response format:', data);
        setTemplates([]);
      }
    } catch (error) {
      console.error('Error loading templates:', error);
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (template: PromptTemplate) => {
    setCurrentTemplate(template);
    setIsEditing(true);
  };

  const handleCreate = () => {
    setCurrentTemplate({
      name: '',
      scene: '',
      content: '',
      variables: '[]',
      description: '',
      isActive: true,
    });
    setIsEditing(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;
    try {
      await fetch(`/api/admin/prompt-templates/${id}`, { method: 'DELETE' });
      fetchTemplates();
    } catch (error) {
      console.error('Error deleting template:', error);
    }
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const autoDetectVariables = () => {
    if (!currentTemplate.content) return;
    const matches = currentTemplate.content.match(/\{([a-zA-Z0-9_]+)\}/g);
    if (matches) {
      const vars = matches.map(m => m.slice(1, -1));
      const uniqueVars = Array.from(new Set(vars));
      setCurrentTemplate({
        ...currentTemplate,
        variables: JSON.stringify(uniqueVars)
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = currentTemplate.id 
        ? `/api/admin/prompt-templates/${currentTemplate.id}`
        : '/api/admin/prompt-templates';
      
      const method = currentTemplate.id ? 'PUT' : 'POST';
      
      // Parse variables to ensure valid JSON array
      let variables = [];
      try {
        variables = typeof currentTemplate.variables === 'string' 
          ? JSON.parse(currentTemplate.variables) 
          : currentTemplate.variables;
      } catch (e) {
        variables = []; // Default to empty array if parse fails
      }

      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...currentTemplate,
          variables
        }),
      });
      
      setIsEditing(false);
      fetchTemplates();
    } catch (error) {
      console.error('Error saving template:', error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 md:p-8">
      <div className="mb-5 md:mb-8">
        <Link 
          href="/admin/customer-service"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-4"
        >
          <ArrowLeft size={20} />
          <span>返回客服系统</span>
        </Link>
        
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="hidden text-4xl font-bold text-white pb-2 md:block">
              Prompt 模板管理
            </h1>
            <p className="text-gray-400 mt-1 text-sm md:text-lg">
              管理不同场景下的 AI 对话 Prompt 模板，定制化 AI 行为
            </p>
          </div>
          <button
            onClick={handleCreate}
            className="flex shrink-0 items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 md:px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-purple-900/20 hover:shadow-purple-900/40 hover:-translate-y-0.5"
          >
            <Plus size={20} />
            <span className="font-medium">新建模板</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-0 md:gap-6">
        {templates.map(template => (
          <div key={template.id} className="group bg-gray-900/90 backdrop-blur-sm border-x-0 border-t border-gray-800 rounded-none p-4 md:border md:rounded-2xl md:p-6 hover:border-purple-500/30 transition-all hover:shadow-xl hover:shadow-purple-900/10 flex flex-col h-full">
            <div className="flex justify-between items-start mb-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xl font-bold text-white tracking-tight">{template.name}</h3>
                  {template.isActive && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-green-500/10 text-green-400 border border-green-500/20">
                      Active
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2 py-1 rounded-md bg-gray-800/90 text-gray-400 border border-gray-700/50 font-mono">
                    {template.scene}
                  </span>
                </div>
              </div>
              <div className="admin-mobile-always-visible flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => handleEdit(template)}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                  title="编辑"
                >
                  <Edit size={16} />
                </button>
                <button
                  onClick={() => handleDelete(template.id)}
                  className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg transition-colors"
                  title="删除"
                >
                  <Trash size={16} />
                </button>
              </div>
            </div>
            
            <p className="text-gray-400 text-sm mb-4 line-clamp-2 min-h-[2.5em]">
              {template.description || "暂无描述"}
            </p>

            <div className="relative group/code flex-1">
              <div 
                className="admin-mobile-always-visible absolute right-2 top-2 z-10 opacity-100 md:opacity-0 md:group-hover/code:opacity-100 transition-opacity"
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopy(template.content, template.id);
                  }}
                  className="p-1.5 bg-gray-800/90 hover:bg-gray-700 text-gray-300 rounded-md backdrop-blur-sm border border-gray-700 shadow-sm"
                  title="复制内容"
                >
                  {copiedId === template.id ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                </button>
              </div>
              <div 
                className="h-40 bg-gray-950/90 rounded-xl p-4 font-mono text-xs text-gray-300 whitespace-pre-wrap border border-gray-800/50 cursor-pointer hover:border-purple-500/30 transition-colors overflow-y-auto custom-scrollbar"
                onClick={() => { if (window.matchMedia('(max-width: 767px)').matches) handleEdit(template); }}
                onDoubleClick={() => handleEdit(template)}
                title="双击编辑"
              >
                {template.content}
              </div>
            </div>
            
            <div className="mt-4 pt-4 border-t border-gray-800/50">
              <div className="flex items-center gap-2 mb-2">
                <Code size={12} className="text-gray-500" />
                <span className="text-xs text-gray-500 font-medium uppercase tracking-wider">Variables</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(() => {
                  try {
                    const vars = typeof template.variables === 'string' ? JSON.parse(template.variables) : template.variables;
                    return Array.isArray(vars) && vars.length > 0 ? vars.map((v: string) => (
                      <span key={v} className="px-2 py-1 rounded bg-blue-500/10 text-blue-400 text-[10px] font-mono border border-blue-500/20">
                        {v}
                      </span>
                    )) : <span className="text-gray-600 text-xs italic">No variables</span>;
                  } catch (e) {
                    return <span className="text-gray-600 text-xs italic">Error parsing variables</span>;
                  }
                })()}
              </div>
            </div>
          </div>
        ))}
        
        {templates.length === 0 && (
          <div className="text-center py-20 bg-gray-900/20 rounded-xl border border-dashed border-gray-800">
            <Terminal className="mx-auto text-gray-600 mb-4" size={48} />
            <p className="text-gray-500">暂无 Prompt 模板</p>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {isEditing && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[110] flex items-start justify-center p-0 md:items-center md:p-4">
          <div className="flex h-dvh w-full max-w-2xl flex-col overflow-hidden bg-gray-900 pt-[env(safe-area-inset-top)] shadow-2xl shadow-purple-900/20 md:h-auto md:max-h-[90vh] md:rounded-2xl md:border md:border-gray-800 md:pt-0">
            <div className="flex justify-between items-center p-4 md:p-6 border-b border-gray-800 bg-gray-900/90 backdrop-blur-xl shrink-0">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                {currentTemplate.id ? <Edit size={20} className="text-purple-400" /> : <Plus size={20} className="text-purple-400" />}
                {currentTemplate.id ? '编辑模板' : '新建模板'}
              </h2>
              <button 
                onClick={() => setIsEditing(false)}
                className="text-gray-400 hover:text-white transition-colors p-1 hover:bg-gray-800 rounded-lg"
              >
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">模板名称</label>
                  <input
                    type="text"
                    required
                    value={currentTemplate.name || ''}
                    onChange={e => setCurrentTemplate({...currentTemplate, name: e.target.value})}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all placeholder:text-gray-600"
                    placeholder="例如: 客服通用"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">场景标识 (Key)</label>
                  <input
                    type="text"
                    required
                    value={currentTemplate.scene || ''}
                    onChange={e => setCurrentTemplate({...currentTemplate, scene: e.target.value})}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all placeholder:text-gray-600 font-mono text-sm"
                    placeholder="例如: customer_service"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">描述</label>
                <input
                  type="text"
                  value={currentTemplate.description || ''}
                  onChange={e => setCurrentTemplate({...currentTemplate, description: e.target.value})}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all placeholder:text-gray-600"
                  placeholder="模板用途说明"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-sm font-medium text-gray-400">Prompt 内容</label>
                  <div className="text-xs text-gray-500 flex items-center gap-1">
                    <Terminal size={12} />
                    <span>支持 Markdown 格式</span>
                  </div>
                </div>
                <div className="relative group">
                  <textarea
                    required
                    value={currentTemplate.content || ''}
                    onChange={e => setCurrentTemplate({...currentTemplate, content: e.target.value})}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none h-64 font-mono text-sm leading-relaxed resize-y"
                    placeholder="输入 Prompt 内容，使用 {variable} 作为占位符..."
                  />
                  <div className="absolute bottom-3 right-3 text-xs text-gray-500 bg-gray-900/90 px-2 py-1 rounded backdrop-blur-sm border border-gray-800 pointer-events-none">
                    {currentTemplate.content?.length || 0} chars
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-sm font-medium text-gray-400">变量列表 (JSON 数组)</label>
                  <button
                    type="button"
                    onClick={autoDetectVariables}
                    className="text-xs flex items-center gap-1 text-purple-400 hover:text-purple-300 transition-colors bg-purple-500/10 px-2 py-1 rounded-lg border border-purple-500/20 hover:bg-purple-500/20"
                  >
                    <Sparkles size={12} />
                    自动识别变量
                  </button>
                </div>
                <input
                  type="text"
                  value={typeof currentTemplate.variables === 'string' ? currentTemplate.variables : JSON.stringify(currentTemplate.variables || [])}
                  onChange={e => setCurrentTemplate({...currentTemplate, variables: e.target.value})}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-gray-300 font-mono text-sm focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all placeholder:text-gray-600"
                  placeholder='["user_query", "context"]'
                />
                <p className="mt-1.5 text-xs text-gray-500">
                  点击"自动识别变量"可从 Prompt 内容中提取 <span className="font-mono text-gray-400">{`{variable}`}</span> 格式的占位符
                </p>
              </div>

              <div className="flex items-center gap-3 p-4 bg-gray-950/90 rounded-xl border border-gray-800/50">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={currentTemplate.isActive ?? true}
                  onChange={e => setCurrentTemplate({...currentTemplate, isActive: e.target.checked})}
                  className="w-5 h-5 rounded bg-gray-900 border-gray-700 text-purple-600 focus:ring-purple-500 focus:ring-offset-0 focus:ring-offset-transparent cursor-pointer"
                />
                <label htmlFor="isActive" className="text-sm font-medium text-gray-300 cursor-pointer select-none">
                  启用此模板
                </label>
              </div>

              <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-gray-800 bg-gray-900 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-5 py-2.5 text-gray-300 hover:text-white hover:bg-gray-800 rounded-xl transition-colors font-medium"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-6 py-2.5 rounded-xl font-medium transition-all shadow-lg shadow-purple-900/20 hover:shadow-purple-900/40 disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0"
                >
                  {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
