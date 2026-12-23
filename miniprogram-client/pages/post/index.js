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
    isChatOverlayOpen: false
  },

  onLoad(options) {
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
      this.setData({ currentSwiperIndex: current });
      
      this.preloadAround(current);
      
      // Update global index so if they go back and come in again? 
      // Maybe not needed but good for consistency
      const app = getApp();
      app.globalData.currentArticleIndex = current;
  },

  handleChatOverlayChange(e) {
    this.setData({ isChatOverlayOpen: Boolean(e.detail && e.detail.open) });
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
        
        // Process cover
        let cover = '/assets/placeholder.png';
        const rawCover = rawArticle.miniProgramImage || rawArticle.coverImage || rawArticle.cover || rawArticle.image;
        if (rawCover) {
            let cleanCover = rawCover.replace(/^"|"$/g, '');
            if (cleanCover.includes('%22')) cleanCover = cleanCover.replace(/%22/g, '');
            if (cleanCover.startsWith('http')) cover = cleanCover;
            else cover = resolveAssetUrl(cleanCover);
        }
        const remoteCover = cover;
        cover = await cacheRemoteImage(cover);

        const rawDate = rawArticle.publishedAt || rawArticle.createdAt || rawArticle.date || '';
        const articleData = {
            id: rawArticle.id,
            title: rawArticle.title || '无标题',
            author: rawArticle.source || rawArticle.crawltask?.name || '未来已来',
            views: rawArticle.views || 0,
            content: rawArticle.content || rawArticle.description || rawArticle.summary || '',
            cover: cover,
            remoteCover: remoteCover,
            date: rawDate ? String(rawDate).slice(0, 10) : '',
            summary: rawArticle.summary || rawArticle.description,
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

  goBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    if (pages.length > 1) {
      wx.navigateBack({
        delta: 1,
        fail: () => wx.switchTab({ url: '/pages/home/index' })
      });
      return;
    }
    // A detail page opened from a share card is the first page in the stack,
    // so navigateBack has nowhere to go. Return to the mini-program home tab.
    wx.switchTab({ url: '/pages/home/index' });
  }
});
