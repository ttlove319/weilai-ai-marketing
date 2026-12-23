const api = require('../../api/api.js');
const { resolveAssetUrl } = require('../../utils/url.js');

const ARTICLES = [
  { id: '1', title: 'AGI 倒计时：GPT-5 预览版发布的深度解读', author: 'TechCrunch' },
  { id: '2', title: '全球气候峰会达成新共识', author: 'BBC News' },
  { id: '3', title: 'Neural Sync 4.2 版本更新日志', author: '官方团队' },
  { id: '4', title: '社区创作者激励计划启动', author: '运营中心' }
];

Page({
  data: {
    stats: {
      todayRead: 15,
      totalCreated: 3,
      rank: 'NO.128',
      level: 'S'
    },
    activeIndex: 0,
    showLogin: false,
    isLoggedIn: false,
    isLoading: true,
    userInfo: null,
    avatarLoadFailed: false,
    showProfileEditor: false,
    profileNickname: '',
    profileAvatar: '',
    profileSaving: false,
    recentHistory: [],
    myArticles: [],
    auditStats: { pending: 0, rejected: 0 },
    managementAccess: {},
    touchStart: null,
    
    allCards: [
        { id: 'recent_history', adminOnly: false }, 
        { id: 'gallery_create', adminOnly: true },
        { id: 'post_mgmt', adminOnly: true },       
        { id: 'service_center', adminOnly: false }, 
        { id: 'data_insight', adminOnly: true },    
        { id: 'member_mgmt', adminOnly: true },     
        { id: 'post_audit', adminOnly: true },      
    ],
    activeCardIds: [],
    
    dailyItems: [
        { name: '我的分享', icon: '🔗', color: 'text-white' },
        { name: '我的收藏', icon: '❤️', color: 'text-white' },
        { name: '系统通知', icon: '🔔', color: 'text-white' },
        { name: '退出登录', icon: '🚪', color: 'text-white-60' },
    ],
    adminItems: [
        { name: '会员列表', icon: '👥', color: 'text-blue' },
        { name: '权限管理', icon: '🛡️', color: 'text-red' },
        { name: '黑名单', icon: '🚫', color: 'text-gray' },
        { name: '操作日志', icon: '📝', color: 'text-yellow' },
    ],
    auditItems: [
        { name: '待审核', icon: '📋', color: 'text-orange', count: 0 },
        { name: '已驳回', icon: '❌', color: 'text-red', count: 0 },
        { name: '举报处理', icon: '⚖️', color: 'text-purple', count: 0 },
        { name: '审核记录', icon: '🕒', color: 'text-blue' },
    ]
  },

  onLoad() {
    // Calculate safe area for header based on menu button (capsule) position
    let paddingTop = 88; // Default fallback
    try {
        const menuButton = wx.getMenuButtonBoundingClientRect();
        if (menuButton) {
            // Set padding to be below the capsule button with some breathing room
            paddingTop = menuButton.bottom + 4;
        }
    } catch (e) {
        console.warn('Failed to get menu button info', e);
        // Fallback to system info if capsule info fails
        const sys = wx.getSystemInfoSync();
        paddingTop = (sys.statusBarHeight || 20) + 44 + 4;
    }
    this.setData({ paddingTop });

    this.fetchUserProfile();
    const history = wx.getStorageSync('recent_history') || ARTICLES.slice(0, 10);
    this.setData({ recentHistory: history });
  },

  handleSettings() {
      wx.showActionSheet({
          itemList: ['清除缓存', '关于我们', '退出登录'],
          success: (res) => {
              if (res.tapIndex === 0) {
                  wx.clearStorageSync();
                  wx.showToast({ title: '缓存已清除', icon: 'success' });
              } else if (res.tapIndex === 1) {
                  wx.showModal({
                      title: '关于 Neural Sync',
                      content: '版本: v4.2.0\n致力于提供最前沿的 AI 资讯与工具。',
                      showCancel: false
                  });
              } else if (res.tapIndex === 2) {
                  this.handleLogout();
              }
          }
      });
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
    if (this.data.isLoggedIn) {
        this.fetchUserProfile(); 
    }
  },

  async fetchUserProfile() {
      this.setData({ isLoading: true });
      try {
          const token = wx.getStorageSync('app_token');
          if (!token) {
              const activeCardIds = this.data.allCards
                .filter(c => !c.adminOnly)
                .map(c => c.id);
              
              this.setData({ 
                  isLoggedIn: false, 
                  userInfo: null,
                  avatarLoadFailed: false,
                  activeCardIds,
                  managementAccess: {},
                  activeIndex: 0,
                  myArticles: [],
                  isLoading: false
              });
              return;
          }

          const data = await api.getMe();
          if (data && data.user) {
              const normalizedUser = {
                  ...data.user,
                  avatar: data.user.avatar ? resolveAssetUrl(data.user.avatar) : ''
              };
              const allowedManagementCards = Array.isArray(data.access && data.access.managementCards)
                ? data.access.managementCards
                : [];
              const allowedSet = new Set(allowedManagementCards);
              const activeCardIds = this.data.allCards
                .filter(c => !c.adminOnly || allowedSet.has(c.id))
                .map(c => c.id);
              const managementAccess = allowedManagementCards.reduce((result, id) => {
                result[id] = true;
                return result;
              }, {});

              this.setData({ 
                  isLoggedIn: true, 
                  userInfo: normalizedUser,
                  avatarLoadFailed: false,
                  stats: { ...this.data.stats, ...data.stats },
                  activeCardIds,
                  managementAccess,
                  activeIndex: Math.min(this.data.activeIndex, Math.max(0, activeCardIds.length - 1)),
                  'auditItems[0].count': 0,
                  'auditItems[1].count': 0
              });

              const posts = await api.getUserPosts();
              this.setData({ myArticles: posts });

          } else {
              const activeCardIds = this.data.allCards
                .filter(c => !c.adminOnly)
                .map(c => c.id);
              
              this.setData({ 
                  isLoggedIn: false, 
                  userInfo: null,
                  avatarLoadFailed: false,
                  activeCardIds,
                  managementAccess: {},
                  activeIndex: 0,
                  myArticles: []
              });
          }
      } catch (e) {
          console.error(e);
          // Fallback if API fails
          const activeCardIds = this.data.allCards
            .filter(c => !c.adminOnly)
            .map(c => c.id);
          this.setData({ 
             isLoggedIn: false,
             userInfo: null,
             avatarLoadFailed: false,
             activeCardIds,
             managementAccess: {},
             activeIndex: 0,
             myArticles: []
          });
      } finally {
          this.setData({ isLoading: false });
      }
  },

  handleWechatLogin() {
      wx.login({
          success: async (loginRes) => {
              if (!loginRes.code) {
                  wx.showToast({ title: '未获取到登录凭证', icon: 'none' });
                  return;
              }
              try {
                  this.setData({ isLoading: true });
                  const result = await api.wechatLogin(loginRes.code, null);
                  if (!result.token) throw new Error('登录失败');
                  wx.setStorageSync('app_token', result.token);
                  await this.fetchUserProfile();
                  const user = this.data.userInfo || result.user || {};
                  const needsProfile = !user.nickname || user.nickname === '微信用户' || !user.avatar;
                  this.setData({
                      showProfileEditor: needsProfile,
                      profileNickname: user.nickname === '微信用户' ? '' : (user.nickname || ''),
                      profileAvatar: user.avatar || ''
                  });
                  wx.showToast({ title: '登录成功', icon: 'success' });
              } catch (e) {
                  console.error(e);
                  wx.showToast({ title: e.message || '登录异常', icon: 'none' });
              } finally {
                  this.setData({ isLoading: false });
              }
          },
          fail: () => wx.showToast({ title: '微信登录失败', icon: 'none' })
      });
  },

  handleLogin() {
      if (this.data.isLoggedIn) return;
      this.handleWechatLogin();
  },

  openProfileEditor() {
      if (!this.data.isLoggedIn) return;
      const user = this.data.userInfo || {};
      this.setData({
          showProfileEditor: true,
          profileNickname: user.nickname === '微信用户' ? '' : (user.nickname || ''),
          profileAvatar: user.avatar || ''
      });
  },

  closeProfileEditor() {
      if (this.data.profileSaving) return;
      this.setData({ showProfileEditor: false });
  },

  stopPropagation() {},

  onChooseAvatar(e) {
      const avatarUrl = e.detail && e.detail.avatarUrl;
      if (avatarUrl) this.setData({ profileAvatar: avatarUrl });
  },

  onProfileNicknameInput(e) {
      this.setData({ profileNickname: e.detail.value });
  },

  async saveWechatProfile() {
      const nickname = String(this.data.profileNickname || '').trim();
      if (!nickname) {
          wx.showToast({ title: '请填写微信昵称', icon: 'none' });
          return;
      }
      this.setData({ profileSaving: true });
      try {
          let avatar = this.data.profileAvatar || '';
          if (avatar && !/^https?:\/\//i.test(avatar) && !avatar.startsWith('/api/')) {
              const uploaded = await api.uploadFile(avatar);
              if (!uploaded || !uploaded.url) throw new Error('头像上传失败');
              avatar = uploaded.url;
          }
          await api.updateMe({ nickname, avatar });
          this.setData({ showProfileEditor: false, avatarLoadFailed: false });
          await this.fetchUserProfile();
          wx.showToast({ title: '资料已保存', icon: 'success' });
      } catch (e) {
          console.error(e);
          wx.showToast({ title: e.message || '保存失败', icon: 'none' });
      } finally {
          this.setData({ profileSaving: false });
      }
  },

  handleLogout() {
      api.appLogout();
      this.setData({ isLoggedIn: false, userInfo: null, avatarLoadFailed: false });
      wx.showToast({ title: '已退出登录', icon: 'none' });
      this.fetchUserProfile();
  },

  onAvatarError() {
      this.setData({ avatarLoadFailed: true });
  },

  onTouchStart(e) {
      this.setData({ touchStart: e.touches[0].clientX });
  },

  onTouchEnd(e) {
      if (this.data.touchStart === null) return;
      const touchEnd = e.changedTouches[0].clientX;
      const diff = this.data.touchStart - touchEnd;
      const total = this.data.activeCardIds.length;

      if (diff > 50) {
          this.setData({ activeIndex: (this.data.activeIndex + 1) % total });
      } else if (diff < -50) {
          this.setData({ activeIndex: (this.data.activeIndex - 1 + total) % total });
      }
      this.setData({ touchStart: null });
  },

  setActiveIndex(e) {
      const index = e.currentTarget.dataset.index;
      this.setData({ activeIndex: index });
  },

  handleServiceClick(e) {
      const name = e.currentTarget.dataset.name;
      if (name === '退出登录') {
          this.handleLogout();
      } else if (name === '我的收藏') {
          wx.navigateTo({ url: '/pages/articles/index?filter=favorites' });
      } else if (name === '我的分享') {
          wx.navigateTo({ url: '/pages/articles/index?filter=shares' });
      } else {
          wx.showToast({ title: name, icon: 'none' });
      }
  },

  handleCreatePost() {
      if (!this.data.managementAccess.post_mgmt) {
          wx.showToast({ title: '无管理权限', icon: 'none' });
          return;
      }
      wx.navigateTo({
          url: '/pages/editor/index'
      });
  },

  handleCreateGallery() {
      if (!this.data.managementAccess.gallery_create) {
          wx.showToast({ title: '无发布权限', icon: 'none' });
          return;
      }
      wx.navigateTo({ url: '/pages/gallery-editor/index' });
  },

  onArticleTap(e) {
      const article = e.currentTarget.dataset.article;
      wx.navigateTo({ url: `/pages/post/index?id=${article.id}` });
  }
});
