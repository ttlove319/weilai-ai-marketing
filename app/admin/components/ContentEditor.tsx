"use client";

import { useState, useCallback, useEffect } from 'react';
import { ContentData } from '../../types';
import { Save, Layout, Home, User, Code, Mail, Upload, Trash2, X, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Cropper from 'react-easy-crop';
import getCroppedImg from '../../utils/cropImage';

export default function ContentEditor({ initialData }: { initialData: ContentData }) {
  const [data, setData] = useState<ContentData>(initialData);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('hero');
  const router = useRouter();

  useEffect(() => {
    document.documentElement.dataset.adminEditorActive = 'true';
    window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: true } }));
    return () => {
      delete document.documentElement.dataset.adminEditorActive;
      window.dispatchEvent(new CustomEvent('admin-editor-state', { detail: { active: false } }));
    };
  }, []);

  // Crop state
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [tempImageSrc, setTempImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);

  const onCropComplete = useCallback((croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleSaveCroppedImage = async () => {
    if (!tempImageSrc || !croppedAreaPixels) return;

    try {
      const croppedBlob = await getCroppedImg(tempImageSrc, croppedAreaPixels);
      if (!croppedBlob) return;

      const file = new File([croppedBlob], "image.jpg", { type: "image/jpeg" });
      
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const json = await res.json();
        
        // Wait for image to be available (fix for race condition)
        try {
            await new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = resolve;
                img.onerror = reject;
                img.src = json.url;
                // Timeout after 3s
                setTimeout(() => resolve(true), 3000); 
            });
        } catch (e) {
            console.warn('Image pre-load failed, but proceeding');
        }

        if (activeTab === 'intro') {
            setData({
                ...data,
                intro: { ...data.intro, avatar: json.url }
            });
        } else if (activeTab === 'contact') {
            setData({
                ...data,
                contact: { ...data.contact, qrCode: json.url }
            });
        }

        setCropModalOpen(false);
        setTempImageSrc(null);
      } else {
        alert('上传失败');
      }
    } catch (e) {
      console.error(e);
      alert('裁剪/上传出错');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      
      if (res.ok) {
        // Show success notification instead of alert
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-xl shadow-2xl z-50 animate-fade-in-down';
        notification.textContent = '保存成功！';
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
        
        router.refresh();
      } else {
        alert('保存失败');
      }
    } catch (error) {
      alert('保存内容时出错');
    } finally {
      setSaving(false);
    }
  };

  const updateHomeParagraph = (index: number, value: string) => {
    const newParagraphs = [...data.home.paragraphs];
    newParagraphs[index] = value;
    setData({ ...data, home: { ...data.home, paragraphs: newParagraphs } });
  };

  const updateIntroParagraph = (index: number, value: string) => {
    const newParagraphs = [...data.intro.paragraphs];
    newParagraphs[index] = value;
    setData({ ...data, intro: { ...data.intro, paragraphs: newParagraphs } });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.addEventListener('load', () => {
        setTempImageSrc(reader.result?.toString() || null);
        setCropModalOpen(true);
        // Reset crop state
        setCrop({ x: 0, y: 0 });
        setZoom(1);
    });
    reader.readAsDataURL(file);
    
    // Clear input so same file can be selected again
    e.target.value = '';
  };

  const tabs = [
    { id: 'hero', label: 'Hero 区域', icon: Layout },
    { id: 'home', label: '主页弹窗', icon: Home },
    // { id: 'intro', label: '个人简介', icon: User }, // Moved to Single Page
    { id: 'skills', label: '技能列表', icon: Code },
    { id: 'contact', label: '联系方式', icon: Mail },
  ];

  return (
    <div className="space-y-6 pb-20">
      {/* Tab Navigation & Save Button */}
      <div className="relative z-30 flex flex-col justify-between gap-3 border-x-0 border-gray-800 bg-gray-900/95 p-3 shadow-xl backdrop-blur-md md:sticky md:top-4 md:flex-row md:items-center md:rounded-xl md:border md:p-4">
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
            {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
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
            onClick={handleSave}
            disabled={saving}
            className="flex w-full md:w-auto items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/20 disabled:opacity-50 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Save size={18} />
            {saving ? '保存中...' : '保存更改'}
          </button>
      </div>

      <div className="bg-gray-900/90 backdrop-blur-sm p-4 md:p-6 rounded-none md:rounded-xl border-x-0 md:border border-gray-800 min-h-[600px] shadow-sm">
        
        {/* Hero Section */}
        {activeTab === 'hero' && (
          <div className="space-y-6 animate-fade-in">
            <h2 className="text-xl font-bold text-white border-b border-gray-800 pb-4">首页 Hero 区域</h2>
            <div className="grid gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">大标题 (支持换行符 \n)</label>
                <textarea
                  value={data.hero?.title}
                  onChange={(e) => setData({ ...data, hero: { ...data.hero, title: e.target.value } })}
                  className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-4 text-white h-32 font-mono focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">副标题 (支持换行符 \n)</label>
                <textarea
                  value={data.hero?.subtitle}
                  onChange={(e) => setData({ ...data, hero: { ...data.hero, subtitle: e.target.value } })}
                  className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-4 text-white h-32 font-mono focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none resize-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Home Section */}
        {activeTab === 'home' && (
          <div className="space-y-6 animate-fade-in">
            <h2 className="text-xl font-bold text-white border-b border-gray-800 pb-4">主页弹窗内容</h2>
            <div className="grid gap-6">
              {data.home.paragraphs.map((p, i) => (
                <div key={i} className="group">
                  <label className="block text-sm font-medium text-gray-400 mb-2 group-hover:text-purple-400 transition-colors">段落 {i + 1}</label>
                  <textarea
                    value={p}
                    onChange={(e) => updateHomeParagraph(i, e.target.value)}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-4 text-white h-32 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none resize-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Intro Section */}
        {activeTab === 'intro' && (
          <div className="space-y-6 animate-fade-in">
            <h2 className="text-xl font-bold text-white border-b border-gray-800 pb-4">个人简介</h2>
            
            <div className="grid gap-6">
                <div className="bg-gray-950/90 p-6 rounded-xl border border-gray-800/50 flex flex-col gap-8">
                    {/* Avatar Column */}
                    <div className="flex flex-col gap-4">
                        <label className="text-sm font-medium text-gray-400">头像</label>
                        <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-900 border-2 border-gray-700 relative group shrink-0 shadow-lg">
                            {data.intro.avatar ? (
                                <img src={data.intro.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-500 bg-gray-800">
                                    <User size={40} />
                                </div>
                            )}
                            <div className="absolute inset-0 bg-black/60 opacity-100 md:bg-black/90 md:opacity-0 md:group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => document.getElementById('avatar-upload')?.click()}>
                                <Upload size={24} className="text-white" />
                            </div>
                        </div>
                        <input
                                id="avatar-upload"
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleImageUpload}
                            />
                        <div className="flex gap-2">
                             <button 
                                onClick={() => document.getElementById('avatar-upload')?.click()}
                                className="px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/90 text-purple-300 border border-purple-500/30 rounded-lg transition-colors flex items-center gap-2 text-xs"
                            >
                                <Upload size={14} /> 上传
                            </button>
                            {data.intro.avatar && (
                                <button 
                                    onClick={() => setData({ ...data, intro: { ...data.intro, avatar: undefined } })}
                                    className="px-3 py-1.5 bg-red-900/20 hover:bg-red-900/90 text-red-400 border border-red-500/30 rounded-lg transition-colors flex items-center gap-2 text-xs"
                                >
                                    <Trash2 size={14} /> 移除
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Name and Basic Info */}
                    <div className="space-y-4 w-full pt-2">
                         <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">显示名称</label>
                            <input
                              type="text"
                              value={data.intro.name || ''}
                              onChange={(e) => setData({ ...data, intro: { ...data.intro, name: e.target.value } })}
                              className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                              placeholder="例如: Alex Chen"
                            />
                            <p className="text-xs text-gray-500 mt-2">这个名称将显示在头像旁边。</p>
                         </div>
                    </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-800/50">
                     <h3 className="text-lg font-semibold text-gray-300">详细介绍段落</h3>
                     {data.intro.paragraphs.map((p, i) => (
                        <div key={i} className="group">
                          <label className="block text-sm font-medium text-gray-400 mb-2 group-hover:text-purple-400 transition-colors">段落 {i + 1}</label>
                          <textarea
                            value={p}
                            onChange={(e) => updateIntroParagraph(i, e.target.value)}
                            className="w-full bg-gray-950/90 border border-gray-800 rounded-xl p-4 text-white h-32 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none resize-none"
                          />
                        </div>
                      ))}
                </div>
            </div>
          </div>
        )}

        {/* Skills Section */}
        {activeTab === 'skills' && (
          <div className="space-y-6 animate-fade-in">
            <h2 className="text-xl font-bold text-white border-b border-gray-800 pb-4">技能列表</h2>
            <div className="grid grid-cols-1 gap-8">
              <div className="bg-gray-950/90 p-4 rounded-xl border border-gray-800/50">
                <h3 className="text-purple-400 font-bold mb-4 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                  前端技能
                </h3>
                <textarea
                  value={data.skills.frontend.join('\n')}
                  onChange={(e) => setData({
                    ...data,
                    skills: { ...data.skills, frontend: e.target.value.split('\n') }
                  })}
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl p-4 text-white h-[400px] font-mono text-sm focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none resize-none leading-relaxed"
                  placeholder="每行一个技能"
                />
              </div>
              <div className="bg-gray-950/90 p-4 rounded-xl border border-gray-800/50">
                <h3 className="text-blue-400 font-bold mb-4 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  后端/AI 技能
                </h3>
                <textarea
                  value={data.skills.backend.join('\n')}
                  onChange={(e) => setData({
                    ...data,
                    skills: { ...data.skills, backend: e.target.value.split('\n') }
                  })}
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl p-4 text-white h-[400px] font-mono text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all outline-none resize-none leading-relaxed"
                  placeholder="每行一个技能"
                />
              </div>
            </div>
          </div>
        )}

        {/* Contact Section */}
        {activeTab === 'contact' && (
          <div className="space-y-6 animate-fade-in">
            <h2 className="text-xl font-bold text-white border-b border-gray-800 pb-4">联系方式</h2>
            
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Left: Form Fields */}
              <div className="flex-1 grid grid-cols-1 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">邮箱地址</label>
                  <input
                    type="text"
                    value={data.contact.email}
                    onChange={(e) => setData({
                      ...data,
                      contact: { ...data.contact, email: e.target.value }
                    })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">GitHub 用户名</label>
                  <input
                    type="text"
                    value={data.contact.github}
                    onChange={(e) => setData({
                      ...data,
                      contact: { ...data.contact, github: e.target.value }
                    })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">GitHub 链接</label>
                  <input
                    type="text"
                    value={data.contact.githubLink}
                    onChange={(e) => setData({
                      ...data,
                      contact: { ...data.contact, githubLink: e.target.value }
                    })}
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all outline-none"
                  />
                </div>
              </div>

              {/* Right: QR Code Upload */}
              <div className="w-full lg:w-64 flex flex-col gap-4">
                  <label className="text-sm font-medium text-gray-400">个人二维码 (微信/其他)</label>
                  <div className="w-full aspect-square bg-gray-950/90 rounded-xl border-2 border-dashed border-gray-800 flex items-center justify-center relative group overflow-hidden">
                      {data.contact.qrCode ? (
                          <img 
                            src={data.contact.qrCode} 
                            alt="QR Code" 
                            className="w-full h-full object-contain p-2"
                            onError={(e) => {
                              console.error('QR Code image failed to load:', data.contact.qrCode);
                              e.currentTarget.style.display = 'none';
                              // Show placeholder when image fails to load
                              const placeholder = e.currentTarget.parentElement?.querySelector('.qr-placeholder');
                              if (placeholder) {
                                (placeholder as HTMLElement).style.display = 'flex';
                              }
                            }}
                            onLoad={(e) => {
                              // Hide placeholder when image loads successfully
                              const placeholder = e.currentTarget.parentElement?.querySelector('.qr-placeholder');
                              if (placeholder) {
                                (placeholder as HTMLElement).style.display = 'none';
                              }
                            }}
                          />
                      ) : (
                          <div className="text-center text-gray-500 qr-placeholder">
                              <Upload size={32} className="mx-auto mb-2 opacity-50" />
                              <span className="text-xs">点击上传二维码</span>
                          </div>
                      )}
                      
                      {/* Error placeholder - initially hidden */}
                      {data.contact.qrCode && (
                        <div className="text-center text-gray-500 qr-placeholder" style={{display: 'none'}}>
                            <Upload size={32} className="mx-auto mb-2 opacity-50" />
                            <span className="text-xs">二维码加载失败</span>
                        </div>
                      )}
                      
                      <div className="absolute inset-0 bg-black/60 opacity-100 md:bg-black/90 md:opacity-0 md:group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => document.getElementById('qr-upload')?.click()}>
                          <Upload size={24} className="text-white" />
                      </div>
                  </div>
                  
                  <input
                      id="qr-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                  />

                  <div className="flex gap-2 justify-center">
                       <button 
                          onClick={() => document.getElementById('qr-upload')?.click()}
                          className="px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/90 text-purple-300 border border-purple-500/30 rounded-lg transition-colors flex items-center gap-2 text-xs"
                      >
                          <Upload size={14} /> 上传/更换
                      </button>
                      {data.contact.qrCode && (
                          <button 
                              onClick={() => setData({ ...data, contact: { ...data.contact, qrCode: undefined } })}
                              className="px-3 py-1.5 bg-red-900/20 hover:bg-red-900/90 text-red-400 border border-red-500/30 rounded-lg transition-colors flex items-center gap-2 text-xs"
                          >
                              <Trash2 size={14} /> 移除
                          </button>
                      )}
                  </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Crop Modal */}
      {cropModalOpen && tempImageSrc && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center bg-black/90 backdrop-blur-sm p-0 md:items-center md:p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-none md:rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col h-dvh md:h-auto md:max-h-[90vh] pt-[env(safe-area-inset-top)] md:pt-0">
            <div className="flex items-center justify-between p-4 border-b border-gray-800">
              <h3 className="text-lg font-bold text-white">
                {activeTab === 'intro' ? '调整头像' : '调整图片'}
              </h3>
              <button onClick={() => setCropModalOpen(false)} className="text-gray-400 hover:text-white">
                <X size={24} />
              </button>
            </div>
            
            <div className="relative w-full flex-1 min-h-[320px] md:h-[400px] md:flex-none bg-black">
              <Cropper
                image={tempImageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onCropComplete={onCropComplete}
                onZoomChange={setZoom}
                cropShape={activeTab === 'intro' ? 'round' : 'rect'}
                showGrid={activeTab !== 'intro'}
              />
            </div>

            <div className="p-4 md:p-6 space-y-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-6">
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-400 w-12">缩放</span>
                <input
                  type="range"
                  value={zoom}
                  min={1}
                  max={3}
                  step={0.1}
                  aria-labelledby="Zoom"
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-purple-500 [&::-webkit-slider-thumb]:rounded-full"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setCropModalOpen(false)}
                  className="px-4 py-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSaveCroppedImage}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
                >
                  <Check size={18} />
                  确认并上传
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
