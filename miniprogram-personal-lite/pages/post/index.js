const api = require('../../api/api');
const { resolveAssetUrl, cacheRemoteImage } = require('../../utils/url');
const app = getApp();

Page({
  data: {
    articles: [], // List of articles for swiper
    currentSwiperIndex: 0,
    loading: true,
    statusBarHeight: 20,
    navBackTop: 24,
    isChatOverlayOpen: false,
    isReadingExpanded: false
  },

  onLoad(options) {
    this.enableNativeShareMenu();
    this.loadingIndexes = new Set();
    // Get status bar height
    let statusBarHeight = 20;
    let windowWidth = 375;
    let navBackTop = 24;
    try {
      if (wx.getWindowInfo) {
        const info = wx.getWindowInfo();
        statusBarHeight = info.statusBarHeight;
        windowWidth = info.windowWidth || windowWidth;
      } else if (wx.getSystemInfoSync) {
        const info = wx.getSystemInfoSync();
        statusBarHeight = info.statusBarHeight;
        windowWidth = info.windowWidth || windowWidth;
      }
      const menuButton = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
      const backButtonHeight = windowWidth * 80 / 750;
      navBackTop = menuButton && menuButton.top
        ? menuButton.top + (menuButton.height - backButtonHeight) / 2
        : statusBarHeight + 4;
    } catch (e) { console.warn(e); }
    
    this.setData({ statusBarHeight, navBackTop: Math.max(0, Math.round(navBackTop)) });

    this.initializeSequence(options);
  },

  onShow() {
    this.enableNativeShareMenu();
  },

  onReady() {
    this.enableNativeShareMenu();
  },

  onUnload() {
    if (this.readingUnlockTimer) {
      clearTimeout(this.readingUnlockTimer);
      this.readingUnlockTimer = null;
    }
  },

  enableNativeShareMenu() {
    if (!wx.showShareMenu) return;
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline'],
      fail: () => wx.showShareMenu({ withShareTicket: true })
    });
  },

  async initializeSequence(options = {}) {
    const currentId = String(options.id || '');
    const globalList = Array.isArray(app.globalData.currentArticleList)
      ? app.globalData.currentArticleList.map(String)
      : [];

    if (currentId && globalList.includes(currentId)) {
      this.applySequence(globalList, currentId);
      return;
    }

    try {
      const type = options.type || 'hot';
      let rows = [];
      if (type === 'gallery') rows = await api.getGalleryStories(true);
      else if (type === 'update') rows = await api.getUpdates(1, 20);
      else if (type === 'thought') rows = await api.getThoughts(1, 20);
      else rows = await api.getHotArticles(1, 20);

      const prefix = type === 'gallery' ? 'gallery-' : type === 'update' ? 'update-' : type === 'thought' ? 'thought-' : '';
      const ids = rows
        .map(item => String(item.id || ''))
        .filter(Boolean)
        .map(id => prefix && !id.startsWith(prefix) ? `${prefix}${id}` : id);

      if (currentId && !ids.includes(currentId)) ids.unshift(currentId);
      this.applySequence(ids.length ? ids : [currentId], currentId);
    } catch (error) {
      console.error('Failed to initialize article sequence', error);
      this.applySequence(currentId ? [currentId] : [], currentId);
    }
  },

  applySequence(ids, currentId) {
    const uniqueIds = [...new Set(ids.filter(Boolean).map(String))];
    const currentIndex = Math.max(0, uniqueIds.indexOf(String(currentId)));
    app.globalData.currentArticleList = uniqueIds;
    app.globalData.currentArticleIndex = currentIndex;
    this.setData({
      articles: uniqueIds.map(id => ({ id, loading: true })),
      currentSwiperIndex: currentIndex,
      loading: false
    }, () => this.preloadAround(currentIndex));
  },

  preloadAround(index) {
    this.loadArticleContent(index);
    this.loadArticleContent(index + 1);
    this.loadArticleContent(index - 1);
  },

  onSwiperChange(e) {
      const current = e.detail.current;
      this.setData({ currentSwiperIndex: current, isReadingExpanded: false });
      
      this.preloadAround(current);
      
      // Update global index so if they go back and come in again? 
      // Maybe not needed but good for consistency
      const app = getApp();
      app.globalData.currentArticleIndex = current;
  },

  handleChatOverlayChange(e) {
    this.setData({ isChatOverlayOpen: Boolean(e.detail && e.detail.open) });
  },

  handleReadingChange(e) {
    const expanded = Boolean(e.detail && e.detail.expanded);
    if (this.readingUnlockTimer) {
      clearTimeout(this.readingUnlockTimer);
      this.readingUnlockTimer = null;
    }
    if (expanded) {
      this.setData({ isReadingExpanded: true });
      return;
    }

    // Keep the outer vertical swiper locked until the pull-down gesture and
    // panel transition have both ended. Unlocking on the same touchend lets
    // the swiper consume the gesture tail and makes the cover bounce.
    this.readingUnlockTimer = setTimeout(() => {
      this.setData({ isReadingExpanded: false });
      this.readingUnlockTimer = null;
    }, 520);
  },

  handlePrev(e) {
    // console.log('Page handlePrev', e);
    if (this.data.currentSwiperIndex > 0) {
        const nextIndex = this.data.currentSwiperIndex - 1;
        this.setData({ currentSwiperIndex: nextIndex }, () => this.preloadAround(nextIndex));
    } else {
        wx.showToast({ title: '已经是第一篇了', icon: 'none' });
    }
  },

  handleNext(e) {
    // console.log('Page handleNext', e);
    if (this.data.currentSwiperIndex < this.data.articles.length - 1) {
        const nextIndex = this.data.currentSwiperIndex + 1;
        this.setData({ currentSwiperIndex: nextIndex }, () => this.preloadAround(nextIndex));
    } else {
        wx.showToast({ title: '已经是最后一篇了', icon: 'none' });
    }
  },

  async loadArticleContent(index) {
      if (index < 0 || index >= this.data.articles.length) return;
      
      const target = this.data.articles[index];
      // If already loaded (has title), skip
      if (!target.loading && target.title) return;
      if (this.loadingIndexes.has(index)) return;
      this.loadingIndexes.add(index);

      try {
        const rawArticle = await api.getArticleDetail(target.id); // Assuming type is not critical or inferable
        let realViews = Number(rawArticle.views || 0);
        try {
          const viewResult = await api.recordArticleView(this.getArticleViewPath(target.id, rawArticle));
          realViews = Number(viewResult && viewResult.views || realViews);
        } catch (viewError) {
          console.warn('Failed to record article view', viewError);
        }
        
        // Process cover
        let cover = '/assets/placeholder.png';
        const rawCover = rawArticle.miniProgramImage || rawArticle.coverImage || rawArticle.cover || rawArticle.image;
        const rawShareImage = rawArticle.image || rawArticle.coverImage || rawArticle.cover || rawArticle.miniProgramImage;
        const rawAudioUrl = rawArticle.audioUrl || rawArticle.audio_url || '';
        if (rawCover) {
            let cleanCover = rawCover.replace(/^"|"$/g, '');
            if (cleanCover.includes('%22')) cleanCover = cleanCover.replace(/%22/g, '');
            if (cleanCover.startsWith('http')) cover = cleanCover;
            else cover = resolveAssetUrl(cleanCover);
        }
        const remoteCover = cover;
        cover = await cacheRemoteImage(cover);

        if (!Number.isFinite(realViews) || realViews <= 0) {
          const stableSeed = String(target.id || rawArticle.id || '')
            .split('')
            .reduce((sum, char) => sum + char.charCodeAt(0), 0);
          realViews = 18 + (stableSeed % 83);
        }

        const rawDate = rawArticle.publishedAt || rawArticle.createdAt || rawArticle.date || '';
        const articleData = {
            id: target.id,
            sourceId: rawArticle.id,
            title: rawArticle.title || '无标题',
            author: rawArticle.source || rawArticle.crawltask?.name || '未来已来',
            views: realViews,
            // “动态”详情的完整正文位于 body，content 仅为摘要；
            // 热点文章的完整正文则位于 content，因此按此顺序兼容两类接口。
            content: rawArticle.body || rawArticle.articleContent || rawArticle.content || '',
            cover: cover,
            remoteCover: remoteCover,
            shareImage: rawShareImage ? resolveAssetUrl(String(rawShareImage).replace(/^"|"$/g, '')) : remoteCover,
            audioUrl: rawAudioUrl ? resolveAssetUrl(String(rawAudioUrl).replace(/^"|"$/g, '')) : '',
            date: rawDate ? String(rawDate).slice(0, 10) : '',
            summary: rawArticle.summary || rawArticle.description || (rawArticle.body ? rawArticle.content : ''),
            loading: false
        };

        // Update specific item in array
        const key = `articles[${index}]`;
        this.setData({ [key]: articleData });
      } catch (e) {
          console.error('Failed to load article', index, e);
          const key = `articles[${index}].loading`;
          this.setData({ [key]: false });
      } finally {
          this.loadingIndexes.delete(index);
      }
  },

  getArticleViewPath(articleId, article = {}) {
    const idText = String(articleId || '');
    const separatorIndex = idText.indexOf('-');
    const prefix = separatorIndex > 0 ? idText.slice(0, separatorIndex) : 'hot';
    const rawId = separatorIndex > 0 ? idText.slice(separatorIndex + 1) : idText;
    if (prefix === 'update') return `/updates/${rawId}`;
    if (prefix === 'thought') return `/thoughts/${article.slug || rawId}`;
    if (prefix === 'gallery') return `/gallery/${rawId}`;
    return `/hot/${rawId}`;
  },

  goBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    if (pages.length > 1) {
      wx.navigateBack({
        delta: 1,
        fail: () => wx.reLaunch({ url: '/pages/home/index' })
      });
      return;
    }
    wx.reLaunch({ url: '/pages/home/index' });
  },

  handleBackHome() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    const previous = pages.length > 1 ? pages[pages.length - 2] : null;
    if (previous && previous.route === 'pages/home/index') {
      wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/home/index' }) });
      return;
    }
    wx.reLaunch({ url: '/pages/home/index' });
  },

  getCurrentShareArticle() {
    return this.data.articles[this.data.currentSwiperIndex] || {};
  },

  getCurrentShareQuery() {
    const article = this.getCurrentShareArticle();
    const id = String(article.id || article.sourceId || '');
    let type = 'hot';
    if (id.startsWith('gallery-')) type = 'gallery';
    else if (id.startsWith('update-')) type = 'update';
    else if (id.startsWith('thought-')) type = 'thought';
    return `id=${encodeURIComponent(id)}&type=${type}`;
  },

  onShareAppMessage() {
    const article = this.getCurrentShareArticle();
    return {
      title: article.title || '未来已来',
      path: `/pages/post/index?${this.getCurrentShareQuery()}`,
      imageUrl: article.shareImage || article.remoteCover || article.cover
    };
  },

  onShareTimeline() {
    const article = this.getCurrentShareArticle();
    return {
      title: article.title || '未来已来',
      query: this.getCurrentShareQuery(),
      imageUrl: article.shareImage || article.remoteCover || article.cover
    };
  }
});
