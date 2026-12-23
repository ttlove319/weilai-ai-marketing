'use client';

import { useState, useEffect } from 'react';
import { Save, Upload, Play, Image as ImageIcon, Video, Loader2 } from 'lucide-react';

interface AvatarConfig {
  id: number;
  name: string;
  defaultStateType: 'image' | 'video';
  defaultStateUrl: string;
  listeningStateType: 'image' | 'video';
  listeningStateUrl: string;
  speakingStateType: 'image' | 'video';
  speakingStateUrl: string;
  thinkingStateType: 'image' | 'video';
  thinkingStateUrl: string;
}

type AvatarStateKey = 'defaultState' | 'listeningState' | 'speakingState' | 'thinkingState';

function StateCard({ title, stateKey, config, onUpload }: { title: string; stateKey: AvatarStateKey; config: AvatarConfig; onUpload: (event: React.ChangeEvent<HTMLInputElement>, stateKey: AvatarStateKey) => void }) {
  const url = config[`${stateKey}Url`];
  const type = config[`${stateKey}Type`];

  return (
    <div className="bg-gray-900/90 border border-gray-800 rounded-none md:rounded-xl p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-200">{title}</h3>
        <span className="px-2 py-1 text-xs bg-gray-800 rounded text-gray-400 uppercase">{type}</span>
      </div>
      <div className="aspect-square bg-black/90 rounded-lg border border-gray-800 flex items-center justify-center overflow-hidden relative group">
        {url ? (type === 'video' ? <video src={url} className="w-full h-full object-cover" loop muted autoPlay playsInline preload="none" /> : <img src={url} alt={title} className="w-full h-full object-cover" />) : <div className="text-gray-600 flex flex-col items-center"><ImageIcon size={32} /><span className="text-sm mt-2">暂无素材</span></div>}
        <div className="admin-mobile-always-visible absolute inset-x-0 bottom-0 bg-black/70 opacity-100 md:inset-0 md:bg-black/90 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex items-center justify-center py-3 md:py-0">
          <label className="cursor-pointer bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"><Upload size={16} /><span>更换素材</span><input type="file" className="hidden" accept="image/*,video/*" onChange={(event) => onUpload(event, stateKey)} /></label>
        </div>
      </div>
    </div>
  );
}

export default function AvatarConfigPage() {
  const [config, setConfig] = useState<AvatarConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/admin/ai-interaction/avatar');
      const data = await res.json();
      setConfig(data);
    } catch (error) {
      console.error('Failed to fetch config', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    try {
      await fetch('/api/admin/ai-interaction/avatar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      alert('保存成功');
    } catch (error) {
      console.error('Failed to save', error);
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, stateKey: AvatarStateKey) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      
      if (data.url) {
        setConfig(prev => prev ? ({
          ...prev,
          [`${stateKey}Url`]: data.url,
          [`${stateKey}Type`]: file.type.startsWith('video') ? 'video' : 'image'
        }) : null);
      }
    } catch (error) {
      console.error('Upload failed', error);
      alert('上传失败');
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500">加载中...</div>;
  if (!config) return <div className="p-8 text-center text-gray-500">配置加载失败</div>;

  return (
    <div className="px-4 py-4 md:p-8 space-y-5 md:space-y-8 max-w-6xl mx-auto pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-8">
      <div className="relative z-20 -mx-4 flex items-center justify-between gap-3 bg-gray-950/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:bg-transparent md:px-0 md:py-0">
        <div>
          <h1 className="hidden text-3xl font-bold text-white mb-2 md:block">动态头像配置</h1>
          <p className="text-gray-400">管理AI助手在不同状态下的视觉表现</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex shrink-0 items-center gap-2 px-4 md:px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
          <span>保存配置</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-0 md:gap-6 -mx-4 md:mx-0">
        <StateCard title="默认状态 (空闲)" stateKey="defaultState" config={config} onUpload={handleFileUpload} />
        <StateCard title="聆听状态 (用户说话)" stateKey="listeningState" config={config} onUpload={handleFileUpload} />
        <StateCard title="思考状态 (处理中)" stateKey="thinkingState" config={config} onUpload={handleFileUpload} />
        <StateCard title="表达状态 (AI回复)" stateKey="speakingState" config={config} onUpload={handleFileUpload} />
      </div>

      <div className="bg-gray-900/90 border border-gray-800 rounded-xl p-6">
        <h3 className="text-lg font-medium text-gray-200 mb-4">使用说明</h3>
        <ul className="list-disc list-inside text-gray-400 space-y-2">
          <li>支持上传 PNG/JPG 图片或 MP4/WebM 视频文件</li>
          <li>建议视频使用透明背景 (WebM) 或纯色背景以获得最佳效果</li>
          <li>素材比例建议为 1:1 或 3:4</li>
          <li>视频文件大小建议控制在 2MB 以内以优化加载速度</li>
        </ul>
      </div>
    </div>
  );
}
