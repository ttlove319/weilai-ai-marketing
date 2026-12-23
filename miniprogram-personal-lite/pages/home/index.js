const api = require('../../api/api');
const { resolveAssetUrl, cacheRemoteImage } = require('../../utils/url');

// 首页分享图可在这里单独替换。留空时自动使用第一条内容的横版 PC 配图。
// 支持小程序包内路径（如 /assets/share-home.png）或已配置业务域名下的 HTTPS 图片。
const HOME_SHARE_IMAGE = '';

Page({
  data: {
    siteLogo: '',
    siteTitle: 'Neural Sync',
    heroTitle: '你好未来',
    heroSubtitle: 'v4.2.0-STABLE',
    
    isSearchExpanded: false,
    searchInputValue: '',
    isSearchFocus: false,
    
    articles: [],
    leftArticles: [],
    rightArticles: [],
    page: 1,
    loading: false,
    hasMore: true,
    isError: false,
    errorMessage: '',
    
    heroOpacity: 1,
    heroScale: 1,
    heroTranslate: 0
  },

  onLoad() {
    this.enableNativeShareMenu();
    // Get status bar height
    let statusBarHeight = 20;
    try {
      if (wx.getWindowInfo) {
        const info = wx.getWindowInfo();
        statusBarHeight = info.statusBarHeight;
      } else if (wx.getSystemInfoSync) {
        const info = wx.getSystemInfoSync();
        statusBarHeight = info.statusBarHeight;
      }
    } catch (e) {
      console.warn('Failed to get system info', e);
    }
    this.setData({ statusBarHeight });

    // Calculate navigation bar right margin to avoid collision with menu capsule
    try {
        const menuButton = wx.getMenuButtonBoundingClientRect();
        const systemInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        // Calculate the gap required on the right: screen width - capsule left position + buffer
        const navRightMargin = systemInfo.screenWidth - menuButton.left + 10;
        this.setData({
          navRightMargin,
          menuButtonHeight: menuButton.height || 32,
          menuButtonOffsetTop: Math.max(0, menuButton.top - statusBarHeight),
          collapsedSearchStyle: `height:${menuButton.height || 32}px;width:${menuButton.height || 32}px;border-radius:${(menuButton.height || 32) / 2}px;`,
          expandedSearchStyle: `height:${menuButton.height || 32}px;border-radius:${(menuButton.height || 32) / 2}px;`
        });
    } catch (e) {
        console.warn('Failed to get menu button info', e);
        this.setData({
          navRightMargin: 100,
          menuButtonHeight: 32,
          menuButtonOffsetTop: 4,
          collapsedSearchStyle: 'height:32px;width:32px;border-radius:16px;',
          expandedSearchStyle: 'height:32px;border-radius:16px;'
        }); // Fallback
    }

    this.fetchMetadata();
    this.fetchArticles(1);
  },

  onShow() {
    this.enableNativeShareMenu();
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },

  onReady() {
    this.enableNativeShareMenu();
  },

  enableNativeShareMenu() {
    if (!wx.showShareMenu) return;
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline'],
      fail: () => wx.showShareMenu({ withShareTicket: true })
    });
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading && !this.data.isError) {
      this.setData({ page: this.data.page + 1 });
      this.fetchArticles(this.data.page);
    }
  },

  onPullDownRefresh() {
    this.setData({ page: 1, articles: [], leftArticles: [], rightArticles: [], hasMore: true });
    const p = this.fetchArticles(1);
    if (p && typeof p.then === 'function') {
      p.then(() => {
        wx.stopPullDownRefresh();
      }).catch(() => {
        wx.stopPullDownRefresh();
      });
    } else {
      wx.stopPullDownRefresh();
    }
  },

  async fetchMetadata() {
    try {
      const content = await api.getContent();
      if (content && content.hero) {
        this.setData({
          heroTitle: content.hero.title || this.data.heroTitle,
          heroSubtitle: content.hero.subtitle || this.data.heroSubtitle
        });
      }
      const settings = await api.getSettings();
      if (settings) {
        // Ensure we have a valid logo path
        let logoPath = settings.logo;
        if (!logoPath || logoPath.trim() === '') {
            logoPath = '/assets/icons/home-active.png';
        } else if (logoPath.startsWith('http') === false) {
             // If it's a relative path from backend (like /uploads/...), prepend domain
             // But if it's already a local asset path, keep it.
             // Assuming backend returns /uploads/... for user uploaded content
             if (!logoPath.startsWith('/assets/')) {
                 logoPath = resolveAssetUrl(logoPath);
             }
        }
        
        this.setData({
          siteLogo: logoPath,
          siteTitle: settings.siteName || this.data.siteTitle
        });
      } else {
         // Fallback if settings fail
         this.setData({ siteLogo: '/assets/icons/home-active.png' });
      }
    } catch (e) {
      console.error(e);
      this.setData({ siteLogo: '/assets/icons/home-active.png' });
    }
  },

  async fetchArticles(pageNum) {
    if (this.data.loading) return;
    this.setData({ loading: true, isError: false, errorMessage: '' });

    try {
      const pageSize = 10;
      const stories = await api.getGalleryStories(true);
      const keyword = String(this.data.searchInputValue || '').trim().toLowerCase();
      const filteredStories = (Array.isArray(stories) ? stories : []).filter(item => {
        if (!keyword) return true;
        return [item.title, item.description, item.content]
          .some(value => String(value || '').toLowerCase().includes(keyword));
      });
      const start = (pageNum - 1) * pageSize;
      const pageStories = filteredStories.slice(start, start + pageSize);
      
      const mappedHot = pageStories.map((item, index) => {
        let cover = '/assets/placeholder.png';
        const rawCover = item.miniProgramImage || item.image;
        const rawShareCover = item.image || item.miniProgramImage;
        
        if (rawCover && rawCover !== 'null' && rawCover !== 'undefined') {
            let cleanCover = rawCover.replace(/^"|"$/g, '');
            if (cleanCover.includes('%22')) {
                cleanCover = cleanCover.replace(/%22/g, '');
            }
            if (cleanCover && cleanCover.trim() !== '') {
                if (cleanCover.startsWith('http')) {
                    cover = cleanCover;
                } else {
                    cover = resolveAssetUrl(cleanCover);
                }
            }
        }
        
        return {
          id: `gallery-${item.id}`,
          // Use index to help identify which item had an error
          listIndex: index + (this.data.articles.length), 
          title: item.title || '未命名',
          author: '服务与案例',
          views: Number(item.views || 0),
          cover: cover,
          shareCover: rawShareCover ? resolveAssetUrl(String(rawShareCover).replace(/^"|"$/g, '')) : '',
          category: 'gallery',
          date: item.createdAt,
          isPinned: !!item.isPinned
        };
      });

      if (mappedHot.length === 0) {
        if (pageNum === 1) {
           this.setData({ articles: [], leftArticles: [], rightArticles: [] });
        }
        this.setData({ hasMore: false });
      } else {
        let newArticles = pageNum === 1 ? mappedHot : [...this.data.articles, ...mappedHot];
        // Filter duplicates
        const seen = new Set();
        newArticles = newArticles.filter(el => {
            const duplicate = seen.has(el.id);
            seen.add(el.id);
            return !duplicate;
        });

        const columns = this.buildMasonryColumns(newArticles);
        this.setData({
          articles: newArticles,
          leftArticles: columns.left,
          rightArticles: columns.right,
          hasMore: start + pageStories.length < filteredStories.length
        });
        this.cacheArticleCovers(newArticles);
      }
    } catch (e) {
      console.error(e);
      const detail = wx.getStorageSync('last_network_error') || {};
      const baseMessage = detail.message || e.message || '网络请求失败';
      const runtimeAppId = getApp().globalData.runtimeAppId || 'unknown-appid';
      const message = [`AppID: ${runtimeAppId}`, baseMessage, detail.url].filter(Boolean).join('\n');
      this.setData({ isError: true, errorMessage: message });
      wx.showToast({ title: baseMessage.slice(0, 28), icon: 'none', duration: 5000 });
    } finally {
      this.setData({ loading: false });
    }
  },

  buildMasonryColumns(articles) {
    return articles.reduce((columns, article, index) => {
      columns[index % 2 === 0 ? 'left' : 'right'].push(article);
      return columns;
    }, { left: [], right: [] });
  },

  async cacheArticleCovers(articles) {
    const cachedArticles = await Promise.all(articles.map(async article => {
      if (!article.cover || !/^https?:\/\//i.test(article.cover)) return article;
      const localCover = await cacheRemoteImage(article.cover);
      return localCover && localCover !== article.cover
        ? { ...article, cover: localCover, remoteCover: article.cover }
        : article;
    }));

    // Ignore an obsolete download batch after a refresh or a new search.
    const currentIds = this.data.articles.map(item => item.id).join('|');
    const cachedIds = cachedArticles.map(item => item.id).join('|');
    if (currentIds !== cachedIds) return;

    const columns = this.buildMasonryColumns(cachedArticles);
    this.setData({
      articles: cachedArticles,
      leftArticles: columns.left,
      rightArticles: columns.right
    });
  },

  onToggleSearch() {
    if (this.data.isSearchExpanded) {
      // Submit search
      this.onSearchConfirm();
    } else {
      this.setData({ isSearchExpanded: true, isSearchFocus: true });
    }
  },

  onCloseSearch() {
    this.setData({ 
      isSearchExpanded: false, 
      isSearchFocus: false,
      searchInputValue: '',
      page: 1,
      articles: [],
      leftArticles: [],
      rightArticles: [],
      hasMore: true
    });
    this.fetchArticles(1);
  },

  onSearchInput(e) {
    this.setData({ searchInputValue: e.detail.value });
  },

  onSearchConfirm() {
    this.setData({ page: 1, articles: [], leftArticles: [], rightArticles: [], hasMore: true });
    this.fetchArticles(1);
  },

  onRetry() {
    this.fetchArticles(this.data.page);
  },

  navigateToArticles() {
    wx.navigateTo({ url: '/pages/articles/index' });
  },
  
  onArticleSelect(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      const app = getApp();
      app.globalData.currentArticleList = this.data.articles.map(article => article.id);
      app.globalData.currentArticleIndex = this.data.articles.findIndex(article => article.id === id);
      wx.navigateTo({
        url: `/pages/post/index?id=${id}&type=gallery`
      });
    }
  },

  onImageError(e) {
      // Find the item by ID because 'index' in wx:for might be unreliable with filtering/paging
      const id = e.currentTarget.dataset.id;
      if (!id) return;
      
      const { articles } = this.data;
      const index = articles.findIndex(item => item.id === id);
      
      if (index !== -1) {
          // Avoid infinite loop if placeholder itself fails (though unlikely for local asset)
          if (articles[index].cover === '/assets/placeholder.png') return;

          // A local cache path can expire. Retry its original network URL once.
          if (articles[index].remoteCover) {
            const nextArticles = articles.map((article, articleIndex) => (
              articleIndex === index
                ? { ...article, cover: article.remoteCover, remoteCover: '' }
                : article
            ));
            const columns = this.buildMasonryColumns(nextArticles);
            this.setData({ articles: nextArticles, leftArticles: columns.left, rightArticles: columns.right });
            return;
          }
          
          const nextArticles = articles.map((article, articleIndex) => (
            articleIndex === index ? { ...article, cover: '/assets/placeholder.png' } : article
          ));
          const columns = this.buildMasonryColumns(nextArticles);
          this.setData({
            articles: nextArticles,
            leftArticles: columns.left,
            rightArticles: columns.right
          });
      }
  },

  onShareAppMessage() {
    return {
      title: this.data.heroTitle || this.data.siteTitle || '未来已来',
      path: '/pages/home/index',
      imageUrl: HOME_SHARE_IMAGE || (this.data.articles[0] && (this.data.articles[0].shareCover || this.data.articles[0].remoteCover || this.data.articles[0].cover))
    };
  },

  onShareTimeline() {
    return {
      title: this.data.heroTitle || this.data.siteTitle || '未来已来',
      query: '',
      imageUrl: HOME_SHARE_IMAGE || (this.data.articles[0] && (this.data.articles[0].shareCover || this.data.articles[0].remoteCover || this.data.articles[0].cover))
    };
  }
});
