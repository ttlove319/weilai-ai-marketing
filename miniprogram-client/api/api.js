const requestClient = require('../utils/request');

const request = (url, method = 'GET', data = {}, timeout = 60000, options = {}) => {
  return requestClient.request(url, {
    method,
    data,
    timeout,
    responseType: options.responseType || 'text'
  });
};

const api = {
  sendMessage: (text, conversationId, opts = {}) => {
    const isCreation = /写|创作|生成|文章|报告|总结|summary|write|create|article|post/i.test(text);
    const payload = {
      text,
      conversationId,
      scene: isCreation ? 'article_generation' : undefined,
      context: {
        page: '/miniprogram/chat',
        platform: 'miniprogram',
        resumeAi: opts && opts.resumeAi ? true : undefined,
      }
    };
    // Longer timeout for creation
    const timeout = isCreation ? 60000 : 30000;
    return request('/api/chat', 'POST', payload, timeout);
  },

  aiRewrite: (input, type) => {
    return request('/api/ai/rewrite', 'POST', { input, type }, 60000);
  },

  generateArticle: (title) => {
    return request('/api/chat', 'POST', {
        text: `请以“${title}”为题，写一篇详细的文章。`,
        scene: 'article_generation',
        context: { page: '/miniprogram/editor', platform: 'miniprogram' }
    }, 60000);
  },

  aiGenerateImage: (prompt) => {
    return request('/api/ai/image', 'POST', { prompt }, 60000);
  },

  tts: (text) => {
    // Use V3 WebSocket-to-HTTP Bridge
    const payload = {
        text,
        voice: 'zh_female_wanwanxiaohe_moon_bigtts'
    };
    return request('/api/doubao-tts', 'POST', payload, 30000, { responseType: 'arraybuffer' });
  },

  getHotArticles: (page = 1, limit = 20) => {
    return request(`/api/hot-articles?page=${page}&limit=${limit}`);
  },

  getGalleryStories: async (includeUnpinned = false) => {
    const pinned = await request('/api/gallery-stories');
    if (!includeUnpinned) return Array.isArray(pinned) ? pinned : [];

    const feed = await request('/api/feed?page=1&limit=200');
    const unpinned = (feed && Array.isArray(feed.data) ? feed.data : [])
      .filter(item => item.category === '案例' || String(item.id || '').startsWith('gallery-'))
      .map(item => ({
        id: String(item.id || '').replace(/^gallery-/, ''),
        title: item.title,
        description: item.excerpt || '',
        content: item.excerpt || '',
        image: item.miniProgramImage || item.imageUrl || (Array.isArray(item.images) ? item.images[0] : ''),
        miniProgramImage: item.miniProgramImage || '',
        isVisible: true,
        isPinned: false,
        createdAt: item.publishDate
      }));

    const seen = new Set();
    return [...(Array.isArray(pinned) ? pinned : []), ...unpinned].filter(item => {
      const key = String(item.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => {
      const timeDiff = new Date(b.createdAt || b.publishDate || 0).getTime()
        - new Date(a.createdAt || a.publishDate || 0).getTime();
      return timeDiff || Number(b.id || 0) - Number(a.id || 0);
    });
  },
  
  // New method to get article detail (simulated by finding in hot articles if no direct endpoint)
  getArticleDetail: async (id, type) => {
    try {
      let finalId = id;
      let finalType = type || 'hot';

      // Parse prefixed ID if present (e.g., "update-123")
      if (String(id).includes('-')) {
        const idText = String(id);
        const separatorIndex = idText.indexOf('-');
        if (separatorIndex > 0) {
           const prefix = idText.slice(0, separatorIndex);
           finalId = idText.slice(separatorIndex + 1);
           if (prefix === 'update') finalType = 'update';
           if (prefix === 'thought') finalType = 'thought';
           if (prefix === 'hot') finalType = 'hot';
           if (prefix === 'gallery') finalType = 'gallery';
        }
      }

      let endpoint = '';
      if (finalType === 'gallery') {
        const stories = await api.getGalleryStories(true);
        const story = Array.isArray(stories)
          ? stories.find(item => String(item.id) === String(finalId))
          : null;
        if (story) return story;
        throw new Error('Gallery story not found');
      } else if (finalType === 'update') {
        endpoint = `/api/updates/${finalId}`;
      } else if (finalType === 'thought') {
        endpoint = `/api/thoughts/${finalId}`;
      } else {
        endpoint = `/api/hot-articles/${finalId}`;
      }
      
      const article = await request(endpoint);
      if (article && !article.error) {
        return article;
      }
      throw new Error(article.error || 'Article not found');
    } catch (e) {
      console.error('Fetch article error:', e);
      throw e;
    }
  },

  getHotTags: () => {
    return request('/api/tags/hot');
  },

  getContent: () => {
    return request('/api/content');
  },

  getSettings: () => {
    return request('/api/settings');
  },

  getSinglePage: (slug) => {
    return request(`/api/single-pages/${encodeURIComponent(slug)}`);
  },

  getUpdates: (page = 1, limit = 20, tag, search) => {
    let url = `/api/updates?page=${page}&limit=${limit}`;
    if (tag) url += `&tag=${encodeURIComponent(tag)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return request(url);
  },

  getThoughts: (page = 1, limit = 20, tag, search) => {
    let url = `/api/thoughts?page=${page}&limit=${limit}`;
    if (tag) url += `&tag=${encodeURIComponent(tag)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return request(url);
  },

  getFavorites: () => {
    return request('/api/app/user/favorites');
  },

  toggleFavorite: (articleId, title, cover) => {
    return request('/api/app/user/favorites', 'POST', { articleId, title, cover });
  },

  getMe: () => {
    return request('/api/app/user/me');
  },

  updateMe: (data) => {
    return request('/api/app/user/me', 'PUT', data);
  },

  getAboutAuthor: () => {
    return request('/api/app/about-author');
  },

  wechatLogin: (code, userInfo) => {
    return request('/api/app/auth/wechat-login', 'POST', { code, userInfo });
  },

  getUserPosts: () => {
    return request('/api/app/user/posts');
  },

  createPost: (data) => {
    return request('/api/app/user/posts', 'POST', data);
  },

  uploadFile: (filePath) => {
    return requestClient.uploadFile('/api/upload', filePath);
  },

  uploadGalleryImage: (filePath) => {
    return requestClient.uploadFile('/api/app/admin/gallery-stories/upload', filePath);
  },

  generateGalleryStory: (topic) => {
    return request('/api/app/admin/gallery-stories/generate', 'POST', { topic }, 60000);
  },

  generateGalleryContent: (data) => {
    return request('/api/app/admin/gallery-stories/generate-content', 'POST', data, 60000);
  },

  createGalleryStory: (data) => {
    return request('/api/app/admin/gallery-stories', 'POST', data, 60000);
  },

  appLogout: () => {
      wx.removeStorageSync('app_token');
      return Promise.resolve();
  },

  generatePodcast: (data) => {
    return request('/api/doubao/podcast/generate', 'POST', data, 30000);
  }
};

module.exports = api;
