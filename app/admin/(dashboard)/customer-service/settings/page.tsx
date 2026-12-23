'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Save, Loader2, Bot, MessageSquare, Key, User, Activity, Eye, EyeOff, Trash2, Clock, Mic, PlayCircle, CheckCircle, XCircle, Sparkles, Music2, SlidersHorizontal } from 'lucide-react';
import { DoubaoVoiceClient } from '@/app/services/doubaoVoiceApi';
import { DEFAULT_PROACTIVE_WELCOME } from '@/app/lib/proactive-welcome-config';

export default function CSSettingsPage() {
  type PromptTemplateOption = { id: string; name: string; scene: string; category: string; isActive: boolean };
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testingDoubao, setTestingDoubao] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  
  // New visibility states
  const [showDoubaoApiKey, setShowDoubaoApiKey] = useState(false);
  const [showDoubaoApiSecret, setShowDoubaoApiSecret] = useState(false);
  const [showDeepseekKey, setShowDeepseekKey] = useState(false);
  const [showArkChatKey, setShowArkChatKey] = useState(false);
  const [showVolcanoAccessKey, setShowVolcanoAccessKey] = useState(false);
  const [showVolcanoSecretKey, setShowVolcanoSecretKey] = useState(false);
  const [showPodcastAppId, setShowPodcastAppId] = useState(false);
  const [showPodcastAccessToken, setShowPodcastAccessToken] = useState(false);
  const [showPodcastSecretKey, setShowPodcastSecretKey] = useState(false);
  const [showWechatSecret, setShowWechatSecret] = useState(false);
  
  const [doubaoTestResult, setDoubaoTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [podcastTestResult, setPodcastTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testingPodcast, setTestingPodcast] = useState(false);
  const [testingTTS, setTestingTTS] = useState(false);
  const [ttsTestResult, setTtsTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [savingDoubao, setSavingDoubao] = useState(false);
  const [savingPodcast, setSavingPodcast] = useState(false);
  const [savingWechat, setSavingWechat] = useState(false);
  const [wechatMiniProgram, setWechatMiniProgram] = useState({ appId: 'wx19ce005cb8604abc', appSecret: '' });
  const [savingDeepseek, setSavingDeepseek] = useState(false);
  const [savingArkChat, setSavingArkChat] = useState(false);
  const [arkChat, setArkChat] = useState({ apiKey: '', model: '', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3' });
  const [streamingAsr, setStreamingAsr] = useState({ appId: '', accessToken: '', secretKey: '', apiKey: '', resourceId: 'volc.seedasr.sauc.duration' });
  const [savingAsr, setSavingAsr] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [savingProactive, setSavingProactive] = useState(false);
  const [generatingProactive, setGeneratingProactive] = useState(false);
  const [proactiveRegenProgress, setProactiveRegenProgress] = useState('');
  const [promptTemplates, setPromptTemplates] = useState<PromptTemplateOption[]>([]);
  const [generatingCopy, setGeneratingCopy] = useState<'welcome' | 'closing' | null>(null);

  const [settings, setSettings] = useState({
    csWelcomeMessage: '',
    csCozeApiKey: '',
    csCozeBotId: '',
    csAgentName: '',
    csChatRetentionDays: 30,
    csProactiveWelcome: DEFAULT_PROACTIVE_WELCOME,
    
    // AI Interaction Settings
    aiPrefix: '试着说:',
    aiHints: '',
    
    // Doubao
    doubao: {
      apiKey: '',
      apiSecret: '',
      appId: '',
      voiceId: '',
      wsUrl: '',
      useMock: true,
      ttsMode: 'browser'
    },
    
    // Deepseek
    deepseek: {
      apiKey: '',
      baseUrl: '',
      model: ''
    },

    // Volcano
    volcanoEngine: {
      accessKeyId: '',
      secretAccessKey: ''
    },

    // Podcast
    podcast: {
      appId: '',
      accessToken: '',
      secretKey: '',
      cluster: 'volc.tts_logic.default',
      resourceId: 'volc.service_type.10050',
      appKey: '',
      wsUrl: 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
    }
  });

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        setWechatMiniProgram({
          appId: data.wechatMiniProgram?.appId || 'wx19ce005cb8604abc',
          appSecret: data.wechatMiniProgram?.appSecret || '',
        });
        setArkChat({
          apiKey: data.arkChat?.apiKey || '',
          model: data.arkChat?.model || '',
          baseUrl: data.arkChat?.baseUrl || 'https://ark.cn-beijing.volces.com/api/v3',
        });
        setStreamingAsr({
          appId: data.streamingAsr?.appId || '',
          accessToken: data.streamingAsr?.accessToken || '',
          apiKey: data.streamingAsr?.apiKey || '',
          secretKey: data.streamingAsr?.secretKey || '',
          resourceId: data.streamingAsr?.resourceId || 'volc.bigasr.sauc.duration',
        });
        setSettings({
          csWelcomeMessage: data.csWelcomeMessage || '',
          csCozeApiKey: data.csCozeApiKey || '',
          csCozeBotId: data.csCozeBotId || '',
          csAgentName: data.csAgentName || '',
          csChatRetentionDays: data.csChatRetentionDays || 30,
          csProactiveWelcome: data.csProactiveWelcome || DEFAULT_PROACTIVE_WELCOME,
          
          aiPrefix: data.aiPrefix || '试着说:',
          aiHints: data.aiHints || '',
          
          doubao: {
            apiKey: data.doubao?.apiKey || '',
            apiSecret: data.doubao?.apiSecret || '',
            appId: data.doubao?.appId || '',
            voiceId: data.doubao?.voiceId || '',
            wsUrl: data.doubao?.wsUrl || '',
            useMock: data.doubao?.useMock ?? true,
            ttsMode: data.doubao?.ttsMode || 'browser'
          },
          
          deepseek: {
            apiKey: data.deepseek?.apiKey || '',
            baseUrl: data.deepseek?.baseUrl || '',
            model: data.deepseek?.model || ''
          },

          volcanoEngine: {
            accessKeyId: data.volcanoEngine?.accessKeyId || '',
            secretAccessKey: data.volcanoEngine?.secretAccessKey || ''
          },
          podcast: {
            appId: data.podcast?.appId || '',
            accessToken: data.podcast?.accessToken || '',
            secretKey: data.podcast?.secretKey || '',
            cluster: data.podcast?.cluster || 'volc.tts_logic.default',
            resourceId: data.podcast?.resourceId || 'volc.service_type.10050',
            appKey: data.podcast?.appKey || '',
            wsUrl: data.podcast?.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
          }
        });
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetch('/api/admin/prompt-templates').then(response => response.json()).then(data => {
      if (Array.isArray(data)) setPromptTemplates(data.filter((item: PromptTemplateOption) => item.isActive));
    }).catch(() => setPromptTemplates([]));
  }, []);

  const updateProactive = (patch: Partial<typeof settings.csProactiveWelcome>) => setSettings(current => ({ ...current, csProactiveWelcome: { ...current.csProactiveWelcome, ...patch } }));
  const saveProactive = async () => {
    setSavingProactive(true);
    try {
      const response = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csProactiveWelcome: settings.csProactiveWelcome }) });
      if (!response.ok) throw new Error('保存失败');
      alert('主动欢迎语音设置已保存');
    } catch (error) { alert(error instanceof Error ? error.message : '保存失败'); }
    finally { setSavingProactive(false); }
  };
  const generateProactiveCopy = async (kind: 'welcome' | 'closing') => {
    const templateId = kind === 'welcome' ? settings.csProactiveWelcome.welcomePromptTemplateId : settings.csProactiveWelcome.closingPromptTemplateId;
    if (!templateId) return alert('请先选择提示词库模板');
    setGeneratingCopy(kind);
    try {
      const response = await fetch('/api/admin/proactive-welcome/generate-copy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, templateId, currentText: kind === 'welcome' ? settings.csProactiveWelcome.welcomeText : settings.csProactiveWelcome.closingText }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '生成失败');
      updateProactive(kind === 'welcome' ? { welcomeText: data.text } : { closingText: data.text });
    } catch (error) { alert(error instanceof Error ? error.message : '生成失败'); }
    finally { setGeneratingCopy(null); }
  };
  const readJsonResponse = async (response: Response) => {
    const text = await response.text();
    try { return JSON.parse(text) as Record<string, any>; }
    catch {
      if (response.status === 401 || response.status === 403) throw new Error('登录已失效，请重新登录后台后再试');
      if (response.status === 502 || response.status === 503 || response.status === 504) throw new Error(`服务器响应超时（${response.status}），请稍后查看生成进度`);
      throw new Error(`服务器返回了非 JSON 内容（HTTP ${response.status}），请稍后重试`);
    }
  };
  const regenerateProactive = async () => {
    setGeneratingProactive(true);
    try {
      const saved = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csProactiveWelcome: settings.csProactiveWelcome }) });
      if (!saved.ok) throw new Error('请先保存设置');
      const response = await fetch('/api/admin/proactive-welcome/regenerate', { method: 'POST' });
      const started = await readJsonResponse(response);
      if (!response.ok) throw new Error(started.error || started.message || '生成失败');
      // Generation runs in the background; poll progress until it finishes.
      for (let i = 0; i < 600; i += 1) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        const progressResponse = await fetch('/api/admin/proactive-welcome/regenerate', { cache: 'no-store' });
        const progress = await readJsonResponse(progressResponse);
        if (!progressResponse.ok) throw new Error(progress.error || progress.message || '无法读取生成进度');
        setProactiveRegenProgress(`${progress.done ?? 0}/${progress.total ?? 0}`);
        if (progress.status === 'done') { alert(`音频缓存已重新生成，共 ${progress.total} 段`); return; }
        if (progress.status === 'error') throw new Error(`生成未全部完成：${progress.done}/${progress.total} 段已处理，失败 ${progress.failed} 段。${progress.error || ''}`);
      }
      alert('生成仍在后台进行，请稍后刷新本页查看。');
    } catch (error) { alert(error instanceof Error ? error.message : '生成失败'); }
    finally { setGeneratingProactive(false); setProactiveRegenProgress(''); }
  };
  const uploadProactiveMusic = async (fileList?: FileList | null) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const uploaded = [];
    for (const file of files) {
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/api/admin/proactive-welcome/music', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) return alert(`${file.name}：${data.error || '上传失败'}`);
      uploaded.push({ id: crypto.randomUUID(), name: file.name.replace(/\.[^.]+$/, ''), url: data.url as string, enabled: true, order: settings.csProactiveWelcome.musicTracks.length + uploaded.length + 1 });
    }
    updateProactive({ musicTracks: [...settings.csProactiveWelcome.musicTracks, ...uploaded], musicUrl: settings.csProactiveWelcome.musicUrl || uploaded[0]?.url || '' });
  };

  useEffect(() => {
    if (loading || prefilled) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const hasDoubao = params.has('doubaoAppId') || params.has('doubaoApiKey') || params.has('doubaoApiSecret');
      const hasPodcast = params.has('podcastAppId') || params.has('podcastAccessToken') || params.has('podcastSecretKey') || params.has('podcastCluster');
      if (!hasDoubao && !hasPodcast) return;
      const next = { ...settings };
      if (hasDoubao) {
        const currentDoubao = next.doubao || {} as any;
        next.doubao = {
          ...currentDoubao,
          appId: params.get('doubaoAppId') || currentDoubao.appId || '',
          apiKey: params.get('doubaoApiKey') || currentDoubao.apiKey || '',
          apiSecret: params.get('doubaoApiSecret') || currentDoubao.apiSecret || '',
          wsUrl: currentDoubao.wsUrl || '',
          useMock: currentDoubao.useMock ?? true,
          ttsMode: currentDoubao.ttsMode || 'browser'
        };
      }
      if (hasPodcast) {
        const currentPodcast = next.podcast || {} as any;
        next.podcast = {
          ...currentPodcast,
          appId: params.get('podcastAppId') || currentPodcast.appId || '',
          accessToken: params.get('podcastAccessToken') || currentPodcast.accessToken || '',
          secretKey: params.get('podcastSecretKey') || currentPodcast.secretKey || '',
          cluster: params.get('podcastCluster') || currentPodcast.cluster || 'volc.tts_logic.default',
          resourceId: currentPodcast.resourceId || 'volc.service_type.10050',
          appKey: currentPodcast.appKey || '',
          wsUrl: currentPodcast.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
        };
      }
      setSettings(next);
      setPrefilled(true);
      const autosave = params.get('autosave');
      if (autosave === '1') {
        if (hasDoubao) {
          handleSubmitDoubao();
        }
        if (hasPodcast) {
          handleSubmitPodcast();
        }
      }
    } catch (_) {}
  }, [loading, prefilled, settings]);

  const handleCleanup = async () => {
    if (!confirm('确定要立即清理过期的对话记录吗？此操作不可撤销。')) return;
    setCleaning(true);
    try {
      const res = await fetch('/api/admin/conversations/cleanup', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        alert(`清理完成！已删除 ${data.count} 条过期对话。`);
      } else {
        alert(`清理失败: ${data.error}`);
      }
    } catch (error) {
      console.error(error);
      alert('网络请求失败');
    } finally {
      setCleaning(false);
    }
  };

  const handleSubmitArkChat = async () => {
    if (!arkChat.apiKey.trim() || !arkChat.model.trim()) {
      alert('请填写独立的豆包 API Key 和推理终端 ID');
      return;
    }
    setSavingArkChat(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arkChat }),
      });
      if (!res.ok) {
        alert('保存失败，请检查配置后重试');
        return;
      }
      const fresh = await fetch('/api/settings').then(r => r.json());
      setArkChat({
        apiKey: fresh.arkChat?.apiKey || '',
        model: fresh.arkChat?.model || '',
        baseUrl: fresh.arkChat?.baseUrl || 'https://ark.cn-beijing.volces.com/api/v3',
      });
      alert('客服豆包配置已保存');
    } catch {
      alert('保存失败：网络错误');
    } finally {
      setSavingArkChat(false);
    }
  };

  const handleSubmitAsr = async () => {
    if (!streamingAsr.apiKey.trim() && (!streamingAsr.appId.trim() || !streamingAsr.accessToken.trim())) {
      alert('请填写新控制台 APP Key，或旧控制台 APP ID 与 Access Token');
      return;
    }
    setSavingAsr(true);
    try {
      const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ streamingAsr }) });
      if (!res.ok) throw new Error('save_failed');
      const fresh = await fetch('/api/settings').then(r => r.json());
      setStreamingAsr({
        appId: fresh.streamingAsr?.appId || '',
        accessToken: fresh.streamingAsr?.accessToken || '',
        apiKey: fresh.streamingAsr?.apiKey || '',
        secretKey: fresh.streamingAsr?.secretKey || '',
        resourceId: fresh.streamingAsr?.resourceId || 'volc.bigasr.sauc.duration',
      });
      alert('流式语音识别配置已保存');
    } catch { alert('流式语音识别配置保存失败'); }
    finally { setSavingAsr(false); }
  };

  const handleSubmitDoubao = async () => {
    setSavingDoubao(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doubao: settings.doubao }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`保存失败: ${err?.error || err?.message || res.statusText}`);
        return;
      }
      try {
        const fresh = await fetch('/api/settings').then(r => r.json());
        setSettings({
          csWelcomeMessage: fresh.csWelcomeMessage || '',
          csCozeApiKey: fresh.csCozeApiKey || '',
          csCozeBotId: fresh.csCozeBotId || '',
          csAgentName: fresh.csAgentName || '',
          csChatRetentionDays: fresh.csChatRetentionDays || 30,
          csProactiveWelcome: fresh.csProactiveWelcome || settings.csProactiveWelcome,
          aiPrefix: fresh.aiPrefix || '试着说:',
          aiHints: fresh.aiHints || '',
          doubao: {
            apiKey: fresh.doubao?.apiKey || '',
            apiSecret: fresh.doubao?.apiSecret || '',
            appId: fresh.doubao?.appId || '',
            voiceId: fresh.doubao?.voiceId || '',
            wsUrl: fresh.doubao?.wsUrl || '',
            useMock: fresh.doubao?.useMock ?? true,
            ttsMode: fresh.doubao?.ttsMode || 'browser'
          },
          deepseek: {
            apiKey: fresh.deepseek?.apiKey || '',
            baseUrl: fresh.deepseek?.baseUrl || '',
            model: fresh.deepseek?.model || ''
          },
          volcanoEngine: {
            accessKeyId: fresh.volcanoEngine?.accessKeyId || '',
            secretAccessKey: fresh.volcanoEngine?.secretAccessKey || ''
          },
          podcast: {
            appId: fresh.podcast?.appId || '',
            accessToken: fresh.podcast?.accessToken || '',
            secretKey: fresh.podcast?.secretKey || '',
            cluster: fresh.podcast?.cluster || 'volc.tts_logic.default',
            resourceId: fresh.podcast?.resourceId || 'volc.service_type.10050',
            appKey: fresh.podcast?.appKey || '',
            wsUrl: fresh.podcast?.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
          }
        });
      } catch (_) {}
      alert('语音服务配置已保存');
    } catch (error) {
      alert('保存失败: 网络错误');
    } finally {
      setSavingDoubao(false);
    }
  };

  const handleSubmitPodcast = async () => {
    setSavingPodcast(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ podcast: settings.podcast }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`保存失败: ${err?.error || err?.message || res.statusText}`);
        return;
      }
      try {
        const fresh = await fetch('/api/settings').then(r => r.json());
        setSettings({
          csWelcomeMessage: fresh.csWelcomeMessage || '',
          csCozeApiKey: fresh.csCozeApiKey || '',
          csCozeBotId: fresh.csCozeBotId || '',
          csAgentName: fresh.csAgentName || '',
          csChatRetentionDays: fresh.csChatRetentionDays || 30,
          csProactiveWelcome: fresh.csProactiveWelcome || settings.csProactiveWelcome,
          aiPrefix: fresh.aiPrefix || '试着说:',
          aiHints: fresh.aiHints || '',
          doubao: {
            apiKey: fresh.doubao?.apiKey || '',
            apiSecret: fresh.doubao?.apiSecret || '',
            appId: fresh.doubao?.appId || '',
            voiceId: fresh.doubao?.voiceId || '',
            wsUrl: fresh.doubao?.wsUrl || '',
            useMock: fresh.doubao?.useMock ?? true,
            ttsMode: fresh.doubao?.ttsMode || 'browser'
          },
          deepseek: {
            apiKey: fresh.deepseek?.apiKey || '',
            baseUrl: fresh.deepseek?.baseUrl || '',
            model: fresh.deepseek?.model || ''
          },
          volcanoEngine: {
            accessKeyId: fresh.volcanoEngine?.accessKeyId || '',
            secretAccessKey: fresh.volcanoEngine?.secretAccessKey || ''
          },
          podcast: {
            appId: fresh.podcast?.appId || '',
            accessToken: fresh.podcast?.accessToken || '',
            secretKey: fresh.podcast?.secretKey || '',
            cluster: fresh.podcast?.cluster || 'volc.tts_logic.default',
            resourceId: fresh.podcast?.resourceId || 'volc.service_type.10050',
            appKey: fresh.podcast?.appKey || '',
            wsUrl: fresh.podcast?.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
          }
        });
      } catch (_) {}
      alert('播客配置已保存');
    } catch (error) {
      alert('保存失败: 网络错误');
    } finally {
      setSavingPodcast(false);
    }
  };

  const handleSubmitWechat = async () => {
    if (!wechatMiniProgram.appId.trim() || !wechatMiniProgram.appSecret.trim()) {
      alert('请填写微信小程序 AppID 和 AppSecret');
      return;
    }
    setSavingWechat(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wechatMiniProgram }),
      });
      if (!res.ok) throw new Error('save_failed');
      const fresh = await fetch('/api/settings').then(r => r.json());
      setWechatMiniProgram({
        appId: fresh.wechatMiniProgram?.appId || wechatMiniProgram.appId,
        appSecret: fresh.wechatMiniProgram?.appSecret || '',
      });
      alert('微信小程序登录配置已保存');
    } catch (_) {
      alert('微信小程序登录配置保存失败');
    } finally {
      setSavingWechat(false);
    }
  };

  const handleSubmitDeepseek = async () => {
    setSavingDeepseek(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deepseek: settings.deepseek }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`保存失败: ${err?.error || err?.message || res.statusText}`);
        return;
      }
      try {
        const fresh = await fetch('/api/settings').then(r => r.json());
        setSettings({
          csWelcomeMessage: fresh.csWelcomeMessage || '',
          csCozeApiKey: fresh.csCozeApiKey || '',
          csCozeBotId: fresh.csCozeBotId || '',
          csAgentName: fresh.csAgentName || '',
          csChatRetentionDays: fresh.csChatRetentionDays || 30,
          csProactiveWelcome: fresh.csProactiveWelcome || settings.csProactiveWelcome,
          aiPrefix: fresh.aiPrefix || '试着说:',
          aiHints: fresh.aiHints || '',
          doubao: {
            apiKey: fresh.doubao?.apiKey || '',
            apiSecret: fresh.doubao?.apiSecret || '',
            appId: fresh.doubao?.appId || '',
            voiceId: fresh.doubao?.voiceId || '',
            wsUrl: fresh.doubao?.wsUrl || '',
            useMock: fresh.doubao?.useMock ?? true,
            ttsMode: fresh.doubao?.ttsMode || 'browser'
          },
          deepseek: {
            apiKey: fresh.deepseek?.apiKey || '',
            baseUrl: fresh.deepseek?.baseUrl || '',
            model: fresh.deepseek?.model || ''
          },
          volcanoEngine: {
            accessKeyId: fresh.volcanoEngine?.accessKeyId || '',
            secretAccessKey: fresh.volcanoEngine?.secretAccessKey || ''
          },
          podcast: {
            appId: fresh.podcast?.appId || '',
            accessToken: fresh.podcast?.accessToken || '',
            secretKey: fresh.podcast?.secretKey || '',
            cluster: fresh.podcast?.cluster || 'volc.tts_logic.default',
            resourceId: fresh.podcast?.resourceId || 'volc.service_type.10050',
            appKey: fresh.podcast?.appKey || '',
            wsUrl: fresh.podcast?.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
          }
        });
      } catch (_) {}
      alert('Deepseek 配置已保存');
    } catch (error) {
      alert('保存失败: 网络错误');
    } finally {
      setSavingDeepseek(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/settings/test-coze', { method: 'POST' });
      const data = await res.json();
      
      if (res.ok && data.success) {
        alert(`测试成功！\nAI 回复: ${data.reply || data.message}`);
      } else {
        alert(`测试失败: ${data.message}\n详情: ${JSON.stringify(data.detail)}`);
      }
    } catch (error) {
      console.error(error);
      alert('网络请求失败');
    } finally {
      setTesting(false);
    }
  };

  const handleTestDoubaoConnection = async () => {
    if (!settings?.doubao) return;
    
    setTestingDoubao(true);
    setDoubaoTestResult(null);
    
    try {
      // Create a client with current settings
      const client = new DoubaoVoiceClient({
        apiKey: settings.doubao.apiKey,
        apiSecret: settings.doubao.apiSecret,
        appId: settings.doubao.appId,
        wsUrl: settings.doubao.wsUrl,
        useMockConnection: settings.doubao.useMock
      });
      
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
            client.disconnect();
            reject(new Error('连接超时 (10s)'));
        }, 10000);

        client.connect({
          onConnect: () => {
            clearTimeout(timeout);
            client.disconnect();
            resolve();
          },
          onError: (err) => {
            clearTimeout(timeout);
            client.disconnect();
            reject(err);
          }
        });
      });
      
      setDoubaoTestResult({ success: true, message: '连接测试成功！API配置有效。' });
    } catch (error: any) {
      console.error('Test connection failed:', error);
      setDoubaoTestResult({ success: false, message: `连接失败: ${error.message || '未知错误'}` });
    } finally {
      setTestingDoubao(false);
    }
  };

  const handleTestPodcastConnection = async () => {
    if (!settings?.podcast?.appId || !settings?.podcast?.accessToken) {
        alert('请先填写 Podcast App ID 和 Access Token');
        return;
    }

    setTestingPodcast(true);
    setPodcastTestResult(null);

    try {
        const res = await fetch('/api/doubao/podcast/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        
        const data = await res.json();
        
        if (res.ok && data.success) {
            setPodcastTestResult({ success: true, message: data.message || 'V3 播客连接成功' });
        } else {
            setPodcastTestResult({ success: false, message: data.message || '验证失败' });
        }
    } catch (error: any) {
        console.error(error);
        setPodcastTestResult({ success: false, message: '网络请求失败' });
    } finally {
        setTestingPodcast(false);
    }
  };

  const handleTestTTSConnection = async () => {
    setTestingTTS(true);
    setTtsTestResult(null);
    try {
      const res = await fetch('/api/doubao-tts/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: '测试' }) });
      const data = await res.json();
      if (res.ok && data.success) {
        setTtsTestResult({ success: true, message: 'TTS 握手成功' });
      } else {
        setTtsTestResult({ success: false, message: data.message || 'TTS 握手失败' });
      }
    } catch (error: any) {
      setTtsTestResult({ success: false, message: '网络请求失败' });
    } finally {
      setTestingTTS(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`保存失败: ${err?.error || err?.message || res.statusText}`);
      } else {
        // 保存成功后，重新拉取最新设置以确保界面与数据库一致
        try {
          const fresh = await fetch('/api/settings').then(r => r.json());
          setSettings({
            csWelcomeMessage: fresh.csWelcomeMessage || '',
            csCozeApiKey: fresh.csCozeApiKey || '',
            csCozeBotId: fresh.csCozeBotId || '',
            csAgentName: fresh.csAgentName || '',
            csChatRetentionDays: fresh.csChatRetentionDays || 30,
            csProactiveWelcome: fresh.csProactiveWelcome || settings.csProactiveWelcome,
            aiPrefix: fresh.aiPrefix || '试着说:',
            aiHints: fresh.aiHints || '',
            doubao: {
              apiKey: fresh.doubao?.apiKey || '',
              apiSecret: fresh.doubao?.apiSecret || '',
              appId: fresh.doubao?.appId || '',
              voiceId: fresh.doubao?.voiceId || '',
              wsUrl: fresh.doubao?.wsUrl || '',
              useMock: fresh.doubao?.useMock ?? true,
              ttsMode: fresh.doubao?.ttsMode || 'browser'
            },
            deepseek: {
              apiKey: fresh.deepseek?.apiKey || '',
              baseUrl: fresh.deepseek?.baseUrl || '',
              model: fresh.deepseek?.model || ''
            },
            volcanoEngine: {
              accessKeyId: fresh.volcanoEngine?.accessKeyId || '',
              secretAccessKey: fresh.volcanoEngine?.secretAccessKey || ''
            },
            podcast: {
              appId: fresh.podcast?.appId || '',
              accessToken: fresh.podcast?.accessToken || '',
              secretKey: fresh.podcast?.secretKey || '',
            cluster: fresh.podcast?.cluster || 'volc.tts_logic.default',
            resourceId: fresh.podcast?.resourceId || 'volc.service_type.10050',
            appKey: fresh.podcast?.appKey || '',
            wsUrl: fresh.podcast?.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
            }
          });
        } catch (_) {}
        alert('设置已保存');
      }
    } catch (error) {
      console.error(error);
      alert('保存失败: 网络错误');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="w-full h-full flex flex-col space-y-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:space-y-6 md:px-0 md:pb-0">
      <div className="mb-2 md:mb-6">
        <h1 className="hidden text-2xl font-bold text-white pb-1 md:block">
          客服系统设置
        </h1>
        <p className="text-gray-400 mt-1 text-sm md:text-base">
          配置 AI 客服的基础信息、模型参数及数据存储策略
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="space-y-6">
          <section className="space-y-5 text-gray-200">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-bold text-white">主动欢迎语音</h2><p className="mt-1 text-xs text-gray-400">轻音乐垫场 → 欢迎 → 随机一条启用名言（短句与展开连读）→ 介绍/收尾。脚本不进收件箱、不调用 /api/chat；改词后请重新生成预合成缓存。</p></div>
              <div className="flex gap-2"><button type="button" onClick={saveProactive} disabled={savingProactive} className="rounded-lg bg-blue-700 px-3 py-2 text-xs text-white disabled:opacity-50">{savingProactive ? '保存中…' : '保存设置'}</button><button type="button" onClick={regenerateProactive} disabled={generatingProactive} className="rounded-lg bg-violet-700 px-3 py-2 text-xs text-white disabled:opacity-50">{generatingProactive ? `正在生成…${proactiveRegenProgress ? ' ' + proactiveRegenProgress : ''}` : '重新生成音频缓存'}</button></div>
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              <div className="rounded-xl border border-gray-800 bg-gray-950/45 p-4">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-white"><SlidersHorizontal size={16} className="text-blue-400" />播放策略</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm"><span className="mr-2">启用主动欢迎</span><input type="checkbox" checked={settings.csProactiveWelcome.enabled} onChange={e => updateProactive({ enabled: e.target.checked })} /></label>
                  <label className="text-sm"><span className="mr-2">尝试自动播放</span><input type="checkbox" checked={settings.csProactiveWelcome.autoPlay} onChange={e => updateProactive({ autoPlay: e.target.checked })} /></label>
                  <label className="text-sm">冷却小时<input type="number" min="1" max="168" value={settings.csProactiveWelcome.cooldownHours} onChange={e => updateProactive({ cooldownHours: Number(e.target.value) || 6 })} className="mt-1 w-full rounded bg-gray-950 px-3 py-2" /></label>
                  <label className="text-sm">生效范围<select value={settings.csProactiveWelcome.scope} onChange={e => updateProactive({ scope: e.target.value as 'all' | 'home' })} className="mt-1 w-full rounded bg-gray-950 px-3 py-2"><option value="all">全部前台公开页</option><option value="home">仅首页</option></select></label>
                  <label className="text-sm sm:col-span-2">锁定音色<input disabled value={settings.csProactiveWelcome.voice} className="mt-1 w-full rounded bg-gray-950 px-3 py-2 text-gray-500" /></label>
                </div>
              </div>
              <div className="rounded-xl border border-gray-800 bg-gray-950/45 p-4">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-white"><Sparkles size={16} className="text-violet-400" />欢迎与收尾文案</h3>
                <div className="space-y-4">
                  <div><div className="mb-1 flex items-end justify-between gap-2"><label className="text-sm">欢迎词提示词模板</label><Link href="/admin/customer-service/prompts" className="text-xs text-blue-400 hover:text-blue-300">管理提示词库</Link></div><div className="flex gap-2"><select value={settings.csProactiveWelcome.welcomePromptTemplateId} onChange={e => updateProactive({ welcomePromptTemplateId: e.target.value })} className="min-w-0 flex-1 rounded bg-gray-950 px-3 py-2 text-sm"><option value="">选择提示词模板</option>{promptTemplates.map(template => <option key={template.id} value={template.id}>{template.name} · {template.scene}</option>)}</select><button type="button" disabled={!settings.csProactiveWelcome.welcomePromptTemplateId || generatingCopy !== null} onClick={() => void generateProactiveCopy('welcome')} className="rounded-lg bg-violet-700 px-3 py-2 text-xs text-white disabled:opacity-40">{generatingCopy === 'welcome' ? '生成中…' : '按模板生成'}</button></div><textarea value={settings.csProactiveWelcome.welcomeText} onChange={e => updateProactive({ welcomeText: e.target.value })} className="mt-2 h-24 w-full rounded bg-gray-950 p-3 text-sm leading-6" /></div>
                  <div><label className="text-sm">介绍 / 收尾提示词模板</label><div className="mt-1 flex gap-2"><select value={settings.csProactiveWelcome.closingPromptTemplateId} onChange={e => updateProactive({ closingPromptTemplateId: e.target.value })} className="min-w-0 flex-1 rounded bg-gray-950 px-3 py-2 text-sm"><option value="">选择提示词模板</option>{promptTemplates.map(template => <option key={template.id} value={template.id}>{template.name} · {template.scene}</option>)}</select><button type="button" disabled={!settings.csProactiveWelcome.closingPromptTemplateId || generatingCopy !== null} onClick={() => void generateProactiveCopy('closing')} className="rounded-lg bg-violet-700 px-3 py-2 text-xs text-white disabled:opacity-40">{generatingCopy === 'closing' ? '生成中…' : '按模板生成'}</button></div><textarea value={settings.csProactiveWelcome.closingText} onChange={e => updateProactive({ closingText: e.target.value })} className="mt-2 h-24 w-full rounded bg-gray-950 p-3 text-sm leading-6" /></div>
                </div>
                <p className="mt-3 text-xs text-gray-500">生成结果先回填到文本框，可继续修改；保存设置并重新生成缓存后才会用于前台播报。</p>
              </div>
            </div>
            <div className="mt-5 rounded-xl border border-gray-800 bg-gray-950/45 p-4">
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-white"><Music2 size={16} className="text-emerald-400" />垫场音乐与音量</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <label className="text-sm">垫场音乐库（可多选，仅上传确认可商用素材）<input type="file" accept="audio/*" multiple onChange={e => { void uploadProactiveMusic(e.target.files); e.currentTarget.value = ''; }} className="mt-1 block w-full text-xs" /></label>
                <label className="text-sm">音乐音量<input type="range" min="0" max="1" step="0.01" value={settings.csProactiveWelcome.musicVolume} onChange={e => updateProactive({ musicVolume: Number(e.target.value) })} className="mt-2 w-full" /></label>
                <label className="text-sm">人声音量<input type="range" min="0" max="1" step="0.01" value={settings.csProactiveWelcome.voiceVolume} onChange={e => updateProactive({ voiceVolume: Number(e.target.value) })} className="mt-2 w-full" /></label>
              </div>
              <div className="mt-3 space-y-2">
              {settings.csProactiveWelcome.musicTracks.length === 0 ? <p className="rounded-lg border border-dashed border-gray-700 p-3 text-xs text-gray-500">音乐库为空。未配置时直接播放欢迎语，不使用来源不明的默认音乐。</p> : settings.csProactiveWelcome.musicTracks.slice().sort((a,b) => a.order-b.order).map(track => <div key={track.id} className="grid items-center gap-2 rounded-lg border border-gray-800 bg-gray-950/70 p-3 md:grid-cols-[32px_1fr_260px_auto]">
                <input type="checkbox" checked={track.enabled} onChange={e => updateProactive({ musicTracks: settings.csProactiveWelcome.musicTracks.map(item => item.id === track.id ? { ...item, enabled: e.target.checked } : item) })} aria-label={`启用 ${track.name}`} />
                <input value={track.name} onChange={e => updateProactive({ musicTracks: settings.csProactiveWelcome.musicTracks.map(item => item.id === track.id ? { ...item, name: e.target.value } : item) })} className="rounded bg-gray-900 px-2 py-1.5 text-sm" aria-label="音乐名称" />
                <audio controls preload="none" src={track.url} className="h-9 max-w-full" />
                <button type="button" onClick={() => { const remaining = settings.csProactiveWelcome.musicTracks.filter(item => item.id !== track.id); const removedPresets = track.id.startsWith('preset-') ? Array.from(new Set([...(settings.csProactiveWelcome.removedPresetMusicIds || []), track.id])) : (settings.csProactiveWelcome.removedPresetMusicIds || []); updateProactive({ musicTracks: remaining, removedPresetMusicIds: removedPresets, musicUrl: remaining.find(item => item.enabled)?.url || remaining[0]?.url || '' }); }} className="rounded px-2 py-1 text-xs text-red-400 hover:bg-red-950/30">移除</button>
              </div>)}
              </div>
              <p className="mt-2 text-xs text-gray-400">每次符合主动欢迎播放条件时，服务端都会从当前启用的音乐中随机选择一首；关闭的曲目不会参与随机。</p>
            </div>
            <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-4">
              <h3 className="font-semibold text-white">单条复用上限与按需新增</h3>
              <div className="mt-3 grid gap-4 md:grid-cols-4">
                <label className="text-sm"><span className="mr-2">启用规则生成</span><input type="checkbox" checked={settings.csProactiveWelcome.autoGenerateQuotes} onChange={e => updateProactive({ autoGenerateQuotes: e.target.checked })} /></label>
                <label className="text-sm md:col-span-2">同一 IP 单条最多完整播放次数<input type="number" min="1" max="100" value={settings.csProactiveWelcome.generationThreshold} onChange={e => updateProactive({ generationThreshold: Number(e.target.value) || 3 })} className="mt-1 w-full rounded bg-gray-950 px-3 py-2" /></label>
                <label className="text-sm"><span className="mr-2">新增后自动启用</span><input type="checkbox" checked={settings.csProactiveWelcome.autoEnableGeneratedQuotes} onChange={e => updateProactive({ autoEnableGeneratedQuotes: e.target.checked })} /></label>
              </div>
              <label className="mt-3 block text-sm">规则模板<textarea value={settings.csProactiveWelcome.generationRuleTemplate} onChange={e => updateProactive({ generationRuleTemplate: e.target.value })} className="mt-1 h-28 w-full rounded bg-gray-950 p-3 leading-6" /></label>
              <p className="mt-2 text-xs text-gray-400">每个 IP 会在已启用且有缓存的名言中随机选择；同一条达到上限后不再向该 IP 播放。全部可用条目达到上限时，一次只新增 1 条并写入共享库，库最多保留 30 条；仅在不会影响其他 IP 继续复用时按最久未用安全替换。当前访问不会等待模型或 TTS。</p>
            </div>
            <div className="flex items-center justify-between"><h3 className="font-semibold text-white">名言库（{settings.csProactiveWelcome.quotes.length}/30）</h3><button type="button" disabled={settings.csProactiveWelcome.quotes.length >= 30} onClick={() => updateProactive({ quotes: [...settings.csProactiveWelcome.quotes, { id: crypto.randomUUID(), short: '', expansion: '', enabled: true, order: settings.csProactiveWelcome.quotes.length + 1 }] })} className="rounded bg-gray-800 px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">新增</button></div>
            <div className="mt-3 max-h-[560px] space-y-2 overflow-y-auto pr-1">
              {settings.csProactiveWelcome.quotes.slice().sort((a,b) => a.order-b.order).map((quote, index, sortedQuotes) => <div key={quote.id} className="grid gap-2 rounded-lg border border-gray-800 bg-gray-950/70 p-3 md:grid-cols-[36px_1fr_2fr_auto]">
                <input type="checkbox" checked={quote.enabled} onChange={e => updateProactive({ quotes: settings.csProactiveWelcome.quotes.map(q => q.id === quote.id ? { ...q, enabled: e.target.checked } : q) })} />
                <input value={quote.short} onChange={e => updateProactive({ quotes: settings.csProactiveWelcome.quotes.map(q => q.id === quote.id ? { ...q, short: e.target.value } : q) })} placeholder="短句" className="rounded bg-gray-900 px-2 py-1.5 text-sm" />
                <textarea value={quote.expansion} onChange={e => updateProactive({ quotes: settings.csProactiveWelcome.quotes.map(q => q.id === quote.id ? { ...q, expansion: e.target.value } : q) })} placeholder="展开" className="h-16 rounded bg-gray-900 px-2 py-1.5 text-sm" />
                <div className="flex gap-1"><button type="button" disabled={index===0} onClick={() => updateProactive({ quotes: settings.csProactiveWelcome.quotes.map(q => q.id === quote.id ? { ...q, order: quote.order - 1.5 } : q) })} className="px-1 disabled:opacity-30">↑</button><button type="button" disabled={index===sortedQuotes.length-1} onClick={() => updateProactive({ quotes: settings.csProactiveWelcome.quotes.map(q => q.id === quote.id ? { ...q, order: quote.order + 1.5 } : q) })} className="px-1 disabled:opacity-30">↓</button><button type="button" onClick={() => updateProactive({ quotes: settings.csProactiveWelcome.quotes.filter(q => q.id !== quote.id) })} className="px-1 text-red-400">删</button></div>
              </div>)}
            </div>
            <p className="mt-3 text-xs text-amber-300/80">建议整段控制在约 50 秒内。音频按“欢迎 / 每条名言 / 收尾”内容哈希持久缓存；访客只读取缓存，不现场调用 TTS。只有点击“重新生成音频缓存”，或规则新增一条名言后，才会调用同一豆包 TTS 管线生成。自动播放被拦截时显示“点一下，听我介绍”；同一 IP 与 localStorage 任一处于冷却期都不播放，SPA 换页不重播，/admin 排除。</p>
          </section>
          {/* Left Column -> Top Section */}
          <div className="space-y-6">
            {/* Basic Settings */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-purple-500/30 transition-all shadow-lg shadow-purple-900/5 h-full">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
                  <User size={16} className="text-purple-400" />
                </div>
                基础形象设置
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">客服名称</label>
                  <input
                    type="text"
                    value={settings.csAgentName}
                    onChange={e => setSettings({...settings, csAgentName: e.target.value})}
                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all placeholder:text-gray-600 text-sm"
                    placeholder="例如: 小艾助手"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">欢迎语</label>
                  <textarea
                    value={settings.csWelcomeMessage}
                    onChange={e => setSettings({...settings, csWelcomeMessage: e.target.value})}
                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none h-32 resize-y transition-all placeholder:text-gray-600 leading-relaxed text-sm"
                    placeholder="用户首次进入时的欢迎消息..."
                  />
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testing || !settings.csCozeApiKey || !settings.csCozeBotId}
                    className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 border border-gray-700 hover:border-gray-600 w-full justify-center"
                  >
                    {testing ? <Loader2 className="animate-spin" size={14} /> : <Activity size={14} />}
                    测试连接
                  </button>
                </div>

            <div className="bg-gray-900/90 border border-gray-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">流式语音识别</h2>
                <button type="button" onClick={handleSubmitAsr} disabled={savingAsr} className="px-3 py-1.5 bg-blue-700 text-white rounded-lg disabled:opacity-50 text-xs">{savingAsr ? '保存中…' : '保存该区块'}</button>
              </div>
              <p className="text-xs text-gray-400">新控制台填写 APP Key；旧控制台填写 APP ID 与 Access Token。密钥仅保存在服务器端。资源版本须与已开通服务一致。</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="text-sm text-gray-400">新控制台 APP Key<input type="password" value={streamingAsr.apiKey} onChange={e => setStreamingAsr({ ...streamingAsr, apiKey: e.target.value })} autoComplete="new-password" placeholder="新控制台凭据，优先使用" className="mt-1 w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white" /></label>
                <label className="text-sm text-gray-400">APP ID<input value={streamingAsr.appId} onChange={e => setStreamingAsr({ ...streamingAsr, appId: e.target.value })} autoComplete="off" className="mt-1 w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white" /></label>
                <label className="text-sm text-gray-400">资源版本<select value={streamingAsr.resourceId} onChange={e => setStreamingAsr({ ...streamingAsr, resourceId: e.target.value })} className="mt-1 w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white"><option value="volc.bigasr.sauc.duration">流式识别 1.0 小时版</option><option value="volc.bigasr.sauc.concurrent">流式识别 1.0 并发版</option><option value="volc.seedasr.sauc.duration">流式识别 2.0 小时版</option><option value="volc.seedasr.sauc.concurrent">流式识别 2.0 并发版</option></select></label>
                <label className="text-sm text-gray-400">Access Token<input type="password" value={streamingAsr.accessToken} onChange={e => setStreamingAsr({ ...streamingAsr, accessToken: e.target.value })} autoComplete="new-password" className="mt-1 w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white" /></label>
                <label className="text-sm text-gray-400">Secret Key<input type="password" value={streamingAsr.secretKey} onChange={e => setStreamingAsr({ ...streamingAsr, secretKey: e.target.value })} autoComplete="new-password" className="mt-1 w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white" /></label>
              </div>
            </div>

            {/* AI Model Interface Settings */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-cyan-500/30 transition-all shadow-lg shadow-cyan-900/5">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                  <Bot size={16} className="text-cyan-400" />
                </div>
                大模型接口配置 (对话与图像)
              </h2>
              
              <div className="space-y-4 mb-8">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white border-l-2 border-blue-500 pl-2">客服与内容生成 · 独立豆包 API</h3>
                  <button type="button" onClick={handleSubmitArkChat} disabled={savingArkChat}
                    className="flex items-center gap-2 px-3 py-1.5 bg-blue-700 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 text-xs">
                    {savingArkChat ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    保存该区块
                  </button>
                </div>
                <p className="text-xs text-gray-400">仅用于本站客服对话、标题生成、文章改写、批量生成及首页图文生成。请填写为 www.weilai.wang 单独创建的 API Key；保存后立即生效。</p>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">豆包 API Key</label>
                  <div className="relative">
                    <input type={showArkChatKey ? 'text' : 'password'} value={arkChat.apiKey}
                      onChange={e => setArkChat({ ...arkChat, apiKey: e.target.value })}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-blue-500 outline-none text-sm"
                      placeholder="粘贴本站专用 API Key" autoComplete="off" />
                    <button type="button" onClick={() => setShowArkChatKey(!showArkChatKey)}
                      className="absolute right-2 top-2 text-gray-500 hover:text-white" aria-label={showArkChatKey ? '隐藏密钥' : '显示密钥'}>
                      {showArkChatKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">推理终端 ID</label>
                    <input type="text" value={arkChat.model} onChange={e => setArkChat({ ...arkChat, model: e.target.value })}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none text-sm"
                      placeholder="ep-..." />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Base URL</label>
                    <input type="text" value={arkChat.baseUrl} onChange={e => setArkChat({ ...arkChat, baseUrl: e.target.value })}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none text-sm" />
                  </div>
                </div>
              </div>

              {/* Deepseek */}
              <div className="space-y-4 mb-8">
                 <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white border-l-2 border-cyan-500 pl-2">Deepseek 配置（当前未使用）</h3>
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] text-gray-500 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">高性能推理</span>
                      <button
                        type="button"
                        onClick={handleSubmitDeepseek}
                        disabled={savingDeepseek}
                        className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 text-xs"
                      >
                        {savingDeepseek ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        保存该区块
                      </button>
                    </div>
                 </div>
                 <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">API Key</label>
                    <div className="relative">
                      <input
                        type={showDeepseekKey ? "text" : "password"}
                        value={settings.deepseek?.apiKey || ''}
                        onChange={(e) => {
                          const currentDeepseek = settings.deepseek || {};
                          setSettings({
                            ...settings,
                            deepseek: { ...currentDeepseek, apiKey: e.target.value }
                          });
                        }}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-cyan-500 outline-none text-sm"
                        placeholder="sk-..."
                      />
                      <button
                        type="button"
                        onClick={() => setShowDeepseekKey(!showDeepseekKey)}
                        className="absolute right-2 top-2 text-gray-500 hover:text-white"
                      >
                        {showDeepseekKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Base URL (可选)</label>
                        <input
                            type="text"
                            value={settings.deepseek?.baseUrl || ''}
                            onChange={(e) => {
                            const currentDeepseek = settings.deepseek || {};
                            setSettings({
                                ...settings,
                                deepseek: { ...currentDeepseek, baseUrl: e.target.value }
                            });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-cyan-500 outline-none text-sm"
                            placeholder="https://api.deepseek.com"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Model</label>
                        <select
                            value={settings.deepseek?.model || 'deepseek-chat'}
                            onChange={(e) => {
                            const currentDeepseek = settings.deepseek || {};
                            setSettings({
                                ...settings,
                                deepseek: { ...currentDeepseek, model: e.target.value }
                            });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-cyan-500 outline-none text-sm"
                        >
                            <option value="deepseek-chat">deepseek-chat (V3)</option>
                            <option value="deepseek-reasoner">deepseek-reasoner (R1)</option>
                        </select>
                      </div>
                  </div>
                  <p className="text-[10px] text-gray-500">提示：R1 擅长逻辑推理，V3 擅长日常对话。</p>
              </div>

              {/* Doubao (Volcengine Ark) */}
              <div className="space-y-4 mb-8 pt-4 border-t border-gray-800/50">
                 <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white border-l-2 border-blue-500 pl-2">豆包语音配置 (Volcengine Ark)</h3>
                    <span className="text-[10px] text-gray-500 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">Ark API V3</span>
                 </div>
                 
                 <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Ark API Key (或 Access Key)</label>
                    <div className="relative">
                      <input
                        type={showDoubaoApiKey ? "text" : "password"}
                        value={settings.doubao?.apiKey || ''}
                        onChange={(e) => {
                          const currentDoubao = settings.doubao || {};
                          setSettings({
                            ...settings,
                            doubao: { ...currentDoubao, apiKey: e.target.value }
                          });
                        }}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-blue-500 outline-none text-sm"
                        placeholder="sk-... 或 AKLT..."
                      />
                      <button
                        type="button"
                        onClick={() => setShowDoubaoApiKey(!showDoubaoApiKey)}
                        className="absolute right-2 top-2 text-gray-500 hover:text-white"
                      >
                        {showDoubaoApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <p className="text-[10px] text-gray-500 mt-1">提示：OpenAI 兼容模式请使用 sk- 开头的 Key；IAM 模式请填入 AKLT 开头的 Access Key。</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Secret Key (IAM 模式必填)</label>
                        <div className="relative">
                            <input
                            type={showDoubaoApiSecret ? "text" : "password"}
                            value={settings.doubao?.apiSecret || ''}
                            onChange={(e) => {
                                const currentDoubao = settings.doubao || {};
                                setSettings({
                                ...settings,
                                doubao: { ...currentDoubao, apiSecret: e.target.value }
                                });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-blue-500 outline-none text-sm"
                            placeholder="仅在 IAM 模式下使用"
                            />
                            <button
                            type="button"
                            onClick={() => setShowDoubaoApiSecret(!showDoubaoApiSecret)}
                            className="absolute right-2 top-2 text-gray-500 hover:text-white"
                            >
                            {showDoubaoApiSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">推理终端 ID (Endpoint ID)</label>
                        <input
                            type="text"
                            value={settings.doubao?.appId || ''}
                            onChange={(e) => {
                            const currentDoubao = settings.doubao || {};
                            setSettings({
                                ...settings,
                                doubao: { ...currentDoubao, appId: e.target.value }
                            });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none text-sm"
                            placeholder="ep-2025..."
                        />
                      </div>
                  </div>
              </div>

              {/* Volcano */}
              <div className="space-y-4 pt-4 border-t border-gray-800/50">
                 <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white border-l-2 border-orange-500 pl-2">火山引擎 (视觉生成)</h3>
                    <span className="text-[10px] text-gray-500 bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/20">文生图 API</span>
                 </div>
                 
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Access Key ID</label>
                        <div className="relative">
                            <input
                            type={showVolcanoAccessKey ? "text" : "password"}
                            value={settings.volcanoEngine?.accessKeyId || ''}
                            onChange={(e) => {
                                const currentVolcano = settings.volcanoEngine || {};
                                setSettings({
                                ...settings,
                                volcanoEngine: { ...currentVolcano, accessKeyId: e.target.value }
                                });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-orange-500 outline-none text-sm"
                            placeholder="AKLT..."
                            />
                            <button
                            type="button"
                            onClick={() => setShowVolcanoAccessKey(!showVolcanoAccessKey)}
                            className="absolute right-2 top-2 text-gray-500 hover:text-white"
                            >
                            {showVolcanoAccessKey ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Secret Access Key</label>
                        <div className="relative">
                            <input
                            type={showVolcanoSecretKey ? "text" : "password"}
                            value={settings.volcanoEngine?.secretAccessKey || ''}
                            onChange={(e) => {
                                const currentVolcano = settings.volcanoEngine || {};
                                setSettings({
                                ...settings,
                                volcanoEngine: { ...currentVolcano, secretAccessKey: e.target.value }
                                });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-orange-500 outline-none text-sm"
                            placeholder="Secret Key"
                            />
                            <button
                            type="button"
                            onClick={() => setShowVolcanoSecretKey(!showVolcanoSecretKey)}
                            className="absolute right-2 top-2 text-gray-500 hover:text-white"
                            >
                            {showVolcanoSecretKey ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                        </div>
                    </div>
                 </div>
              </div>
            </div>
           </div>
         </div>

            {/* AI Prompts Settings */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-purple-500/30 transition-all shadow-lg shadow-purple-900/5">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
                  <MessageSquare size={16} className="text-purple-400" />
                </div>
                AI 提示语设置
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">提示前缀</label>
                  <input
                    type="text"
                    value={settings.aiPrefix}
                    onChange={e => setSettings({...settings, aiPrefix: e.target.value})}
                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all placeholder:text-gray-600 text-sm"
                    placeholder="例如: 试着说:"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">滚动提示语 (每行一个)</label>
                  <textarea
                    value={settings.aiHints}
                    onChange={e => setSettings({...settings, aiHints: e.target.value})}
                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none h-32 resize-y transition-all placeholder:text-gray-600 leading-relaxed text-sm"
                    placeholder="打开修图&#10;切换到暗色模式&#10;..."
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column -> Bottom Section */}
          <div className="space-y-6">
            {/* AI Brain Settings */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-blue-500/30 transition-all shadow-lg shadow-blue-900/5">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <Bot size={16} className="text-blue-400" />
                </div>
                AI 大脑设置 (Coze/扣子)
              </h2>
              <div className="space-y-4">
                <div className="space-y-4">
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Coze API Key</label>
                    <div className="relative group">
                      <Key size={16} className="absolute left-3 top-2.5 text-gray-500 group-focus-within:text-blue-400 transition-colors" />
                      <input
                        type={showApiKey ? "text" : "password"}
                        value={settings.csCozeApiKey}
                        onChange={e => setSettings({...settings, csCozeApiKey: e.target.value})}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-10 pr-10 py-2 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all placeholder:text-gray-600 font-mono text-sm"
                        placeholder="pat_..."
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="absolute right-2 top-2 text-gray-500 hover:text-gray-300 p-1 rounded hover:bg-gray-800 transition-colors"
                      >
                        {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Bot ID</label>
                    <input
                      type="text"
                      value={settings.csCozeBotId}
                      onChange={e => setSettings({...settings, csCozeBotId: e.target.value})}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all placeholder:text-gray-600 font-mono text-sm"
                      placeholder="73..."
                    />
                  </div>
                </div>
                
                <div className="bg-gray-950/90 rounded-xl p-3 border border-gray-800/50 flex items-center justify-between">
                   <div className="flex items-center gap-3">
                     <div className="w-10 h-10 bg-blue-500/10 rounded-full flex items-center justify-center border border-blue-500/20">
                       <Bot size={20} className="text-blue-400" />
                     </div>
                     <div>
                       <h3 className="text-white font-medium text-sm">连接状态</h3>
                       <p className="text-xs text-gray-400">配置 API Key 和 Bot ID 后可测试</p>
                     </div>
                   </div>
                   <div className={`px-2.5 py-1 rounded-full text-[10px] font-medium border ${settings.csCozeApiKey && settings.csCozeBotId ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-gray-800 text-gray-400 border-gray-700'}`}>
                     {settings.csCozeApiKey && settings.csCozeBotId ? '配置已就绪' : '等待配置'}
                   </div>
                </div>
              </div>
            </div>

            {/* Data Retention Settings */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-orange-500/30 transition-all shadow-lg shadow-orange-900/5">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20">
                  <Clock size={16} className="text-orange-400" />
                </div>
                数据存储设置
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">对话记录保留天数</label>
                  <div className="flex flex-wrap gap-3 items-center justify-between p-3 bg-gray-950 rounded-lg border border-gray-800">
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          max="365"
                          value={settings.csChatRetentionDays}
                          onChange={e => setSettings({...settings, csChatRetentionDays: parseInt(e.target.value) || 30})}
                          className="w-16 bg-gray-900 border border-gray-700 rounded pl-2 pr-1 py-1.5 text-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-none text-center font-mono text-sm"
                        />
                      </div>
                      <span className="text-sm text-gray-400">天</span>
                    </div>
                    
                    <p className="text-xs text-gray-500 flex-1 max-w-md hidden sm:block text-right pr-3">
                      自动清理过期记录
                    </p>

                    <button
                      type="button"
                      onClick={handleCleanup}
                      disabled={cleaning}
                      className="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-3 py-1.5 rounded-lg text-xs transition-all disabled:opacity-50 hover:shadow-lg hover:shadow-red-900/20"
                    >
                      {cleaning ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
                      清理
                    </button>
                  </div>
                </div>
              </div>
            </div>
            {/* Doubao Voice Settings */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-pink-500/30 transition-all shadow-lg shadow-pink-900/5">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-pink-500/10 border border-pink-500/20">
                  <Mic size={16} className="text-pink-400" />
                </div>
                语音服务配置 (火山引擎/豆包)
              </h2>
              
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3 bg-pink-500/10 border border-pink-500/20 rounded-lg">
                  <input
                    type="checkbox"
                    id="useMock"
                    checked={settings.doubao?.useMock ?? true}
                    onChange={(e) => {
                      const currentDoubao = settings.doubao || {};
                      setSettings({
                        ...settings,
                        doubao: { ...currentDoubao, useMock: e.target.checked }
                      });
                    }}
                    className="w-4 h-4 rounded border-gray-700 bg-gray-800 text-pink-600 focus:ring-pink-500 focus:ring-offset-0"
                  />
                  <label htmlFor="useMock" className="text-sm font-medium text-pink-300 cursor-pointer select-none">
                    使用模拟连接 (仅测试UI)
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">服务模式 (Service Mode)</label>
                  <select
                    value={settings.doubao?.ttsMode || 'browser'}
                    onChange={(e) => {
                      const currentDoubao = settings.doubao || {};
                      setSettings({
                        ...settings,
                        doubao: { ...currentDoubao, ttsMode: e.target.value as any }
                      });
                    }}
                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-pink-500 focus:ring-1 focus:ring-pink-500 outline-none transition-all text-sm"
                  >
                    <option value="browser">浏览器原生朗读 (轻量级)</option>
                    <option value="standard">火山引擎 TTS/ASR (标准接口)</option>
                    <option value="realtime">豆包实时语音 (流式对话)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">App ID</label>
                    <input
                      type="text"
                      value={settings.doubao?.appId || ''}
                      onChange={(e) => {
                        const currentDoubao = settings.doubao || {};
                        setSettings({
                          ...settings,
                          doubao: { ...currentDoubao, appId: e.target.value }
                        });
                      }}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-pink-500 outline-none text-sm"
                      placeholder="火山引擎 App ID"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Voice ID / Cluster</label>
                    <input
                      type="text"
                      value={settings.doubao?.voiceId || ''}
                      onChange={(e) => {
                        const currentDoubao = settings.doubao || {};
                        setSettings({
                          ...settings,
                          doubao: { ...currentDoubao, voiceId: e.target.value }
                        });
                      }}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-pink-500 outline-none text-sm"
                      placeholder="如: volcano_tts"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Access Token / Key</label>
                    <div className="relative">
                      <input
                        type={showDoubaoApiKey ? "text" : "password"}
                        value={settings.doubao?.apiKey || ''}
                        onChange={(e) => {
                          const currentDoubao = settings.doubao || {};
                          setSettings({
                            ...settings,
                            doubao: { ...currentDoubao, apiKey: e.target.value }
                          });
                        }}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-pink-500 outline-none text-sm"
                        placeholder="Bearer Token"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDoubaoApiKey(!showDoubaoApiKey)}
                        className="absolute right-2 top-2 text-gray-500 hover:text-white"
                      >
                        {showDoubaoApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Secret (可选)</label>
                    <div className="relative">
                      <input
                        type={showDoubaoApiSecret ? "text" : "password"}
                        value={settings.doubao?.apiSecret || ''}
                        onChange={(e) => {
                          const currentDoubao = settings.doubao || {};
                          setSettings({
                            ...settings,
                            doubao: { ...currentDoubao, apiSecret: e.target.value }
                          });
                        }}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-pink-500 outline-none text-sm"
                        placeholder="API Secret"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDoubaoApiSecret(!showDoubaoApiSecret)}
                        className="absolute right-2 top-2 text-gray-500 hover:text-white"
                      >
                        {showDoubaoApiSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">API Endpoint / WS URL</label>
                  <input
                    type="text"
                    value={settings.doubao?.wsUrl || ''}
                    onChange={(e) => {
                      const currentDoubao = settings.doubao || {};
                      setSettings({
                        ...settings,
                        doubao: { ...currentDoubao, wsUrl: e.target.value }
                      });
                    }}
                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-pink-500 outline-none text-sm"
                    placeholder="wss://openspeech.bytedance.com/api/v1/voice"
                  />
                </div>

                <div className="pt-2">
                   <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={handleTestDoubaoConnection}
                        disabled={testingDoubao}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 text-sm"
                      >
                        {testingDoubao ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />}
                        测试连接
                      </button>
                      <button
                        type="button"
                        onClick={handleTestTTSConnection}
                        disabled={testingTTS}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 text-sm"
                      >
                        {testingTTS ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
                        TTS接口状态测试
                      </button>
                      {ttsTestResult && (
                        <div className={`flex items-center gap-2 text-xs ${ttsTestResult.success ? 'text-green-400' : 'text-red-400'}`}>
                          {ttsTestResult.success ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          {ttsTestResult.message}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleSubmitDoubao}
                        disabled={savingDoubao}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 text-sm"
                      >
                        {savingDoubao ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        保存该区块
                      </button>
                      
                      {doubaoTestResult && (
                        <div className={`flex items-center gap-2 text-xs ${doubaoTestResult.success ? 'text-green-400' : 'text-red-400'}`}>
                          {doubaoTestResult.success ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          {doubaoTestResult.message}
                        </div>
                      )}
                    </div>
                </div>
              </div>
            </div>

            {/* WeChat Mini Program Login */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-green-500/30 transition-all shadow-lg shadow-green-900/5">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-green-500/10 border border-green-500/20">
                  <User size={16} className="text-green-400" />
                </div>
                微信小程序登录配置
              </h2>
              <div className="space-y-4">
                <p className="text-xs text-gray-500">用于“我的”页面一键登录，AppSecret 将采用 AES-256 加密存储。</p>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">小程序 AppID</label>
                  <input type="text" value={wechatMiniProgram.appId}
                    onChange={(e) => setWechatMiniProgram({ ...wechatMiniProgram, appId: e.target.value })}
                    className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-green-500 outline-none text-sm"
                    placeholder="wx..." />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">小程序 AppSecret</label>
                  <div className="relative">
                    <input type={showWechatSecret ? 'text' : 'password'} value={wechatMiniProgram.appSecret}
                      onChange={(e) => setWechatMiniProgram({ ...wechatMiniProgram, appSecret: e.target.value })}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-9 py-2 text-white focus:border-green-500 outline-none text-sm"
                      placeholder="请在微信公众平台获取" />
                    <button type="button" onClick={() => setShowWechatSecret(!showWechatSecret)}
                      className="absolute right-2 top-2 text-gray-500 hover:text-white">
                      {showWechatSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
                <button type="button" onClick={handleSubmitWechat} disabled={savingWechat}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 text-sm">
                  {savingWechat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  保存该区块
                </button>
              </div>
            </div>

            {/* Podcast Settings */}
            <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-800 rounded-xl p-6 hover:border-indigo-500/30 transition-all shadow-lg shadow-indigo-900/5">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-800/50 pb-3">
                <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
                  <Mic size={16} className="text-indigo-400" />
                </div>
                豆包语音播客配置
              </h2>
              
              <div className="space-y-4">
                 <p className="text-xs text-gray-500 mb-2">配置用于生成双人播客的火山引擎接口信息 (AES-256 加密存储)</p>
                 
                 <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">App ID</label>
                    <div className="relative">
                        <input
                            type={showPodcastAppId ? "text" : "password"}
                            value={settings.podcast?.appId || ''}
                            onChange={(e) => {
                                const currentPodcast = settings.podcast || {};
                                setSettings({
                                    ...settings,
                                    podcast: { ...currentPodcast, appId: e.target.value }
                                });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-indigo-500 outline-none text-sm"
                            placeholder="2620..."
                        />
                        <button
                            type="button"
                            onClick={() => setShowPodcastAppId(!showPodcastAppId)}
                            className="absolute right-2 top-2 text-gray-500 hover:text-white"
                        >
                            {showPodcastAppId ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                    </div>
                 </div>

                 <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Access Token</label>
                    <div className="relative">
                        <input
                            type={showPodcastAccessToken ? "text" : "password"}
                            value={settings.podcast?.accessToken || ''}
                            onChange={(e) => {
                                const currentPodcast = settings.podcast || {};
                                setSettings({
                                    ...settings,
                                    podcast: { ...currentPodcast, accessToken: e.target.value }
                                });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-indigo-500 outline-none text-sm"
                            placeholder="Access Token"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPodcastAccessToken(!showPodcastAccessToken)}
                            className="absolute right-2 top-2 text-gray-500 hover:text-white"
                        >
                            {showPodcastAccessToken ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                    </div>
                 </div>

                 <div>
                     <label className="block text-sm font-medium text-gray-400 mb-1.5">Secret Key（旧版兼容，V3 播客不使用）</label>
                    <div className="relative">
                        <input
                            type={showPodcastSecretKey ? "text" : "password"}
                            value={settings.podcast?.secretKey || ''}
                            onChange={(e) => {
                                const currentPodcast = settings.podcast || {};
                                setSettings({
                                    ...settings,
                                    podcast: { ...currentPodcast, secretKey: e.target.value }
                                });
                            }}
                            className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-3 pr-8 py-2 text-white focus:border-indigo-500 outline-none text-sm"
                            placeholder="Secret Key"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPodcastSecretKey(!showPodcastSecretKey)}
                            className="absolute right-2 top-2 text-gray-500 hover:text-white"
                        >
                            {showPodcastSecretKey ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                    </div>
                 </div>

                  <div>
                     <label className="block text-sm font-medium text-gray-400 mb-1.5">播客 Resource ID</label>
                    <input
                        type="text"
                         value={settings.podcast?.resourceId || ''}
                        onChange={(e) => {
                            const currentPodcast = settings.podcast || {};
                            setSettings({
                                ...settings,
                                 podcast: { ...currentPodcast, resourceId: e.target.value }
                            });
                        }}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-indigo-500 outline-none text-sm"
                         placeholder="volc.service_type.10050"
                    />
                     <p className="text-xs text-gray-600 mt-1">豆包播客 V3 默认使用 volc.service_type.10050，与普通 TTS Cluster 不同。</p>
                 </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">Podcast App Key</label>
                    <input type="text" value={settings.podcast?.appKey || ''}
                      onChange={(e) => setSettings({ ...settings, podcast: { ...(settings.podcast || {}), appKey: e.target.value } })}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-indigo-500 outline-none text-sm"
                      placeholder="留空时使用服务端兼容默认值" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">V3 WebSocket URL</label>
                    <input type="text" value={settings.podcast?.wsUrl || ''}
                      onChange={(e) => setSettings({ ...settings, podcast: { ...(settings.podcast || {}), wsUrl: e.target.value } })}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-indigo-500 outline-none text-sm"
                      placeholder="wss://openspeech.bytedance.com/api/v3/sami/podcasttts" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">普通 TTS Cluster（旧版兼容）</label>
                    <input type="text" value={settings.podcast?.cluster || ''}
                      onChange={(e) => setSettings({ ...settings, podcast: { ...(settings.podcast || {}), cluster: e.target.value } })}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-white focus:border-indigo-500 outline-none text-sm"
                      placeholder="volc.tts_logic.default" />
                  </div>

                 <div className="pt-2">
                   <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={handleTestPodcastConnection}
                        disabled={testingPodcast}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 text-sm"
                      >
                        {testingPodcast ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
                        接口状态测试
                      </button>
                      <button
                        type="button"
                        onClick={handleSubmitPodcast}
                        disabled={savingPodcast}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 text-sm"
                      >
                        {savingPodcast ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        保存该区块
                      </button>
                      
                      {podcastTestResult && (
                        <div className={`flex items-center gap-2 text-xs ${podcastTestResult.success ? 'text-green-400' : 'text-red-400'}`}>
                          {podcastTestResult.success ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          {podcastTestResult.message}
                        </div>
                      )}
                    </div>
                </div>

              </div>
            </div>
          </div>
        </div>

        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 flex justify-end border-t border-gray-800/50 bg-gray-950/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:mt-6 md:bg-transparent md:px-0 md:pt-6 md:pb-0">
          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white px-8 py-2.5 rounded-lg font-bold transition-all disabled:opacity-50 shadow-lg shadow-purple-900/20 hover:shadow-purple-900/40 hover:-translate-y-0.5 active:translate-y-0 text-sm md:w-auto"
          >
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
            保存所有配置
          </button>
        </div>
      </form>
    </div>
  );
}
