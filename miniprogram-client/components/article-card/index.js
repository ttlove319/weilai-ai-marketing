const api = require('../../api/api');
const { resolveAssetUrl } = require('../../utils/url');
// Global BackgroundAudioManager singleton
const bgAudioManager = wx.getBackgroundAudioManager();
let activeComponent = null;
let activeArticleId = '';
const PODCAST_CACHE_STORAGE_KEY = 'podcast_audio_cache_v5';

const podcastCacheKey = (article, text, mode, promptText) => {
  const input = JSON.stringify({
    id: String(article && article.id || ''),
    text: String(text || ''),
    mode: String(mode || 'summary'),
    prompt: String(promptText || '')
  });
  let hash = 2166136261;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${String(article && article.id || '')}:${(hash >>> 0).toString(16)}`;
};

const readPodcastCache = () => {
  try { return wx.getStorageSync(PODCAST_CACHE_STORAGE_KEY) || {}; } catch (_) { return {}; }
};

const rememberPodcastAudio = (key, url) => {
  try {
    const cache = readPodcastCache();
    cache[key] = { url, savedAt: Date.now() };
    const entries = Object.keys(cache).map(key => [key, cache[key]])
      .sort((a, b) => (b[1].savedAt || 0) - (a[1].savedAt || 0)).slice(0, 80);
    const limited = {};
    entries.forEach(entry => { limited[entry[0]] = entry[1]; });
    wx.setStorageSync(PODCAST_CACHE_STORAGE_KEY, limited);
  } catch (_) {}
};

const forgetPodcastAudio = key => {
  if (!key) return;
  try {
    const cache = readPodcastCache();
    if (cache[key]) {
      delete cache[key];
      wx.setStorageSync(PODCAST_CACHE_STORAGE_KEY, cache);
    }
  } catch (_) {}
};

// Initialize global listeners once
bgAudioManager.onPlay(() => {
  if (activeComponent) activeComponent.handleAudioPlay();
});
bgAudioManager.onPause(() => {
  if (activeComponent) activeComponent.handleAudioPause();
});
bgAudioManager.onStop(() => {
  if (activeComponent) activeComponent.handleAudioStop();
});
bgAudioManager.onEnded(() => {
  if (activeComponent) activeComponent.handleAudioEnded();
});
bgAudioManager.onTimeUpdate(() => {
  if (activeComponent) activeComponent.handleAudioTimeUpdate();
});
bgAudioManager.onError((res) => {
  if (activeComponent) activeComponent.handleAudioError(res);
});
bgAudioManager.onWaiting(() => {
  if (activeComponent) activeComponent.handleAudioWaiting();
});
bgAudioManager.onCanplay(() => {
  if (activeComponent) activeComponent.handleAudioCanplay();
});

const app = getApp();

Component({
  properties: {
    article: {
      type: Object,
      value: {},
      observer(newVal) {
        this._generationToken = (this._generationToken || 0) + 1;
        this.stopPolling && this.stopPolling();
        this._generationInFlight = false;
        if (newVal && newVal.content) {
          this.formatContent(newVal.content);
        } else {
          this.setData({ formattedContent: '', showContactCta: false });
        }
        this.setData({ isLoading: false, errorMsg: null });
      }
    },
    isActive: {
      type: Boolean,
      value: false,
      observer(newVal) {
        if (!newVal && this.data.isPlaying) {
          // Don't stop background audio just because card is inactive in list
          // But if this logic was intended to stop audio when scrolling away,
          // for background audio we might want to keep it playing.
          // However, keeping original behavior for 'isActive' might be safer 
          // if it implies UI visibility control, but usually background audio 
          // should persist. 
          // Let's comment out stopAudio here to allow background playback
          // or keep it if strictly requested. The user said "fix podcast playback stopping prematurely".
          // The premature stop might be due to InnerAudioContext limitations or this observer.
          // Let's assume we should allow it to play in background.
          // this.stopAudio(); 
        }
      }
    }
  },

  data: {
    isPlaying: false,
    podcastState: 'idle',
    errorMsg: null,
    isLoading: false,
    progress: 0,
    duration: 0,
    isFavorite: false,
    isExpanded: false,
    isImageFocus: false,
    isFeatureDragging: false,
    featureDragStyle: '',
    panelDragStyle: '',
    isReadingDragging: false,
    readingDragStyle: '',
    showAiChat: false,
    detailChatMessages: [],
    detailChatInput: '',
    detailChatLoading: false,
    detailChatConversationId: null,
    detailChatScrollId: '',
    detailChatSuggestionPage: 0,
    detailChatSuggestions: [
      { icon: '▣', text: '你们可以做哪些软件开发服务？', tone: 'cyan' },
      { icon: '¥', text: '项目开发一般需要多少钱？', tone: 'violet' },
      { icon: '◷', text: '项目周期一般是多久？', tone: 'cyan' },
      { icon: '▤', text: '可以提供案例参考吗？', tone: 'violet' }
    ],
    detailChatQuickActions: [
      { icon: '▦', label: '产品与服务', prompt: '请介绍产品与服务' },
      { icon: '▤', label: '解决方案', prompt: '请介绍解决方案' },
      { icon: '♔', label: '成功案例', prompt: '请介绍成功案例' },
      { icon: '◉', label: '人工客服', prompt: '如何联系人工客服？' }
    ],
    detailChatPortrait: 'https://www.weilai.wang/images/ai-customer-portrait.png',
    showContactQr: false,
    contactQrUrl: 'https://www.weilai.wang/api/static/upload-1772374307657-966520330.png',
    chatStatusBarHeight: 20,
    chatNavRightMargin: 108,
    chatMenuButtonHeight: 32,
    chatMenuButtonTop: 24,
    showSettings: false,
    userSpeed: 1.0,
    generationMode: 'summary',
    promptText: '',
    modes: [
      { value: 'summary', label: '智能摘要' },
      { value: 'prompt', label: 'Prompt' },
      { value: 'dialog', label: '对话剧本' }
    ],
    paddingTop: 88, // Default fallback
    artworkHeight: 220,
    audioUrl: '', // Store current audio URL
    formattedContent: '',
    showContactCta: false
  },

  lifetimes: {
    attached() {
      this.checkFavorite();
      this.syncAudioState();
      this.calcSafeArea();
    },
    detached() {
      this._generationToken = (this._generationToken || 0) + 1;
      if (this.chatCloseTimer) {
        clearTimeout(this.chatCloseTimer);
        this.chatCloseTimer = null;
      }
      if (this.contactCloseTimer) {
        clearTimeout(this.contactCloseTimer);
        this.contactCloseTimer = null;
      }
      if (activeComponent === this) {
        activeComponent = null;
      }
      this.clearAudioEndTimer();
      this.stopPolling();
    }
  },

  pageLifetimes: {
    show() {
        this.syncAudioState();
    }
  },

  methods: {
    formatContent(html) {
      if (!html) return;
      const source = String(html);
      const markdownContactPattern = /\[\s*联系我们\s*\]\(\s*(?:https?:\/\/[^)\s]+)?\/contact\/?\s*\)/gi;
      const htmlContactPattern = /<a\b[^>]*href=["'][^"']*\/contact\/?[^"']*["'][^>]*>\s*联系我们\s*<\/a>/gi;
      const hasContactCta = markdownContactPattern.test(source) || htmlContactPattern.test(source);
      // The mini-program rich-text component does not provide reliable internal
      // link interaction. Keep the sentence readable and render one native CTA
      // below the article instead.
      const formatted = source
        .replace(markdownContactPattern, '下方联系入口')
        .replace(htmlContactPattern, '下方联系入口')
        .replace(/<h2(.*?)>/gi, '<h2 class="rich-h2"$1>');
      this.setData({ formattedContent: formatted, showContactCta: hasContactCta });
    },

    initAudioContext() {
       // No-op, using global bgAudioManager
    },

    syncAudioState() {
      // Check if global player is playing our content
      if (bgAudioManager.src && this.data.article) {
        // We use title as a proxy to check if it's the same article
        // strictly we should use src, but we might not have audioUrl yet if we just loaded
        if (activeArticleId === String(this.data.article.id || '')) {
            activeComponent = this;
            this.setData({
                isPlaying: !bgAudioManager.paused,
                podcastState: bgAudioManager.paused ? 'paused' : 'playing',
                duration: bgAudioManager.duration || 0,
                progress: bgAudioManager.currentTime || 0,
                audioUrl: bgAudioManager.src
            });
        }
      }
    },

    handleAudioPlay() {
      // console.log('Audio onPlay');
      this.clearAudioEndTimer();
      this._audioHasEnded = false;
      this.setData({ isPlaying: true, podcastState: 'playing', isLoading: false });
    },
    
    handleAudioPause() {
      // console.log('Audio onPause');
      this.clearAudioEndTimer();
      if (this._audioHasEnded) return;
      this.setData({ isPlaying: false, podcastState: 'paused' });
    },

    handleAudioStop() {
      // console.log('Audio onStop');
      this.clearAudioEndTimer();
      this._audioHasEnded = true;
      if (activeComponent === this) activeArticleId = '';
      this.setData({ isPlaying: false, isLoading: false, podcastState: 'idle', progress: 0, duration: 0 });
    },

    handleAudioEnded() {
      // console.log('Audio onEnded');
      this.clearAudioEndTimer();
      // Some devices emit one final onTimeUpdate after onEnded. Mark the
      // session as completed first so that late callback cannot restore the
      // progress bar or the playing state.
      this._audioHasEnded = true;
      if (activeComponent === this) activeArticleId = '';
      this.setData({
        isPlaying: false,
        isLoading: false,
        podcastState: 'idle',
        progress: 0,
        duration: 0
      });
    },

    clearAudioEndTimer() {
      if (this._audioEndTimer) {
        clearTimeout(this._audioEndTimer);
        this._audioEndTimer = null;
      }
    },

    handleAudioTimeUpdate() {
        if (this._audioHasEnded || activeComponent !== this) return;
        const duration = bgAudioManager.duration;
        const currentTime = bgAudioManager.currentTime;
        
        // Only update if we have valid time
        if (duration) {
            this.setData({ 
                duration: duration,
                progress: currentTime || 0
            });
            // BackgroundAudioManager occasionally misses onEnded on some devices,
            // especially for server-concatenated MP3 files. Verify the final
            // playback position shortly after reaching the end and reset the UI.
            this.clearAudioEndTimer();
            const remaining = duration - (currentTime || 0);
            if (remaining <= 1.2 && remaining >= -0.5) {
                this._audioEndTimer = setTimeout(() => {
                    this._audioEndTimer = null;
                    if (activeComponent !== this || !this.data.isPlaying) return;
                    const finalDuration = Number(bgAudioManager.duration || duration || 0);
                    const finalTime = Number(bgAudioManager.currentTime || 0);
                    if (finalDuration > 0 && finalTime >= finalDuration - 1.2) {
                        this.handleAudioEnded();
                    }
                }, Math.max(800, Math.ceil(Math.max(0, remaining) * 1000) + 500));
            }
        } else {
             this.setData({ 
                progress: currentTime || 0
            });
        }
    },

    handleAudioError(res) {
      console.error('Audio Error:', res);
      this.clearAudioEndTimer();
      forgetPodcastAudio(this._audioCacheKey);
      let msg = '播放失败';
      if (res.errCode === 10001) msg = '系统错误';
      if (res.errCode === 10002) msg = '网络错误';
      if (res.errCode === 10003) msg = '文件错误';
      if (res.errCode === 10004) msg = '格式不支持';
      if (res.errCode === -1) msg = '未知错误';
      this.setData({ isPlaying: false, isLoading: false, podcastState: 'error', errorMsg: msg + (res.errCode ? ` (${res.errCode})` : '') });
    },

    handleAudioWaiting() {
        // console.log('Audio Waiting/Buffering...');
        if (this._audioHasEnded) return;
        this.setData({ podcastState: 'buffering' });
    },

    handleAudioCanplay() {
        // console.log('Audio Canplay');
        if (this._audioHasEnded) return;
        this.setData({ podcastState: 'playing', isLoading: false });
    },

    onImageError(e) {
      if (this.data.article && this.data.article.remoteCover && this.data.article.cover !== this.data.article.remoteCover) {
        this.setData({
          'article.cover': this.data.article.remoteCover,
          'article.remoteCover': ''
        });
        return;
      }
      if (this.data.article && this.data.article.cover !== '/assets/placeholder.png') {
        this.setData({
          'article.cover': '/assets/placeholder.png'
        });
      }
    },

    onArtworkLoad(e) {
      const imageWidth = Number(e.detail.width || 0);
      const imageHeight = Number(e.detail.height || 0);
      if (!imageWidth || !imageHeight) return;

      try {
        const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const availableWidth = Math.max(240, windowInfo.windowWidth - 24);
        const naturalHeight = availableWidth * imageHeight / imageWidth;
        const minHeight = Math.min(180, windowInfo.windowHeight * 0.24);
        const maxHeight = windowInfo.windowHeight * 0.42;
        const artworkHeight = Math.round(Math.max(minHeight, Math.min(naturalHeight, maxHeight)));
        if (Math.abs(artworkHeight - this.data.artworkHeight) > 2) {
          this.setData({ artworkHeight });
        }
      } catch (error) {
        console.warn('Failed to calculate artwork size', error);
      }
    },

    stopControlTouch() {
      // The catch binding itself isolates these controls from the parent drag gesture.
    },

    openAiChat() {
      if (this.chatCloseTimer) {
        clearTimeout(this.chatCloseTimer);
        this.chatCloseTimer = null;
      }
      const saved = wx.getStorageSync('chat_history');
      const messages = Array.isArray(saved) && saved.length
        ? saved
        : [{ role: 'assistant', text: '您好！我是未来已来的 AI 客服助手，有什么可以帮您？' }];
      this.setData({
        showAiChat: true,
        detailChatMessages: messages,
        detailChatScrollId: `msg-${messages.length - 1}`
      });
      this.triggerEvent('chatoverlaychange', { open: true });
    },

    closeAiChat() {
      this.setData({ showAiChat: false, detailChatInput: '' });
      this.chatCloseTimer = setTimeout(() => {
        this.triggerEvent('chatoverlaychange', { open: false });
        this.chatCloseTimer = null;
      }, 320);
    },

    onDetailChatInput(e) {
      this.setData({ detailChatInput: e.detail.value });
    },

    changeDetailSuggestions() {
      const alternate = [
        { icon: '⌘', text: '你们有哪些产品与服务？', tone: 'cyan' },
        { icon: '◇', text: '可以为我的项目定制方案吗？', tone: 'violet' },
        { icon: '♔', text: '有哪些成功案例？', tone: 'cyan' },
        { icon: '◉', text: '如何联系人工客服？', tone: 'violet' }
      ];
      const first = [
        { icon: '▣', text: '你们可以做哪些软件开发服务？', tone: 'cyan' },
        { icon: '¥', text: '项目开发一般需要多少钱？', tone: 'violet' },
        { icon: '◷', text: '项目周期一般是多久？', tone: 'cyan' },
        { icon: '▤', text: '可以提供案例参考吗？', tone: 'violet' }
      ];
      const next = this.data.detailChatSuggestionPage ? 0 : 1;
      this.setData({ detailChatSuggestionPage: next, detailChatSuggestions: next ? alternate : first });
    },

    sendDetailSuggestion(e) {
      this.setData({ detailChatInput: e.detail.text || '' }, () => this.sendDetailChatMessage());
    },

    fillDetailQuickPrompt(e) {
      this.setData({ detailChatInput: e.detail.prompt || '' });
    },

    playDetailChatTts(e) {
      const text = String(e.detail.text || '').trim();
      if (!text) return;
      wx.showLoading({ title: '语音生成中...' });
      api.tts(text).then(data => {
        const filePath = `${wx.env.USER_DATA_PATH}/detail_chat_tts_${Date.now()}.mp3`;
        wx.getFileSystemManager().writeFile({
          filePath,
          data,
          encoding: 'binary',
          success: () => {
            wx.hideLoading();
            const player = wx.createInnerAudioContext();
            player.src = filePath;
            player.autoplay = true;
            player.onEnded(() => player.destroy());
            player.onError(() => {
              player.destroy();
              wx.showToast({ title: '语音播放失败', icon: 'none' });
            });
          },
          fail: () => {
            wx.hideLoading();
            wx.showToast({ title: '语音文件生成失败', icon: 'none' });
          }
        });
      }).catch(() => {
        wx.hideLoading();
        wx.showToast({ title: '语音生成失败', icon: 'none' });
      });
    },

    publishDetailChatContent(e) {
      const content = String(e.detail.text || '').trim();
      if (!content) return;
      const firstLine = content.split('\n').find(line => line.trim()) || 'AI 生成文章';
      const title = firstLine.replace(/^[#*>\s]+/, '').slice(0, 30) || 'AI 生成文章';
      wx.navigateTo({
        url: '/pages/editor/index',
        success: res => {
          res.eventChannel.emit('acceptDataFromOpenerPage', { title, content });
        },
        fail: () => wx.showToast({ title: '发布页面打开失败', icon: 'none' })
      });
    },

    async sendDetailChatMessage(e = {}) {
      const eventText = e.detail && e.detail.text;
      const text = String(eventText || this.data.detailChatInput || '').trim();
      if (!text || this.data.detailChatLoading) return;
      const messages = [...this.data.detailChatMessages, { role: 'user', text }];
      this.setData({
        detailChatMessages: messages,
        detailChatInput: '',
        detailChatLoading: true,
        detailChatScrollId: `msg-${messages.length - 1}`
      });

      try {
        const result = await api.sendMessage(text, this.data.detailChatConversationId);
        const finalMessages = [...messages, { role: 'assistant', text: result.text || '暂时没有获取到回复，请稍后重试。' }];
        this.setData({
          detailChatMessages: finalMessages,
          detailChatLoading: false,
          detailChatConversationId: result.conversationId || this.data.detailChatConversationId,
          detailChatScrollId: `msg-${finalMessages.length - 1}`
        });
        wx.setStorageSync('chat_history', finalMessages);
      } catch (error) {
        const finalMessages = [...messages, { role: 'assistant', text: '网络连接失败，请稍后重试。' }];
        this.setData({
          detailChatMessages: finalMessages,
          detailChatLoading: false,
          detailChatScrollId: `msg-${finalMessages.length - 1}`
        });
      }
    },

    async openContact() {
      if (this.contactCloseTimer) {
        clearTimeout(this.contactCloseTimer);
        this.contactCloseTimer = null;
      }
      this.setData({ showContactQr: true });
      this.triggerEvent('chatoverlaychange', { open: true });

      try {
        const page = await api.getSinglePage('contact-me');
        const features = typeof page.features === 'string' ? JSON.parse(page.features) : page.features;
        const qrFeature = Array.isArray(features)
          ? features.find(item => item && (item.icon === 'QrCode' || /二维码/.test(String(item.title || ''))))
          : null;
        if (qrFeature && qrFeature.description) {
          this.setData({ contactQrUrl: resolveAssetUrl(qrFeature.description) });
        }
      } catch (error) {
        console.warn('Failed to sync contact QR from PC page, using cached fallback.', error);
      }
    },

    closeContactQr() {
      this.setData({ showContactQr: false });
      this.contactCloseTimer = setTimeout(() => {
        this.triggerEvent('chatoverlaychange', { open: false });
        this.contactCloseTimer = null;
      }, 320);
    },

    previewContactQr() {
      wx.previewImage({ current: this.data.contactQrUrl, urls: [this.data.contactQrUrl] });
    },

    calcSafeArea() {
        try {
            const menuButton = wx.getMenuButtonBoundingClientRect();
            const systemInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
            // Align the brand block with the native capsule navigation row.
            if (menuButton && menuButton.top) {
                this.setData({
                  paddingTop: Math.max(8, menuButton.top - 6),
                  chatStatusBarHeight: systemInfo.statusBarHeight || 20,
                  chatNavRightMargin: systemInfo.windowWidth - menuButton.left + 18,
                  chatMenuButtonHeight: menuButton.height || 32,
                  chatMenuButtonTop: menuButton.top
                });
            } else {
                const sys = wx.getSystemInfoSync();
                this.setData({ paddingTop: Math.max(8, (sys.statusBarHeight || 20) - 2) });
            }
        } catch(e) {
            console.error('Calc SafeArea Error:', e);
            this.setData({ paddingTop: 18 });
        }
    },

    checkFavorite() {
      // Mock favorite check
      // api.getFavorites().then(...)
    },

    toggleFavorite() {
      this.setData({ isFavorite: !this.data.isFavorite });
      api.toggleFavorite(this.data.article.id, this.data.article.title, this.data.article.cover);
    },

    showSettings() {
      this.setData({ showSettings: true });
    },

    closeSettings() {
      this.setData({ showSettings: false });
    },

    stopPropagation() {},

    setSpeed(e) {
      this.setData({ userSpeed: e.currentTarget.dataset.value });
      if (bgAudioManager && activeComponent === this) {
        // BackgroundAudioManager supports playbackRate since 2.11.0
        try {
            bgAudioManager.playbackRate = parseFloat(e.currentTarget.dataset.value);
        } catch (e) {
            console.warn('Playback rate not supported', e);
        }
      }
    },

    setMode(e) {
      this.setData({ generationMode: e.currentTarget.dataset.value });
    },

    onPromptInput(e) {
      this.setData({ promptText: e.detail.value });
    },

    handlePlayToggle() {
      if (this.data.isLoading || this._generationInFlight) return;
      if (this.data.isPlaying) {
        this.pauseAudio();
      } else {
        this.playAudio();
      }
    },

    handlePlayTouchStart(e) {
      const touch = e.touches && e.touches[0];
      if (!touch) return;
      this.playTouchStartX = touch.clientX;
      this.playTouchStartY = touch.clientY;
    },

    handlePlayTouchEnd(e) {
      const touch = e.changedTouches && e.changedTouches[0];
      const startX = this.playTouchStartX;
      const startY = this.playTouchStartY;
      this.playTouchStartX = undefined;
      this.playTouchStartY = undefined;
      if (!touch || startX === undefined || startY === undefined) return;
      const distance = Math.hypot(touch.clientX - startX, touch.clientY - startY);
      if (distance <= 12) this.handlePlayToggle();
    },

    handlePlayTouchCancel() {
      this.playTouchStartX = undefined;
      this.playTouchStartY = undefined;
    },

    async playAudio() {
      // Resume if paused and matches current article
      if (this.data.podcastState === 'paused' && bgAudioManager.src && activeComponent === this) {
        bgAudioManager.play();
        return;
      }
      
      if (this.data.isPlaying || this.data.isLoading || this._generationInFlight) return;

      this._generationInFlight = true;
      const generationToken = (this._generationToken || 0) + 1;
      this._generationToken = generationToken;
      this.setData({ isLoading: true, podcastState: 'buffering', errorMsg: null });

      try {
        const { article, promptText, generationMode } = this.data;
        // Construct text to play
        const textToPlay = article.summary || article.content || article.title;
        const cacheKey = podcastCacheKey(article, textToPlay, generationMode, promptText);
        this._audioCacheKey = cacheKey;
        const cached = readPodcastCache()[cacheKey];
        if (cached && cached.url) {
            this._generationInFlight = false;
            this.playUrl(cached.url);
            return;
        }
        
        // The mini programme is playback-only. Publishing from the authenticated
        // Android client starts generation; visitors only look up cached audio.
        const res = await api.generatePodcast({
            text: textToPlay,
            articleId: article.id,
            promptText: promptText,
            mode: generationMode,
            trigger: false
        });
        if (generationToken !== this._generationToken) return;

        if (res.status === 'completed' && res.audioUrl) {
            rememberPodcastAudio(cacheKey, res.audioUrl);
            this.playUrl(res.audioUrl);
        } else if (res.status === 'processing' || res.status === 'pending') {
            // console.log('Podcast processing, polling...');
            this._generationInFlight = false;
            this.pollStatus(article.id, textToPlay, generationMode, promptText, generationToken);
        } else {
             this._generationInFlight = false;
             this.setData({ isLoading: false, podcastState: 'error', errorMsg: '音频尚未生成，请稍后再听' });
        }
      } catch (e) {
         if (generationToken !== this._generationToken) return;
         console.error(e);
         this._generationInFlight = false;
         this.setData({ isLoading: false, podcastState: 'error', errorMsg: '音频尚未生成，请稍后再听' });
      }
    },

    pollStatus(articleId, text, mode, promptText, generationToken) {
        this.stopPolling();
        let retries = 0;
        const maxRetries = 300;
        const poll = async () => {
            if (generationToken !== this._generationToken) return;
            retries++;
            if (retries > maxRetries) {
                this.stopPolling();
                this.setData({ isLoading: false, podcastState: 'error', errorMsg: '生成时间较长，请稍后重试' });
                return;
            }

            try {
                const res = await api.generatePodcast({
                    text: text,
                    articleId: articleId,
                    promptText: promptText,
                    mode: mode,
                    trigger: false
                });
                if (generationToken !== this._generationToken) return;

                if (res.status === 'completed' && res.audioUrl) {
                    this.stopPolling();
                    const cacheKey = podcastCacheKey(this.data.article, text, mode, promptText);
                    this._audioCacheKey = cacheKey;
                    rememberPodcastAudio(cacheKey, res.audioUrl);
                    this.playUrl(res.audioUrl);
                    return;
                }
                if (res.status === 'failed') {
                    this.stopPolling();
                    this.setData({ isLoading: false, podcastState: 'error', errorMsg: '音频暂不可用，请稍后再听' });
                    return;
                }
            } catch (e) {
                console.error('Poll error:', e);
            }
            this._pollTimer = setTimeout(poll, 2000);
        };
        this._pollTimer = setTimeout(poll, 1500);
    },

    stopPolling() {
        if (this._pollTimer) {
            clearInterval(this._pollTimer);
            this._pollTimer = null;
        }
    },

    playUrl(url) {
        let finalUrl = url;
        if (url.startsWith('/')) finalUrl = resolveAssetUrl(url);
        
        // console.log('Playing URL:', finalUrl);
        
        // Take over as active component
        activeComponent = this;
        activeArticleId = String(this.data.article.id || '');
        this.clearAudioEndTimer();
        this._audioHasEnded = false;
        this._generationInFlight = false;
        this.setData({ audioUrl: finalUrl, isLoading: true, podcastState: 'buffering', errorMsg: null });

        // Set metadata and src to start playing
        bgAudioManager.title = this.data.article.title || 'Podcast';
        bgAudioManager.epname = 'Neural Sync Podcast';
        bgAudioManager.singer = 'AI Assistant';
        bgAudioManager.coverImgUrl = this.data.article.cover || '';
        // Setting src starts playback automatically
        bgAudioManager.src = finalUrl;
        
        // Set playback rate if user changed it
        if (this.data.userSpeed !== 1.0) {
            try {
                bgAudioManager.playbackRate = parseFloat(this.data.userSpeed);
            } catch (e) { console.warn('Speed error', e); }
        }
    },

    seekAudio(e) {
      if (!this.data.duration || activeComponent !== this) return;
      const tapX = e.detail && e.detail.x;
      if (typeof tapX !== 'number') return;
      this.createSelectorQuery().select('.audio-progress-track').boundingClientRect(rect => {
        if (!rect || !rect.width) return;
        const ratio = Math.max(0, Math.min(1, (tapX - rect.left) / rect.width));
        bgAudioManager.seek(this.data.duration * ratio);
      }).exec();
    },

    pauseAudio() {
      // console.log('User paused audio');
      bgAudioManager.pause();
    },

    stopAudio() {
      // console.log('Stopping audio');
      this._generationToken = (this._generationToken || 0) + 1;
      this._generationInFlight = false;
      this.stopPolling();
      // Only stop global audio if we are the active component
      if (activeComponent === this) {
          bgAudioManager.stop();
      }
    },

    onPrev(e) {
      if (e) {
        // Stop bubbling to prevent other tap handlers
        e.stopPropagation && e.stopPropagation();
      }
      // console.log('Article Card Prev Clicked');
      this.triggerEvent('prev');
    },

    onNext(e) {
      if (e) {
        e.stopPropagation && e.stopPropagation();
      }
      // console.log('Article Card Next Clicked');
      this.triggerEvent('next');
    },

    toggleExpand() {
      this.setData({ isExpanded: !this.data.isExpanded });
    },

    handleFeatureTouchStart(e) {
      const touch = e.touches && e.touches[0];
      if (!touch) return;
      this.featureTouchStartY = touch.clientY;
      this.featureTouchStartTime = Date.now();
      this.lastFeatureDragUpdate = 0;
      this.featureDragDistance = 0;
    },

    handleFeatureTouchMove(e) {
      const touch = e.touches && e.touches[0];
      if (!touch || this.featureTouchStartY === undefined) return;

      const now = Date.now();
      if (now - (this.lastFeatureDragUpdate || 0) < 14) return;
      this.lastFeatureDragUpdate = now;

      const rawDistance = touch.clientY - this.featureTouchStartY;
      if (Math.abs(rawDistance) < 8) return;
      const distance = Math.max(0, Math.min(rawDistance, 520));
      const opacity = Math.max(0.18, 1 - distance / 430);
      this.featureDragDistance = distance;
      this.setData({
        isExpanded: false,
        isFeatureDragging: true,
        featureDragStyle: `transform: translate3d(0, ${distance}px, 0); opacity: ${opacity};`,
        panelDragStyle: `transform: translate3d(0, calc(75% + ${distance}px), 0);`
      });
    },

    handleFeatureTouchEnd(e) {
      const touch = e.changedTouches && e.changedTouches[0];
      if (this.featureTouchStartY === undefined) return;
      const signedDistance = touch ? touch.clientY - this.featureTouchStartY : 0;
      const endDistance = signedDistance;
      const distance = Math.max(this.featureDragDistance || 0, endDistance);

      if (Math.abs(signedDistance) < 8 && (this.featureDragDistance || 0) === 0) {
        this.featureTouchStartY = undefined;
        this.featureTouchStartTime = undefined;
        this.lastFeatureDragUpdate = 0;
        return;
      }

      const elapsed = Math.max(1, Date.now() - this.featureTouchStartTime);
      const velocity = distance / elapsed;
      const shouldOpenImage = distance >= 120 || (distance >= 54 && velocity >= 0.45);

      if (signedDistance <= -48) {
        this.setData({
          isFeatureDragging: false,
          featureDragStyle: '',
          panelDragStyle: ''
        });
        this.triggerEvent('next');
        this.featureTouchStartY = undefined;
        this.featureTouchStartTime = undefined;
        this.featureDragDistance = 0;
        this.lastFeatureDragUpdate = 0;
        return;
      }

      this.setData({
        isImageFocus: shouldOpenImage,
        isExpanded: false,
        isFeatureDragging: false,
        featureDragStyle: '',
        panelDragStyle: ''
      });

      this.featureTouchStartY = undefined;
      this.featureTouchStartTime = undefined;
      this.featureDragDistance = 0;
      this.lastFeatureDragUpdate = 0;
    },

    restoreInfo() {
      if (this.data.isImageFocus) {
        this.setData({ isImageFocus: false });
      }
    },

    handleTouchStart(e) {
      const touch = e.touches && e.touches[0];
      if (!touch) return;
      this.panelTouchStartY = touch.clientY;
      this.panelTouchStartTime = Date.now();
      this.panelDragDistance = 0;
      this.lastPanelDragUpdate = 0;
      this.setData({ isReadingDragging: true, readingDragStyle: '' });
    },

    handleTouchMove(e) {
      const touch = e.touches && e.touches[0];
      if (!touch || this.panelTouchStartY === undefined) return;

      const now = Date.now();
      if (now - (this.lastPanelDragUpdate || 0) < 14) return;
      this.lastPanelDragUpdate = now;

      const deltaY = touch.clientY - this.panelTouchStartY;
      let distance = 0;
      let style = '';

      if (!this.data.isExpanded && deltaY < 0) {
        distance = Math.min(-deltaY, 560);
        style = `transform: translate3d(0, calc(75% - ${distance}px), 0);`;
      } else if (this.data.isExpanded && deltaY > 0 && (this.contentScrollTop || 0) <= 4) {
        distance = Math.min(deltaY, 560);
        style = `transform: translate3d(0, ${distance}px, 0);`;
      }

      this.panelDragDistance = distance;
      this.setData({ readingDragStyle: style });
    },

    handleTouchEnd(e) {
      const touch = e.changedTouches && e.changedTouches[0];
      if (this.panelTouchStartY === undefined) return;
      const dist = touch ? this.panelTouchStartY - touch.clientY : 0;
      const elapsed = Math.max(1, Date.now() - this.panelTouchStartTime);
      const velocity = Math.abs(dist) / elapsed;
      const dragDistance = Math.max(Math.abs(dist), this.panelDragDistance || 0);
      const shouldMove = dragDistance >= 110 || (dragDistance >= 48 && velocity >= 0.42);

      if (shouldMove && dist > 0 && !this.data.isExpanded) {
        this.setData({ isExpanded: true, isReadingDragging: false, readingDragStyle: '' });
      } else if (shouldMove && dist < 0 && this.data.isExpanded && (this.contentScrollTop || 0) <= 4) {
        this.setData({ isExpanded: false, isReadingDragging: false, readingDragStyle: '' });
      } else {
        this.setData({ isReadingDragging: false, readingDragStyle: '' });
      }
      this.panelTouchStartY = undefined;
      this.panelTouchStartTime = undefined;
      this.panelDragDistance = 0;
      this.lastPanelDragUpdate = 0;
    },
    
    onContentScroll(e) {
        this.contentScrollTop = Number(e.detail.scrollTop || 0);
    },

    onContainerTouchStart(e) {
      const touch = e.touches && e.touches[0];
      if (!touch) return;
      this.containerTouchStartY = touch.clientY;
    },

    onContainerTouchEnd(e) {
      const touch = e.changedTouches && e.changedTouches[0];
      if (!touch || this.containerTouchStartY === undefined) return;
      // 完整大图状态下保留事件冒泡，由外层纵向 swiper 负责切换下一条。
      this.containerTouchStartY = undefined;
    },

    clearError() {
      this.setData({ errorMsg: null });
    }
  }
});
