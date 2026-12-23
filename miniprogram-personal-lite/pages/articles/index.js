const api = require('../../api/api.js');
const { resolveAssetUrl } = require('../../utils/url');

const CATEGORIES = [
  { id: 'hot', name: '热点' },
  { id: 'updates', name: '动态' },
  { id: 'thoughts', name: '畅想' }
];

Page({
  data: {
    articles: [],
    loading: true,
    categories: CATEGORIES,
    selectedMainCat: CATEGORIES[0],
    selectedTag: '',
    tags: [],
    isSearchExpanded: false,
    searchInputValue: '',
    activeQuery: '',
    refreshKey: 0,
    errorMessage: '',
    isMenuCollapsed: false
  },

  onLoad(options) {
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
        const menuButtonHeight = menuButton.height || 32;
        this.setData({
          navRightMargin,
          menuButtonHeight,
          collapsedSearchStyle: `height:${menuButtonHeight}px;width:${menuButtonHeight}px;border-radius:${menuButtonHeight / 2}px;`,
          expandedSearchStyle: `height:${menuButtonHeight}px;border-radius:${menuButtonHeight / 2}px;`
        });
    } catch (e) {
        console.warn('Failed to get menu button info', e);
        this.setData({
          navRightMargin: 100,
          menuButtonHeight: 32,
          collapsedSearchStyle: 'height:32px;width:32px;border-radius:16px;',
          expandedSearchStyle: 'height:32px;border-radius:16px;'
        }); // Fallback
    }

    this.fetchTags();
    this.fetchData();
  },

  onShow() {
    this.enableNativeShareMenu();
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      // 文章列表页已从底部菜单隐藏，避免误高亮其他菜单。
      this.getTabBar().setData({ selected: -1 });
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

  onPageScroll(e) {
    const scrollTop = Number(e.scrollTop || 0);
    const shouldCollapse = this.data.isMenuCollapsed ? scrollTop > 16 : scrollTop > 56;
    if (shouldCollapse !== this.data.isMenuCollapsed) {
      this.setData({ isMenuCollapsed: shouldCollapse });
    }
  },

  async fetchTags() {
    try {
      const tags = await api.getHotTags();
      this.setData({ tags });
    } catch (e) {
      console.error(e);
    }
  },

  async fetchData() {
    this.setData({ loading: true, errorMessage: '' });
    const { selectedMainCat, selectedTag, activeQuery } = this.data;
    
    let data = [];
    try {
      if (selectedMainCat.id === 'updates') {
        data = await api.getUpdates(1, 20, selectedTag, activeQuery);
      } else if (selectedMainCat.id === 'thoughts') {
        data = await api.getThoughts(1, 20, selectedTag, activeQuery);
      } else {
        data = await api.getHotArticles(1, 20, selectedTag, selectedMainCat.id, activeQuery);
      }
    } catch (e) {
      console.error(e);
      const detail = wx.getStorageSync('last_network_error') || {};
      const baseMessage = detail.message || e.message || '网络请求失败';
      const runtimeAppId = getApp().globalData.runtimeAppId || 'unknown-appid';
      const message = [`AppID: ${runtimeAppId}`, baseMessage, detail.url].filter(Boolean).join('\n');
      this.setData({ errorMessage: message });
      wx.showToast({ title: baseMessage.slice(0, 28), icon: 'none', duration: 5000 });
    }

    const mappedArticles = data.map(item => {
        let id = item.id;
        const prefix = selectedMainCat.id === 'updates' ? 'update' : 
                       selectedMainCat.id === 'thoughts' ? 'thought' : 'hot';
        if (item.id && !String(item.id).startsWith(prefix)) {
            id = `${prefix}-${item.id}`;
        }

        let cover = '/assets/placeholder.png';
        const rawCover = item.coverImage || item.cover;
        if (rawCover) {
            let cleanCover = rawCover.replace(/^"|"$/g, '');
            if (cleanCover.includes('%22')) {
                cleanCover = cleanCover.replace(/%22/g, '');
            }
            if (cleanCover.startsWith('http')) {
                cover = cleanCover;
            } else {
                cover = resolveAssetUrl(cleanCover);
            }
        }

        return {
            id: id || Math.random().toString(),
            title: item.title || '无标题',
            author: item.author || '未知作者',
            views: Number(item.views || 0),
            content: item.content || item.summary || '',
            cover: cover,
            category: selectedMainCat.name,
            categoryId: item.categoryId,
            authorAvatar: item.authorAvatar,
            date: item.publishedAt || item.date || item.createdAt,
            summary: item.summary
        };
    });

    this.setData({
        articles: mappedArticles,
        loading: false
    });
  },

  onCategorySelect(e) {
      const catId = e.currentTarget.dataset.id;
      const cat = this.data.categories.find(c => c.id === catId);
      if (cat) {
          this.setData({ selectedMainCat: cat, selectedTag: '' }, () => {
              this.fetchData();
          });
      }
  },

  onTagSelect(e) {
      const tag = e.currentTarget.dataset.tag;
      this.setData({ selectedTag: tag }, () => {
          this.fetchData();
      });
  },

  toggleSearch() {
      if (!this.data.isSearchExpanded) {
          this.setData({ isSearchExpanded: true });
      } else {
          // Submit
          this.setData({ activeQuery: this.data.searchInputValue, selectedTag: '' }, () => {
              this.fetchData();
          });
      }
  },

  closeSearch() {
      this.setData({ isSearchExpanded: false, searchInputValue: '', activeQuery: '' }, () => {
          this.fetchData();
      });
  },

  onSearchInput(e) {
      this.setData({ searchInputValue: e.detail.value });
  },

  onSearchConfirm() {
      this.setData({ activeQuery: this.data.searchInputValue, selectedTag: '' }, () => {
        this.fetchData();
    });
  },

  onArticleTap(e) {
      const article = e.currentTarget.dataset.article;
      
      // Store current list and index in globalData for navigation
      const app = getApp();
      app.globalData.currentArticleList = this.data.articles.map(a => a.id);
      app.globalData.currentArticleIndex = this.data.articles.findIndex(a => a.id === article.id);

      wx.navigateTo({
        url: `/pages/post/index?id=${article.id}`
      });
  },
  
  onPullDownRefresh() {
      this.fetchData().then(() => {
          wx.stopPullDownRefresh();
      });
  },

  getShareTitle() {
      const category = this.data.selectedMainCat && this.data.selectedMainCat.name;
      return category ? `${category}内容 · 未来已来` : '发现精彩内容 · 未来已来';
  },

  onShareAppMessage() {
      return {
          title: this.getShareTitle(),
          path: '/pages/articles/index',
          imageUrl: this.data.articles[0] && this.data.articles[0].cover
      };
  },

  onShareTimeline() {
      return {
          title: this.getShareTitle(),
          query: '',
          imageUrl: this.data.articles[0] && this.data.articles[0].cover
      };
  }
});
