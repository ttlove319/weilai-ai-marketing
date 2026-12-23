'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SettingsData, BackgroundConfig, BackgroundItem } from '@/app/types';
import { Save, Loader2, Globe, Search, Image as ImageIcon, Video, Code, Plus, Trash2, Upload, XCircle, Hand, Shield } from 'lucide-react';
import RichEditor from '@/app/admin/components/RichEditor';

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [activeTab, setActiveTab] = useState('basic');
  
  // SEO Manual Submit State
  const [submitUrls, setSubmitUrls] = useState('');
  const [submitEngine, setSubmitEngine] = useState('baidu');
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<any>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const searchParams = useSearchParams();
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) setActiveTab(tab);
  }, [searchParams]);
  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      setSettings(data);
    } catch (error) {
      console.error('Failed to fetch settings:', error);
      setMessage({ type: 'error', text: '获取设置失败' });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;

    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      if (!res.ok) throw new Error('Failed to update settings');

      setMessage({ type: 'success', text: '设置已保存' });
      
      // Auto dismiss success message
      setTimeout(() => setMessage(null), 3000);
      
    } catch (error) {
      console.error('Failed to update settings:', error);
      setMessage({ type: 'error', text: '保存设置失败' });
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.url) {
        return data.url;
      }
      throw new Error(data.error || 'Upload failed');
    } catch (error) {
      console.error('Upload error:', error);
      setMessage({ type: 'error', text: '上传失败' });
      return null;
    }
  };

  const addBackgroundItem = () => {
    if (!settings) return;
    const currentConfig = settings.backgroundConfig || { type: 'image', items: [] };
    const newItem: BackgroundItem = {
      id: Date.now().toString(),
      url: '',
      type: currentConfig.type === 'video' ? 'video' : 'image',
      duration: 5000
    };
    
    setSettings({
      ...settings,
      backgroundConfig: {
        ...currentConfig,
        items: [...(currentConfig.items || []), newItem]
      }
    });
  };

  const updateBackgroundItem = (id: string, updates: Partial<BackgroundItem>) => {
    if (!settings?.backgroundConfig) return;
    
    setSettings({
      ...settings,
      backgroundConfig: {
        ...settings.backgroundConfig,
        items: settings.backgroundConfig.items.map(item => 
          item.id === id ? { ...item, ...updates } : item
        )
      }
    });
  };

  const removeBackgroundItem = (id: string) => {
    if (!settings?.backgroundConfig) return;
    
    setSettings({
      ...settings,
      backgroundConfig: {
        ...settings.backgroundConfig,
        items: settings.backgroundConfig.items.filter(item => item.id !== id)
      }
    });
  };

  const handleSeoSubmit = async (urlsToSubmit?: string[]) => {
    const urls = urlsToSubmit || submitUrls.split('\n').map(u => u.trim()).filter(u => u);
    
    if (urls.length === 0) {
        setMessage({ type: 'error', text: '请输入至少一个 URL' });
        return;
    }

    setSubmitting(true);
    setSubmitResult(null);
    setMessage(null);

    try {
        const res = await fetch('/api/admin/seo/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ urls, engine: submitEngine }),
        });

        const data = await res.json();
        
        if (!res.ok) {
            throw new Error(data.error || '提交失败');
        }

        setSubmitResult(data.data);
        setMessage({ type: 'success', text: `成功提交 ${urls.length} 个 URL` });
    } catch (error: any) {
        console.error('SEO Submit Error:', error);
        setMessage({ type: 'error', text: error.message || '提交失败' });
    } finally {
        setSubmitting(false);
    }
  };

  const handleSubmitLatest = async () => {
     try {
         setSubmitting(true);
         // Fetch latest 10 articles
         const res = await fetch('/api/hot-articles?limit=10', { cache: 'no-store' });
         const data = await res.json();
         
         let articles = [];
         if (Array.isArray(data)) {
             articles = data;
         } else if (data.items && Array.isArray(data.items)) {
             articles = data.items;
         } else if (data.articles && Array.isArray(data.articles)) {
             articles = data.articles;
         }

         if (articles.length > 0) {
             const siteUrl = settings?.siteUrl || 'https://www.weilai.wang';
             const urls = articles.map((a: any) => `${siteUrl}/hot/${a.id}`);
             // Also add homepage
             urls.unshift(siteUrl);
             
             setSubmitUrls(urls.join('\n'));
             await handleSeoSubmit(urls);
         } else {
             setMessage({ type: 'error', text: '未找到最新文章' });
             setSubmitting(false);
         }
     } catch (e) {
         console.error(e);
         setMessage({ type: 'error', text: '获取最新文章失败' });
         setSubmitting(false);
     }
  };
  
  const handleSubmitSitemap = async () => {
      const siteUrl = settings?.siteUrl || 'https://www.weilai.wang';
      const sitemapUrl = `${siteUrl}/sitemap.xml`;
      setSubmitUrls(sitemapUrl);
      await handleSeoSubmit([sitemapUrl]);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
      </div>
    );
  }

  if (!settings) return null;

  const tabs = [
    { id: 'basic', label: '基础设置', icon: Globe },
    { id: 'seo', label: 'SEO 设置', icon: Search },
    { id: 'background', label: '背景设置', icon: ImageIcon },
    { id: 'interaction', label: '交互设置', icon: Hand },
    { id: 'privacy', label: '隐私政策', icon: Shield },
  ];

  return (
    <div className="w-full flex flex-col space-y-4 md:h-full md:space-y-6">
      {/* Header with Tabs and Save */}
      <div className="relative z-30 flex flex-col justify-between gap-3 border-x-0 border-gray-800 bg-gray-900/95 p-3 shadow-xl backdrop-blur-md md:sticky md:top-0 md:flex-row md:items-center md:rounded-xl md:border md:p-4">
        <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0">
            {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex shrink-0 items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                            activeTab === tab.id
                                ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/20'
                                : 'text-gray-400 hover:text-white hover:bg-gray-800'
                        }`}
                    >
                        <Icon size={16} />
                        {tab.label}
                    </button>
                );
            })}
        </div>

        <button
          onClick={handleSubmit}
          disabled={saving}
          className="flex w-full md:w-auto items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 disabled:opacity-50 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          保存更改
        </button>
      </div>

      {message && (
        <div className={`p-4 rounded-xl border ${
          message.type === 'success' 
            ? 'bg-green-500/10 border-green-500/20 text-green-400' 
            : 'bg-red-500/10 border-red-500/20 text-red-400'
        } animate-fade-in`}>
          {message.text}
        </div>
      )}

      <div className="min-h-0 flex-1 border-x-0 border-gray-800 bg-gray-900/90 p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] shadow-sm backdrop-blur-sm md:overflow-y-auto md:rounded-xl md:border md:p-8 md:pb-8">
        
        {/* Basic Settings */}
        {activeTab === 'basic' && (
          <div className="space-y-4 animate-fade-in md:space-y-8">
            <h2 className="hidden text-2xl font-bold text-white border-b border-gray-800 pb-4 md:block">基础设置</h2>
            <div className="grid grid-cols-1 gap-8">
                <div className="grid grid-cols-1 gap-8">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      网站名称
                    </label>
                    <input
                      type="text"
                      value={settings.siteName}
                      onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                      className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      网站 Logo
                    </label>
                    <div className="flex items-center gap-4">
                        {settings.logo && (
                            <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-gray-900 border border-gray-800 group">
                                <img src={settings.logo} alt="Site Logo" className="w-full h-full object-cover" />
                                <button
                                    onClick={() => setSettings({ ...settings, logo: '' })}
                                    className="admin-mobile-always-visible absolute top-0 right-0 p-2 bg-black/90 text-white hover:bg-red-500 transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                >
                                    <XCircle size={14} />
                                </button>
                            </div>
                        )}
                        <label className="flex items-center gap-2 px-4 py-2 bg-gray-950/90 border border-gray-800 rounded-xl cursor-pointer hover:border-purple-500 hover:text-purple-500 transition-all group">
                            <Upload size={16} className="text-gray-400 group-hover:text-purple-500 transition-colors" />
                            <span className="text-sm text-gray-400 group-hover:text-purple-500 transition-colors">上传 Logo</span>
                            <input
                                type="file"
                                className="hidden"
                                accept="image/*"
                                onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        const url = await handleFileUpload(file);
                                        if (url) setSettings({ ...settings, logo: url });
                                    }
                                }}
                            />
                        </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      网站地址 (URL)
                    </label>
                    <input
                      type="text"
                      value={settings.siteUrl || ''}
                      onChange={(e) => setSettings({ ...settings, siteUrl: e.target.value })}
                      className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                      placeholder="https://example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      网站域名 (Domain)
                    </label>
                    <input
                      type="text"
                      value={settings.siteDomain || ''}
                      onChange={(e) => setSettings({ ...settings, siteDomain: e.target.value })}
                      className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                      placeholder="weilai.wang"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                        显示在导航栏 Logo 下方，带有动态渐变效果。
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-8">
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-2">
                        作者
                      </label>
                      <input
                        type="text"
                        value={settings.author}
                        onChange={(e) => setSettings({ ...settings, author: e.target.value })}
                        className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-2">
                        ICP 备案号
                      </label>
                      <input
                        type="text"
                        value={settings.icp || ''}
                        onChange={(e) => setSettings({ ...settings, icp: e.target.value })}
                        className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                      />
                    </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    底部版权文字
                  </label>
                  <input
                    type="text"
                    value={settings.footerText || ''}
                    onChange={(e) => setSettings({ ...settings, footerText: e.target.value })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                  />
                </div>
            </div>
          </div>
        )}

        {/* SEO Settings */}
        {activeTab === 'seo' && (
          <div className="space-y-4 animate-fade-in md:space-y-6">
             <h2 className="hidden text-xl font-bold text-white border-b border-gray-800 pb-4 md:block">SEO 设置</h2>
             <div className="grid gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    网站描述 (Description)
                  </label>
                  <textarea
                    value={settings.siteDescription}
                    onChange={(e) => setSettings({ ...settings, siteDescription: e.target.value })}
                    rows={4}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-4 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all resize-none"
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    推荐长度：150-160 字符。出现在搜索结果的标题下方。
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    关键词 (Keywords)
                  </label>
                  <input
                    type="text"
                    value={settings.siteKeywords}
                    onChange={(e) => setSettings({ ...settings, siteKeywords: e.target.value })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                    placeholder="例如: AI, Portfolio, Next.js (用逗号分隔)"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    OG 图片路径 (Open Graph Image)
                  </label>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={settings.ogImage || ''}
                      onChange={(e) => setSettings({ ...settings, ogImage: e.target.value })}
                      className="flex-1 bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                      placeholder="/og-image.jpg"
                    />
                    <label className="flex items-center justify-center px-4 bg-gray-900 border border-gray-800 rounded-xl cursor-pointer hover:bg-gray-800 transition-colors">
                      <Upload size={20} className="text-gray-400" />
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const url = await handleFileUpload(file);
                            if (url) {
                              setSettings({ ...settings, ogImage: url });
                            }
                          }
                        }}
                      />
                    </label>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    社交媒体分享时显示的图片。建议尺寸 1200x630。
                  </p>
                </div>

                <div className="border-t border-gray-800 pt-6 mt-6">
                    <h3 className="text-lg font-bold text-white mb-4">搜索引擎推送配置</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">
                                百度推送 Token
                            </label>
                            <input
                                type="password"
                                value={settings.seo?.baiduToken || ''}
                                onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, baiduToken: e.target.value } })}
                                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none"
                                placeholder="百度站长平台获取"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">
                                Bing 推送 Token (IndexNow)
                            </label>
                            <input
                                type="password"
                                value={settings.seo?.bingToken || ''}
                                onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, bingToken: e.target.value } })}
                                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none"
                                placeholder="Bing Webmaster Tools 获取"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">
                                Google 推送 Token
                            </label>
                            <input
                                type="password"
                                value={settings.seo?.googleToken || ''}
                                onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, googleToken: e.target.value } })}
                                className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none"
                                placeholder="Google Search Console API Key"
                            />
                        </div>
                    </div>
                </div>

                <div className="border-t border-gray-800 pt-6 mt-6">
                    <h3 className="text-lg font-bold text-white mb-4">手动提交 URL</h3>
                    
                    <div className="flex gap-4 mb-4">
                        <button
                            onClick={handleSubmitLatest}
                            disabled={submitting}
                            className="px-4 py-2 bg-gray-800 text-white rounded-xl hover:bg-gray-700 disabled:opacity-50 transition-colors text-sm flex items-center gap-2"
                        >
                            🚀 一键提交最新 10 篇文章
                        </button>
                        <button
                            onClick={handleSubmitSitemap}
                            disabled={submitting}
                            className="px-4 py-2 bg-gray-800 text-white rounded-xl hover:bg-gray-700 disabled:opacity-50 transition-colors text-sm flex items-center gap-2"
                        >
                            🗺️ 提交 Sitemap 地址
                        </button>
                    </div>

                    <div className="space-y-4">
                        <div className="flex gap-4">
                             <select
                                value={submitEngine}
                                onChange={(e) => setSubmitEngine(e.target.value)}
                                className="bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none w-48"
                             >
                                <option value="baidu">百度 (Baidu)</option>
                                <option value="toutiao">头条 (Toutiao)</option>
                                <option value="bing">必应 (Bing)</option>
                                <option value="google">谷歌 (Google)</option>
                             </select>
                             <button
                                onClick={() => handleSeoSubmit()}
                                disabled={submitting}
                                className="px-6 py-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                             >
                                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                                提交推送
                             </button>
                        </div>
                        
                        <textarea
                            value={submitUrls}
                            onChange={(e) => setSubmitUrls(e.target.value)}
                            rows={5}
                            className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-4 text-white font-mono text-sm focus:border-purple-500 outline-none"
                            placeholder={`https://www.weilai.wang/article/1\nhttps://www.weilai.wang/article/2\n(每行一个 URL)`}
                        />

                        {submitResult && (
                            <div className="p-4 bg-gray-900 border border-gray-800 rounded-xl text-sm font-mono text-gray-300 overflow-x-auto">
                                <pre>{JSON.stringify(submitResult, null, 2)}</pre>
                            </div>
                        )}
                    </div>
                </div>
             </div>
          </div>
        )}

        {/* Background Settings */}
        {activeTab === 'background' && (
          <div className="space-y-4 animate-fade-in md:space-y-6">
            <h2 className="hidden text-xl font-bold text-white border-b border-gray-800 pb-4 md:block">背景设置</h2>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  背景类型
                </label>
                <div className="flex gap-4">
                  {[
                    { value: 'image', label: '图片', icon: ImageIcon },
                    { value: 'video', label: '视频', icon: Video },
                    { value: 'html', label: 'HTML 代码', icon: Code },
                  ].map((type) => {
                    const Icon = type.icon;
                    const isActive = (settings.backgroundConfig?.type || 'image') === type.value;
                    return (
                      <button
                        key={type.value}
                        onClick={() => setSettings({
                          ...settings,
                          backgroundConfig: {
                            ...(settings.backgroundConfig || { items: [] }),
                            type: type.value as any
                          }
                        })}
                        className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all ${
                          isActive
                            ? 'bg-purple-600 border-purple-500 text-white'
                            : 'bg-gray-950/90 border-gray-800 text-gray-400 hover:border-gray-700'
                        }`}
                      >
                        <Icon size={18} />
                        {type.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* HTML Content */}
              {settings.backgroundConfig?.type === 'html' && (
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    HTML 代码
                  </label>
                  <textarea
                    value={settings.backgroundConfig?.htmlContent || ''}
                    onChange={(e) => setSettings({
                      ...settings,
                      backgroundConfig: {
                        ...settings.backgroundConfig!,
                        htmlContent: e.target.value
                      }
                    })}
                    rows={8}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-4 text-white font-mono text-sm focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                    placeholder="<div class='custom-bg'>...</div>"
                  />
                </div>
              )}

              {/* Image/Video Items */}
              {['image', 'video'].includes(settings.backgroundConfig?.type || 'image') && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-gray-400">
                      资源列表
                    </label>
                    <button
                      onClick={addBackgroundItem}
                      className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
                    >
                      <Plus size={14} />
                      添加
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(settings.backgroundConfig?.items || []).map((item, index) => (
                      <div key={item.id} className="flex gap-4 p-4 bg-gray-950/90 border border-gray-800 rounded-xl group">
                        <div className="flex-1 space-y-3">
                          <div className="flex gap-3">
                             <input
                                type="text"
                                value={item.url}
                                onChange={(e) => updateBackgroundItem(item.id, { url: e.target.value })}
                                className="flex-1 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-white focus:border-purple-500 outline-none"
                                placeholder={settings.backgroundConfig?.type === 'video' ? "视频 URL" : "图片 URL"}
                             />
                             <label className="flex items-center justify-center px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg cursor-pointer hover:bg-gray-700 transition-colors">
                                <Upload size={16} className="text-gray-400" />
                                <input 
                                    type="file" 
                                    className="hidden" 
                                    accept={settings.backgroundConfig?.type === 'video' ? "video/*" : "image/*"}
                                    onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                            const url = await handleFileUpload(file);
                                            if (url) {
                                                const type = file.type.startsWith('video/') ? 'video' : 'image';
                                                updateBackgroundItem(item.id, { url, type });
                                            }
                                        }
                                    }}
                                />
                             </label>
                          </div>
                          
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-gray-500">显示时长(ms)</span>
                                <input
                                    type="number"
                                    value={item.duration || 5000}
                                    onChange={(e) => updateBackgroundItem(item.id, { duration: parseInt(e.target.value) })}
                                    className="w-24 bg-gray-900 border border-gray-800 rounded-lg px-2 py-1 text-sm text-white focus:border-purple-500 outline-none"
                                />
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => removeBackgroundItem(item.id)}
                          className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors self-start"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}

                    {(settings.backgroundConfig?.items || []).length === 0 && (
                        <div className="text-center py-8 text-gray-500 border border-dashed border-gray-800 rounded-xl">
                            暂无背景资源，请点击上方添加按钮
                        </div>
                    )}
                  </div>
                  
                  <div className="pt-4 border-t border-gray-800">
                     <label className="block text-sm font-medium text-gray-400 mb-2">
                        切换效果
                     </label>
                     <select
                        value={settings.backgroundConfig?.effect || 'fade'}
                        onChange={(e) => setSettings({
                            ...settings,
                            backgroundConfig: {
                                ...settings.backgroundConfig!,
                                effect: e.target.value as any
                            }
                        })}
                        className="bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none w-full md:w-1/3"
                     >
                        <option value="fade">淡入淡出 (Fade)</option>
                        <option value="slide">滑动 (Slide)</option>
                     </select>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-gray-800">
              <div className="flex items-center justify-between mb-4">
                 <h3 className="text-lg font-bold text-white">首页专属背景</h3>
                 <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-400">启用</span>
                    <button
                        onClick={() => setSettings({
                            ...settings,
                            backgroundConfig: {
                                ...settings.backgroundConfig!,
                                homePage: {
                                    ...(settings.backgroundConfig?.homePage || { type: 'image', enabled: false }),
                                    enabled: !(settings.backgroundConfig?.homePage?.enabled)
                                }
                            }
                        })}
                        className={`w-12 h-6 rounded-full transition-colors relative ${
                            settings.backgroundConfig?.homePage?.enabled ? 'bg-purple-600' : 'bg-gray-800'
                        }`}
                    >
                        <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                            settings.backgroundConfig?.homePage?.enabled ? 'translate-x-6' : 'translate-x-0'
                        }`} />
                    </button>
                 </div>
              </div>

              {settings.backgroundConfig?.homePage?.enabled && (
                <div className="space-y-6 p-4 bg-gray-950/90 border border-gray-800 rounded-xl animate-fade-in">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      背景类型
                    </label>
                    <div className="flex gap-4">
                      {[
                        { value: 'image', label: '图片', icon: ImageIcon },
                        { value: 'video', label: '视频', icon: Video },
                        { value: 'html', label: 'HTML 代码', icon: Code },
                      ].map((type) => {
                        const Icon = type.icon;
                        const isActive = (settings.backgroundConfig?.homePage?.type || 'image') === type.value;
                        return (
                          <button
                            key={type.value}
                            onClick={() => setSettings({
                              ...settings,
                              backgroundConfig: {
                                ...settings.backgroundConfig!,
                                homePage: {
                                  ...settings.backgroundConfig!.homePage!,
                                  type: type.value as any
                                }
                              }
                            })}
                            className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all ${
                              isActive
                                ? 'bg-purple-600 border-purple-500 text-white'
                                : 'bg-gray-950/90 border-gray-800 text-gray-400 hover:border-gray-700'
                            }`}
                          >
                            <Icon size={18} />
                            {type.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {settings.backgroundConfig?.homePage?.type === 'html' ? (
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-2">
                        HTML 代码
                      </label>
                      <textarea
                        value={settings.backgroundConfig?.homePage?.htmlContent || ''}
                        onChange={(e) => setSettings({
                          ...settings,
                          backgroundConfig: {
                            ...settings.backgroundConfig!,
                            homePage: {
                              ...settings.backgroundConfig!.homePage!,
                              htmlContent: e.target.value
                            }
                          }
                        })}
                        rows={6}
                        className="w-full bg-gray-900 border border-gray-800 rounded-xl p-4 text-white font-mono text-sm focus:border-purple-500 outline-none"
                        placeholder="<div class='home-bg'>...</div>"
                      />
                    </div>
                  ) : (
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">
                            资源地址
                        </label>
                        <div className="flex gap-3">
                            <input
                                type="text"
                                value={settings.backgroundConfig?.homePage?.url || ''}
                                onChange={(e) => setSettings({
                                    ...settings,
                                    backgroundConfig: {
                                        ...settings.backgroundConfig!,
                                        homePage: {
                                            ...settings.backgroundConfig!.homePage!,
                                            url: e.target.value
                                        }
                                    }
                                })}
                                className="flex-1 bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none"
                                placeholder={settings.backgroundConfig?.homePage?.type === 'video' ? "视频 URL" : "图片 URL"}
                            />
                            <label className="flex items-center justify-center px-4 bg-gray-800 border border-gray-700 rounded-xl cursor-pointer hover:bg-gray-700 transition-colors">
                                <Upload size={20} className="text-gray-400" />
                                <input 
                                    type="file" 
                                    className="hidden" 
                                    accept={settings.backgroundConfig?.homePage?.type === 'video' ? "video/*" : "image/*"}
                                    onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                            const url = await handleFileUpload(file);
                                            if (url) {
                                                const type = file.type.startsWith('video/') ? 'video' : 'image';
                                                setSettings({
                                                    ...settings,
                                                    backgroundConfig: {
                                                        ...settings.backgroundConfig!,
                                                        homePage: {
                                                            ...settings.backgroundConfig!.homePage!,
                                                            url,
                                                            type
                                                        }
                                                    }
                                                });
                                            }
                                        }
                                    }}
                                />
                            </label>
                        </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Interaction Settings */}
        {activeTab === 'interaction' && (
          <div className="space-y-4 animate-fade-in md:space-y-8">
            <h2 className="hidden text-2xl font-bold text-white border-b border-gray-800 pb-4 md:block">交互设置</h2>
            
            <div className="bg-gray-950/90 border border-gray-800 rounded-xl p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-medium text-white mb-1">手势交互系统 (HandFlow)</h3>
                  <p className="text-sm text-gray-500">开启后，用户可以通过摄像头手势控制页面滚动、切换和点击。</p>
                </div>
                <button
                  onClick={() => setSettings({ ...settings, handFlowEnabled: !settings.handFlowEnabled })}
                  className={`w-14 h-7 rounded-full transition-all relative ${
                    settings.handFlowEnabled ? 'bg-purple-600 shadow-lg shadow-purple-500/30' : 'bg-gray-800'
                  }`}
                >
                  <div className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform duration-200 ${
                    settings.handFlowEnabled ? 'translate-x-7' : 'translate-x-0'
                  }`} />
                </button>
              </div>
              
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-900/90 rounded-lg border border-gray-800">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    <span className="text-sm font-medium text-gray-300">功能特性</span>
                  </div>
                  <ul className="text-xs text-gray-500 space-y-1 ml-4 list-disc">
                    <li>无接触式手势识别 (MediaPipe)</li>
                    <li>智能虚拟光标与 Hover 增强</li>
                    <li>多维度滑动与点击指令映射</li>
                    <li>独立运行环境，降低报错风险</li>
                  </ul>
                </div>
                <div className="p-4 bg-gray-900/90 rounded-lg border border-gray-800">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                    <span className="text-sm font-medium text-gray-300">优化建议</span>
                  </div>
                  <ul className="text-xs text-gray-500 space-y-1 ml-4 list-disc">
                    <li>建议在光线充足的环境下使用</li>
                    <li>适用于桌面端，移动端将自动禁用</li>
                    <li>系统已通过 iframe 隔离，确保稳定性</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Privacy Policy Settings */}
        {activeTab === 'privacy' && (
            <div className="flex h-full flex-col space-y-4 animate-fade-in md:space-y-8">
                <h2 className="hidden text-2xl font-bold text-white border-b border-gray-800 pb-4 md:block">隐私政策</h2>
                <div className="flex-1 min-h-[500px] bg-gray-950/90 border border-gray-800 rounded-xl overflow-hidden">
                    <RichEditor
                        content={settings.privacyPolicy || ''}
                        onChange={(content) => setSettings({ ...settings, privacyPolicy: content })}
                    />
                </div>
                <p className="text-sm text-gray-500">
                    在此编辑的内容将在移动端“隐私设置”中展示。支持富文本格式。
                </p>
            </div>
        )}

      </div>
    </div>
  );
}
