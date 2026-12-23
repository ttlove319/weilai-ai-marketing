const api = require('../../api/api.js');

const FALLBACK_PAGES = [
  {
    id: 'ai-tools',
    slug: 'ai-tools',
    title: 'AI 工具箱',
    description: '提高效率的实用 AI 工具',
    icon: 'fa-toolbox',
    color: 'linear-gradient(135deg, #059669, #0f766e)', 
    subPages: [
      { title: '视频提取', description: '支持主流视频平台无水印视频提取与下载，一键保存高清原画。' },
      { title: '视频转文案', description: '智能提取视频语音内容，自动转换为高质量文案，支持多语言识别与总结。' }
    ]
  },
  {
    id: 'about-platform',
    slug: 'about-platform',
    title: '关于平台',
    description: '探索 AI Explorer 的核心价值与愿景',
    icon: 'fa-rocket',
    color: 'linear-gradient(135deg, #2563eb, #4338ca)', 
    subPages: [
      { title: '智能语音交互系统', description: '集成豆包、DeepSeek等大模型，支持实时语音对话、专业知识库问答及站内指令执行。' },
      { title: '手势隔空交互系统', description: '基于 HandFlow 技术，支持手掌激活、滑动手势翻页、握拳返回等沉浸式交互体验。' },
      { title: '定时文章采集系统', description: '支持多源站点定时采集，设定不同任务执行自动抓取，助力内容快速填充。' },
      { title: '文章自动改写系统', description: 'AI 驱动的内容创作，支持根据链接或标题自动采集、改写并扩写，确保内容原创性。' },
      { title: '标题自动创建文章', description: '输入一个话题即可自动生成高质量文章标题、摘要及详细正文内容。' },
      { title: '智能客服系统', description: '全渠道消息记录，支持 AI 自动回复与人工客服实时介入，带语音播报功能。' },
      { title: '网站访问统计系统', description: '内置精细化统计，包含今日浏览量、来路分析、受访页面等实时数据监控。' },
      { title: 'RBAC 权限管理系统', description: '精细化角色权限访问控制，支持用户、角色及权限编码的灵活配置与安全管理。' },
      { title: '系统一键升级系统', description: '支持在线检查新版本，一键自动化完成系统更新、依赖安装与数据库迁移。' },
      { title: '多端响应式布局', description: '基于 Tailwind CSS 完美适配 PC、平板及移动端，提供一致的视觉与交互体验。' },
      { title: '素材管理中心', description: '统一管理图片、视频、音频等资源，支持分类存储、批量上传与可视化预览。' },
      { title: '各种AI小工具等', description: '内置 AI 图片编辑、视频解析。后续将上线 Markdown 转 Word 等更多实用工具。' }
    ]
  },
  {
    id: 'about-author',
    slug: 'about-author',
    title: '关于作者',
    description: '了解创造者的故事与初衷',
    icon: 'fa-user-astronaut',
    color: 'linear-gradient(135deg, #9333ea, #be185d)', 
    subPages: [
      { title: '头像', description: '/assets/placeholder.png' }, 
      { title: '姓名', description: 'Mr.Dou' },
      { title: '个人简介', description: '我是一名热衷于人工智能和前端开发的工程师。致力于将前沿的 AI 技术与直观的用户界面相结合，创造出色的用户体验。' },
      { title: '开发历程', description: '从零开始构建，历经多次迭代，最终打造出这个集成了最新 AI 技术的智能平台。' },
      { title: '联系方式', description: '欢迎通过邮件或社交媒体与我联系，交流技术心得或合作机会。' }
    ]
  }
];

Page({
  data: {
    activeIndex: 0,
    pages: FALLBACK_PAGES,
    loading: true,
    expandedFeature: null, 
    touchStart: null,
    touchStartY: null,
    isPlaying: false,
    currentAudioUrl: '',
    innerAudioContext: null
  },

  onLoad() {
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

    this.fetchPages();
    this.initAudio();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: -1 });
    }
  },

  onUnload() {
      if (this.data.innerAudioContext) {
          this.data.innerAudioContext.destroy();
      }
  },

  initAudio() {
      const iac = wx.createInnerAudioContext();
      iac.onPlay(() => this.setData({ isPlaying: true }));
      iac.onPause(() => this.setData({ isPlaying: false }));
      iac.onStop(() => this.setData({ isPlaying: false }));
      iac.onEnded(() => this.setData({ isPlaying: false }));
      iac.onError((res) => {
          console.error('Audio Error:', res);
          this.setData({ isPlaying: false });
          wx.showToast({ title: '播放失败', icon: 'none' });
      });
      this.setData({ innerAudioContext: iac });
  },

  onImageError(e) {
    const { pageIndex, subIndex } = e.currentTarget.dataset;
    if (pageIndex !== undefined && subIndex !== undefined) {
      // Prevent infinite loop if placeholder itself fails
      const currentVal = this.data.pages[pageIndex].subPages[subIndex].description;
      if (currentVal === '/assets/placeholder.png') return;

      const key = `pages[${pageIndex}].subPages[${subIndex}].description`;
      this.setData({
        [key]: '/assets/placeholder.png'
      });
    }
  },

  async fetchPages() {
      try {
          const authorInfo = await api.getAboutAuthor();
          if (authorInfo) {
              const pages = this.data.pages.map(page => {
                  if (page.id === 'about-author') {
                      const subPages = [
                          { title: '头像', description: authorInfo.avatar, type: 'image' },
                          { title: '姓名', description: authorInfo.name },
                          { title: '个人简介', description: authorInfo.bio },
                          { title: '开发历程', description: authorInfo.history },
                          { title: '联系方式', description: authorInfo.contact }
                      ];

                      if (authorInfo.musicUrl) {
                          subPages.push({ title: '背景音乐', description: authorInfo.musicUrl });
                      }

                      return {
                          ...page,
                          musicUrl: authorInfo.musicUrl,
                          subPages
                      };
                  }
                  return page;
              });
              this.setData({ pages });
          }
      } catch (e) {
          console.error('Failed to fetch author info', e);
      } finally {
          this.setData({ loading: false });
      }
  },

  onTouchStart(e) {
      this.setData({ 
        touchStart: e.touches[0].clientX,
        touchStartY: e.touches[0].clientY
      });
  },

  onTouchMove(e) {
      // Capture move events to ensure continuity
  },

  onTouchEnd(e) {
      if (this.data.touchStart === null) return;
      const touchEnd = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const diff = this.data.touchStart - touchEnd;
      const diffY = this.data.touchStartY - touchEndY;
      
      // If vertical scroll is dominant, ignore horizontal swipe
      if (Math.abs(diffY) > Math.abs(diff) && Math.abs(diffY) > 50) {
          this.setData({ touchStart: null, touchStartY: null });
          return;
      }

      const total = this.data.pages.length;

      if (diff > 50) {
          // Swipe Left -> Next
          const nextIndex = this.data.activeIndex < total - 1 ? this.data.activeIndex + 1 : 0;
          this.setData({ activeIndex: nextIndex });
      } else if (diff < -50) {
          // Swipe Right -> Prev
          const prevIndex = this.data.activeIndex > 0 ? this.data.activeIndex - 1 : total - 1;
          this.setData({ activeIndex: prevIndex });
      }
      this.setData({ touchStart: null, touchStartY: null });
  },

  setActiveIndex(e) {
      const index = e.currentTarget.dataset.index;
      this.setData({ activeIndex: index });
  },

  toggleFeature(e) {
      const { pageId, index } = e.currentTarget.dataset;
      const page = this.data.pages.find(p => p.id === pageId);
      
      if (page.slug === 'ai-tools') {
          const sub = page.subPages[index];
          if (sub.title === '视频提取') {
              wx.showToast({ title: 'Navigating to Video Extract', icon: 'none' });
              return;
          }
      }

      if (this.data.expandedFeature && 
          this.data.expandedFeature.pageId === pageId && 
          this.data.expandedFeature.featureIndex === index) {
          this.setData({ expandedFeature: null });
      } else {
          this.setData({ expandedFeature: { pageId, featureIndex: index } });
      }
  },

  closeExpanded(e) {
      this.setData({ expandedFeature: null });
  },

  togglePlay(e) {
      const url = e.currentTarget.dataset.url;
      if (!url) return;

      const iac = this.data.innerAudioContext;
      if (this.data.isPlaying && this.data.currentAudioUrl === url) {
          iac.pause();
      } else {
          iac.src = url;
          iac.play();
          this.setData({ currentAudioUrl: url });
      }
  }
});
