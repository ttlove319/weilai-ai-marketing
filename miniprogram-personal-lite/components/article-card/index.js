const api = require('../../api/api');
const { resolveAssetUrl } = require('../../utils/url');

const bgAudioManager = wx.getBackgroundAudioManager();
// Bump whenever backend podcast profiles are regenerated so the mini program
// never replays a stale URL saved by an older duration/content rule.
const PODCAST_CACHE_STORAGE_KEY = 'podcast_audio_cache_v6';
let activeComponent = null;
let activeArticleId = '';

const podcastCacheKey = (article, text) => {
  const input = JSON.stringify({
    id: String(article && article.id || ''),
    text: String(text || ''),
    mode: 'summary',
    prompt: ''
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
    delete cache[key];
    wx.setStorageSync(PODCAST_CACHE_STORAGE_KEY, cache);
  } catch (_) {}
};

bgAudioManager.onPlay(() => activeComponent && activeComponent.handleAudioPlay());
bgAudioManager.onPause(() => activeComponent && activeComponent.handleAudioPause());
bgAudioManager.onStop(() => activeComponent && activeComponent.handleAudioStop());
bgAudioManager.onEnded(() => activeComponent && activeComponent.handleAudioEnded());
bgAudioManager.onTimeUpdate(() => activeComponent && activeComponent.handleAudioTimeUpdate());
bgAudioManager.onError(error => activeComponent && activeComponent.handleAudioError(error));
bgAudioManager.onWaiting(() => activeComponent && activeComponent.setData({ isAudioChecking: true }));
bgAudioManager.onCanplay(() => activeComponent && activeComponent.setData({ isAudioChecking: false }));

Component({
  properties: {
    article: {
      type: Object,
      value: {},
      observer(newVal) {
        if (newVal && newVal.content) {
          this.formatContent(newVal.content);
        } else {
          this.setData({ formattedContent: '', showContactCta: false });
        }
        this.setData({ errorMsg: null });
        if (newVal && newVal.cover) this.detectCoverTopPalette(newVal.cover);
      }
    },
    isActive: {
      type: Boolean,
      value: false,
      observer() {}
    }
  },

  data: {
    errorMsg: null,
    isPlaying: false,
    isAudioChecking: false,
    audioLookupStatus: 'unknown',
    audioProgress: 0,
    audioDuration: 0,
    contentScrollTopValue: 0,
    scrollThumbHeight: 28,
    scrollThumbTop: 0,
    isExpanded: false,
    isImageFocus: false,
    isFeatureDragging: false,
    featureDragStyle: '',
    panelDragStyle: '',
    isReadingDragging: false,
    readingDragStyle: '',
    isBackSwiping: false,
    backSwipeStyle: '',
    showContactQr: false,
    contactQrUrl: 'https://www.weilai.wang/api/static/upload-1772374307657-966520330.png',
    chatStatusBarHeight: 20,
    chatNavRightMargin: 108,
    chatMenuButtonHeight: 32,
    chatMenuButtonTop: 24,
    paddingTop: 88, // Default fallback
    artworkHeight: 220,
    formattedContent: '',
    showContactCta: false,
    coverTopColor: 'rgba(6, 19, 45, 1)',
    coverTopDeepColor: 'rgba(3, 10, 28, 1)',
    coverTopTransparent: 'rgba(6, 19, 45, 0)'
  },

  observers: {
    isExpanded(value) {
      this.triggerEvent('readingchange', { expanded: Boolean(value) });
      if (!value) {
        this.contentViewportHeight = 0;
        this.setData({ scrollThumbTop: 0 });
      }
    }
  },

  lifetimes: {
    attached() {
      this.syncAudioState();
      this.calcSafeArea();
    },
    detached() {
      if (this.contactCloseTimer) {
        clearTimeout(this.contactCloseTimer);
        this.contactCloseTimer = null;
      }
      this.stopPodcastPolling();
      if (activeComponent === this && !this.data.isPlaying) activeComponent = null;
    }
  },

  methods: {
    detectCoverTopPalette(src) {
      const cover = String(src || '');
      if (!cover || this._paletteCover === cover) return;
      this._paletteCover = cover;
      if (!wx.createOffscreenCanvas || !wx.getImageInfo) return;

      wx.getImageInfo({
        src: cover,
        success: info => {
          try {
            const sampleWidth = 48;
            const sampleHeight = 18;
            const canvas = wx.createOffscreenCanvas({ type: '2d', width: sampleWidth, height: sampleHeight });
            const context = canvas.getContext('2d');
            const image = canvas.createImage();
            image.onload = () => {
              try {
                const scaledHeight = Math.max(sampleHeight, Number(info.height || sampleHeight) * sampleWidth / Math.max(1, Number(info.width || sampleWidth)));
                context.clearRect(0, 0, sampleWidth, sampleHeight);
                context.drawImage(image, 0, 0, sampleWidth, scaledHeight);
                const pixels = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
                let weightedRed = 0;
                let weightedGreen = 0;
                let weightedBlue = 0;
                let totalWeight = 0;
                for (let index = 0; index < pixels.length; index += 4) {
                  if (pixels[index + 3] < 180) continue;
                  const red = pixels[index];
                  const green = pixels[index + 1];
                  const blue = pixels[index + 2];
                  const maxChannel = Math.max(red, green, blue);
                  const minChannel = Math.min(red, green, blue);
                  const saturation = maxChannel > 0 ? (maxChannel - minChannel) / maxChannel : 0;
                  const luminance = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
                  // Saturated pixels carry the actual cover hue. Near-white
                  // highlights and text still contribute slightly, but cannot
                  // wash a blue sky or another vivid background into gray.
                  const highlightPenalty = luminance > 0.9 ? 0.32 : 1;
                  const weight = (0.12 + saturation * saturation * 3.4) * highlightPenalty;
                  weightedRed += red * weight;
                  weightedGreen += green * weight;
                  weightedBlue += blue * weight;
                  totalWeight += weight;
                }
                if (!totalWeight) return;
                const sourceColor = {
                  red: weightedRed / totalWeight,
                  green: weightedGreen / totalWeight,
                  blue: weightedBlue / totalWeight
                };
                const blend = (source, target, ratio) => Math.round(source * (1 - ratio) + target * ratio);
                const surface = {
                  red: blend(sourceColor.red, 6, 0.08),
                  green: blend(sourceColor.green, 19, 0.08),
                  blue: blend(sourceColor.blue, 45, 0.08)
                };
                const deep = {
                  red: blend(sourceColor.red, 3, 0.68),
                  green: blend(sourceColor.green, 10, 0.68),
                  blue: blend(sourceColor.blue, 28, 0.68)
                };
                this.setData({
                  coverTopColor: `rgba(${surface.red}, ${surface.green}, ${surface.blue}, 1)`,
                  coverTopDeepColor: `rgba(${deep.red}, ${deep.green}, ${deep.blue}, 1)`,
                  coverTopTransparent: `rgba(${surface.red}, ${surface.green}, ${surface.blue}, 0)`
                });
              } catch (error) {
                console.warn('Failed to sample cover palette', error);
              }
            };
            image.onerror = error => console.warn('Failed to load cover palette image', error);
            image.src = info.path || cover;
          } catch (error) {
            console.warn('Failed to create cover palette canvas', error);
          }
        },
        fail: error => console.warn('Failed to inspect cover palette', error)
      });
    },

    syncAudioState() {
      if (bgAudioManager.src && activeArticleId === String(this.data.article && this.data.article.id || '')) {
        activeComponent = this;
        this.setData({
          isPlaying: !bgAudioManager.paused,
          isAudioChecking: false,
          audioProgress: Number(bgAudioManager.currentTime || 0),
          audioDuration: Number(bgAudioManager.duration || 0)
        });
      }
    },

    async toggleExistingAudio() {
      if (this.data.isAudioChecking) return;
      if (this.data.isPlaying && activeComponent === this) {
        bgAudioManager.pause();
        return;
      }
      if (bgAudioManager.src && activeArticleId === String(this.data.article && this.data.article.id || '')) {
        activeComponent = this;
        bgAudioManager.play();
        return;
      }
      await this.generateOrPlayPodcast();
    },

    async generateOrPlayPodcast() {
      const article = this.data.article || {};
      const text = article.summary || article.content || article.title || '';
      if (!article.id || !text) return;
      const cacheKey = podcastCacheKey(article, text);
      this._audioCacheKey = cacheKey;
      const cached = readPodcastCache()[cacheKey];
      if (cached && cached.url) {
        this.playPodcastUrl(cached.url);
        return;
      }

      this.setData({ isAudioChecking: true, errorMsg: null });
      try {
        const result = await api.generatePodcast({
          text,
          articleId: article.id,
          promptText: '',
          mode: 'summary',
          trigger: false
        });
        if (result.status === 'completed' && result.audioUrl) {
          rememberPodcastAudio(cacheKey, result.audioUrl);
          this.playPodcastUrl(result.audioUrl);
        } else if (result.status === 'processing' || result.status === 'pending') {
          this.pollPodcastStatus(article.id, text);
        } else {
          this.setData({ isAudioChecking: false, errorMsg: '音频尚未生成，请稍后再听' });
        }
      } catch (error) {
        this.setData({ isAudioChecking: false, errorMsg: '音频尚未生成，请稍后再听' });
      }
    },

    pollPodcastStatus(articleId, text) {
      this.stopPodcastPolling();
      let retries = 0;
      const poll = async () => {
        retries += 1;
        if (retries > 300) {
          this.stopPodcastPolling();
          this.setData({ isAudioChecking: false, errorMsg: '音频生成时间较长，请稍后重试' });
          return;
        }
        try {
          const result = await api.generatePodcast({
            text,
            articleId,
            promptText: '',
            mode: 'summary',
            trigger: false
          });
          if (result.status === 'completed' && result.audioUrl) {
            this.stopPodcastPolling();
            rememberPodcastAudio(podcastCacheKey(this.data.article, text), result.audioUrl);
            this.playPodcastUrl(result.audioUrl);
            return;
          }
          if (result.status === 'failed') {
            this.stopPodcastPolling();
            this.setData({ isAudioChecking: false, errorMsg: '音频暂不可用，请稍后再听' });
            return;
          }
        } catch (error) {
          console.warn('Podcast polling failed', error);
        }
        this._pollTimer = setTimeout(poll, 2000);
      };
      this._pollTimer = setTimeout(poll, 1500);
    },

    stopPodcastPolling() {
      if (this._pollTimer) {
        clearTimeout(this._pollTimer);
        this._pollTimer = null;
      }
    },

    playPodcastUrl(url) {
      const finalUrl = String(url).startsWith('/') ? resolveAssetUrl(url) : url;
      activeComponent = this;
      activeArticleId = String(this.data.article && this.data.article.id || '');
      this.setData({ isAudioChecking: true, errorMsg: null, 'article.audioUrl': finalUrl });
      bgAudioManager.title = this.data.article.title || '文章播客';
      bgAudioManager.epname = '未来已来播客';
      bgAudioManager.singer = '未来已来';
      bgAudioManager.coverImgUrl = this.data.article.cover || '';
      bgAudioManager.src = finalUrl;
    },

    handleAudioPlay() {
      this.setData({ isPlaying: true, isAudioChecking: false, errorMsg: null });
    },

    handleAudioPause() {
      this.setData({ isPlaying: false, isAudioChecking: false });
    },

    handleAudioStop() {
      this.setData({ isPlaying: false, isAudioChecking: false, audioProgress: 0 });
    },

    handleAudioEnded() {
      this.setData({ isPlaying: false, isAudioChecking: false, audioProgress: 0 });
    },

    handleAudioTimeUpdate() {
      this.setData({
        audioProgress: Number(bgAudioManager.currentTime || 0),
        audioDuration: Number(bgAudioManager.duration || this.data.audioDuration || 0)
      });
    },

    handleAudioError(error) {
      forgetPodcastAudio(this._audioCacheKey);
      const code = error && error.errCode;
      this.setData({
        isPlaying: false,
        isAudioChecking: false,
        audioProgress: 0,
        errorMsg: `播放失败${code ? ` (${code})` : ''}`
      });
    },

    seekExistingAudio(e) {
      if (activeComponent !== this || !this.data.audioDuration) return;
      const tapX = e.detail && e.detail.x;
      if (typeof tapX !== 'number') return;
      this.createSelectorQuery().select('.audio-progress-track').boundingClientRect(rect => {
        if (!rect || !rect.width) return;
        const ratio = Math.max(0, Math.min(1, (tapX - rect.left) / rect.width));
        bgAudioManager.seek(this.data.audioDuration * ratio);
      }).exec();
    },

    formatContent(html) {
      if (!html) return;
      const source = String(html);
      const markdownContactPattern = /\[\s*联系我们\s*\]\(\s*(?:https?:\/\/[^)\s]+)?\/contact\/?\s*\)/gi;
      const htmlContactPattern = /<a\b[^>]*href=["'][^"']*\/contact\/?[^"']*["'][^>]*>\s*联系我们\s*<\/a>/gi;
      const hasContactCta = markdownContactPattern.test(source) || htmlContactPattern.test(source);
      // The mini-program rich-text component does not provide reliable internal
      // link interaction. Keep the sentence readable and render one native CTA
      // below the article instead.
      const cleaned = source
        .replace(markdownContactPattern, '下方联系入口')
        .replace(htmlContactPattern, '下方联系入口');
      const formatted = this.renderMarkdown(cleaned)
        .replace(/<h2(.*?)>/gi, '<h2 class="rich-h2"$1>');
      this.setData({ formattedContent: formatted, showContactCta: hasContactCta });
    },

    renderMarkdown(markdown) {
      const source = String(markdown || '').replace(/\r\n?/g, '\n');
      const hasBlockHtml = /<\/?(?:p|div|h[1-6]|ul|ol|li|blockquote|pre|br|img|table)\b/i.test(source);
      const inline = value => String(value || '')
        .replace(/`([^`\n]+)`/g, '<code style="padding:2rpx 8rpx;border-radius:8rpx;background:rgba(148,163,184,.14);color:#a5f3fc;font-family:monospace;">$1</code>')
        .replace(/\*\*([^*\n]+?)\*\*/g, '<strong style="font-weight:800;color:#ffffff;">$1</strong>')
        .replace(/__([^_\n]+?)__/g, '<strong style="font-weight:800;color:#ffffff;">$1</strong>')
        .replace(/~~([^~\n]+?)~~/g, '<del style="opacity:.68;">$1</del>')
        .replace(/(^|[^*])\*([^*\n]+?)\*/g, '$1<em style="font-style:italic;color:#dbeafe;">$2</em>')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" style="color:#67e8f9;text-decoration:underline;">$1</a>');

      if (hasBlockHtml) return inline(source);

      return source.split(/\n{2,}/).map(rawBlock => {
        const block = rawBlock.trim();
        if (!block) return '';
        const lines = block.split('\n');
        const heading = block.match(/^(#{1,6})\s+([\s\S]+)$/);
        if (heading && !heading[2].includes('\n')) {
          const level = Math.min(6, heading[1].length);
          return `<h${level}>${inline(heading[2])}</h${level}>`;
        }
        if (lines.every(line => /^\s*[-+*]\s+/.test(line))) {
          return `<ul>${lines.map(line => `<li>${inline(line.replace(/^\s*[-+*]\s+/, ''))}</li>`).join('')}</ul>`;
        }
        if (lines.every(line => /^\s*\d+[.)]\s+/.test(line))) {
          return `<ol>${lines.map(line => `<li>${inline(line.replace(/^\s*\d+[.)]\s+/, ''))}</li>`).join('')}</ol>`;
        }
        if (lines.every(line => /^\s*>\s?/.test(line))) {
          return `<blockquote style="margin:24rpx 0;padding:18rpx 24rpx;border-left:6rpx solid #38bdf8;background:rgba(56,189,248,.08);color:#dbeafe;">${inline(lines.map(line => line.replace(/^\s*>\s?/, '')).join('<br/>'))}</blockquote>`;
        }
        if (/^\s*(?:-{3,}|\*{3,})\s*$/.test(block)) {
          return '<hr style="margin:34rpx 0;border:0;border-top:1rpx solid rgba(148,163,184,.22);" />';
        }
        return `<p>${inline(lines.join('<br/>'))}</p>`;
      }).join('');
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

    stopPropagation() {},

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
      this.featureTouchStartX = touch.clientX;
      this.featureTouchStartY = touch.clientY;
      this.featureTouchStartTime = Date.now();
      this.lastFeatureDragUpdate = 0;
      this.featureDragDistance = 0;
    },

    handleFeatureTouchMove(e) {
      const touch = e.touches && e.touches[0];
      if (!touch || this.featureTouchStartY === undefined) return;
      this.featureLastTouchX = touch.clientX;
      this.featureLastTouchY = touch.clientY;
      if (this.updateBackSwipe(this.featureTouchStartX, this.featureTouchStartY, touch.clientX, touch.clientY)) return;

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
      const endX = touch ? touch.clientX : this.featureLastTouchX;
      const endY = touch ? touch.clientY : this.featureLastTouchY;
      if (this.finishBackSwipe(this.featureTouchStartX, this.featureTouchStartY, endX, endY)) {
        this.resetFeatureGesture();
        return;
      }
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
      this.panelTouchStartX = touch.clientX;
      this.panelTouchStartY = touch.clientY;
      this.panelTouchStartTime = Date.now();
      this.panelDragDistance = 0;
      this.lastPanelDragUpdate = 0;
      this.panelScrollStartTop = Number(this.contentScrollTop || 0);
      // Expanded content must remain a native scroll until it reaches the top
      // and the user deliberately pulls downward. Do not update component
      // state on every ordinary reading gesture.
      if (!this.data.isExpanded) {
        this.setData({ isReadingDragging: true, readingDragStyle: '' });
      }
    },

    handleTouchMove(e) {
      const touch = e.touches && e.touches[0];
      if (!touch || this.panelTouchStartY === undefined) return;
      this.panelLastTouchX = touch.clientX;
      this.panelLastTouchY = touch.clientY;
      if (this.updateBackSwipe(this.panelTouchStartX, this.panelTouchStartY, touch.clientX, touch.clientY)) return;

      const now = Date.now();
      if (now - (this.lastPanelDragUpdate || 0) < 14) return;
      this.lastPanelDragUpdate = now;

      const deltaY = touch.clientY - this.panelTouchStartY;
      let distance = 0;
      let style = '';

      if (!this.data.isExpanded && deltaY < 0) {
        distance = Math.min(-deltaY, 560);
        style = `transform: translate3d(0, calc(75% - ${distance}px), 0);`;
      } else if (this.data.isExpanded) {
        const desiredScrollTop = this.panelScrollStartTop - deltaY;
        if (desiredScrollTop > 0 || deltaY < 0) {
          this.panelDragDistance = 0;
          this.setData({
            contentScrollTopValue: Math.max(0, desiredScrollTop),
            readingDragStyle: ''
          });
          return;
        }

        // The content has reached its own top. Only the remaining downward
        // distance moves the reading panel; the gesture never reaches swiper.
        distance = Math.min(Math.max(0, -desiredScrollTop), 560);
        style = `transform: translate3d(0, ${distance}px, 0);`;
        if (!this.data.isReadingDragging) this.setData({ isReadingDragging: true });
      }

      this.panelDragDistance = distance;
      this.setData({ readingDragStyle: style });
    },

    handleTouchEnd(e) {
      const touch = e.changedTouches && e.changedTouches[0];
      if (this.panelTouchStartY === undefined) return;
      const endY = touch ? touch.clientY : this.panelLastTouchY;
      const endX = touch ? touch.clientX : this.panelLastTouchX;
      if (this.finishBackSwipe(this.panelTouchStartX, this.panelTouchStartY, endX, endY)) {
        this.resetPanelGesture();
        return;
      }
      const dist = typeof endY === 'number' ? this.panelTouchStartY - endY : 0;
      const elapsed = Math.max(1, Date.now() - this.panelTouchStartTime);
      const velocity = Math.abs(dist) / elapsed;
      const dragDistance = Math.max(Math.abs(dist), this.panelDragDistance || 0);
      const shouldMove = dragDistance >= 110 || (dragDistance >= 48 && velocity >= 0.42);

      if (this.data.isExpanded && !this.data.isReadingDragging) {
        this.panelTouchStartY = undefined;
        this.panelTouchStartTime = undefined;
        this.panelDragDistance = 0;
        this.lastPanelDragUpdate = 0;
        this.panelScrollStartTop = 0;
        this.panelLastTouchY = undefined;
        return;
      }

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
      this.panelScrollStartTop = 0;
      this.panelLastTouchY = undefined;
    },
    
    onContentScroll(e) {
        const detail = e.detail || {};
        this.contentScrollTop = Number(detail.scrollTop || 0);
        const scrollHeight = Number(detail.scrollHeight || 0);
        if (this.contentViewportHeight) {
          this.updateScrollbar(this.contentScrollTop, scrollHeight, this.contentViewportHeight);
          return;
        }
        this.createSelectorQuery().select('.content-scroll').boundingClientRect(rect => {
          if (!rect || !rect.height) return;
          this.contentViewportHeight = Number(rect.height);
          this.updateScrollbar(this.contentScrollTop, scrollHeight, this.contentViewportHeight);
        }).exec();
    },

    updateScrollbar(scrollTop, scrollHeight, viewportHeight) {
      if (!scrollHeight || !viewportHeight) return;
      const thumbHeight = Math.max(14, Math.min(100, viewportHeight / scrollHeight * 100));
      const maxScroll = Math.max(1, scrollHeight - viewportHeight);
      const thumbTop = Math.max(0, Math.min(100 - thumbHeight, scrollTop / maxScroll * (100 - thumbHeight)));
      this.setData({
        scrollThumbHeight: Number(thumbHeight.toFixed(2)),
        scrollThumbTop: Number(thumbTop.toFixed(2))
      });
    },

    onContainerTouchStart(e) {
      const touch = e.touches && e.touches[0];
      if (!touch) return;
      this.containerTouchStartX = touch.clientX;
      this.containerTouchStartY = touch.clientY;
    },

    onContainerTouchMove(e) {
      const touch = e.touches && e.touches[0];
      if (!touch || this.containerTouchStartX === undefined) return;
      this.containerLastTouchX = touch.clientX;
      this.containerLastTouchY = touch.clientY;
      this.updateBackSwipe(this.containerTouchStartX, this.containerTouchStartY, touch.clientX, touch.clientY);
    },

    onContainerTouchEnd(e) {
      const touch = e.changedTouches && e.changedTouches[0];
      if (this.containerTouchStartY === undefined) return;
      const endX = touch ? touch.clientX : this.containerLastTouchX;
      const endY = touch ? touch.clientY : this.containerLastTouchY;
      this.finishBackSwipe(this.containerTouchStartX, this.containerTouchStartY, endX, endY);
      this.containerTouchStartX = undefined;
      this.containerTouchStartY = undefined;
    },

    isBackSwipe(startX, startY, endX, endY) {
      if (![startX, startY, endX, endY].every(value => typeof value === 'number')) return false;
      const deltaX = endX - startX;
      const deltaY = endY - startY;
      return deltaX >= 80 && Math.abs(deltaX) >= Math.abs(deltaY) * 1.25;
    },

    updateBackSwipe(startX, startY, currentX, currentY) {
      if (![startX, startY, currentX, currentY].every(value => typeof value === 'number')) return false;
      const deltaX = currentX - startX;
      const deltaY = currentY - startY;
      if (deltaX < 10 || Math.abs(deltaX) < Math.abs(deltaY) * 1.1) return false;
      const distance = Math.min(deltaX, 520);
      const progress = Math.min(1, distance / 360);
      this.setData({
        isBackSwiping: true,
        backSwipeStyle: `transform: translate3d(${distance}px, 0, 0); border-radius: ${Math.round(progress * 34)}rpx; box-shadow: -24rpx 0 60rpx rgba(0, 0, 0, ${0.16 + progress * 0.34});`
      });
      return true;
    },

    finishBackSwipe(startX, startY, endX, endY) {
      if (!this.data.isBackSwiping && !this.isBackSwipe(startX, startY, endX, endY)) return false;
      if (this.isBackSwipe(startX, startY, endX, endY)) {
        this.setData({
          isBackSwiping: true,
          backSwipeStyle: 'transition: transform 220ms cubic-bezier(0.2, 0, 0, 1), opacity 180ms ease; transform: translate3d(105vw, 0, 0); opacity: 0.96; border-radius: 34rpx;'
        });
        setTimeout(() => this.triggerEvent('backhome'), 210);
      } else {
        this.setData({
          backSwipeStyle: 'transition: transform 260ms cubic-bezier(0.2, 0, 0, 1), border-radius 260ms ease; transform: translate3d(0, 0, 0); border-radius: 0;'
        });
        setTimeout(() => this.setData({ isBackSwiping: false, backSwipeStyle: '' }), 270);
      }
      return true;
    },

    resetFeatureGesture() {
      this.featureTouchStartX = undefined;
      this.featureTouchStartY = undefined;
      this.featureTouchStartTime = undefined;
      this.featureDragDistance = 0;
      this.featureLastTouchX = undefined;
      this.featureLastTouchY = undefined;
      this.lastFeatureDragUpdate = 0;
      this.setData({ isFeatureDragging: false, featureDragStyle: '', panelDragStyle: '' });
    },

    resetPanelGesture() {
      this.panelTouchStartX = undefined;
      this.panelTouchStartY = undefined;
      this.panelTouchStartTime = undefined;
      this.panelLastTouchX = undefined;
      this.panelLastTouchY = undefined;
      this.panelDragDistance = 0;
      this.panelScrollStartTop = 0;
      this.lastPanelDragUpdate = 0;
      this.setData({ isReadingDragging: false, readingDragStyle: '' });
    },

    clearError() {
      this.setData({ errorMsg: null });
    }
  }
});
