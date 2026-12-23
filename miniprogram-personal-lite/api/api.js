const requestClient = require('../utils/request');

const request = (url, method = 'GET', data = {}, timeout = 60000, options = {}) => {
  return requestClient.request(url, {
    method,
    data,
    timeout,
    responseType: options.responseType || 'text'
  });
};

const getGalleryContentFromPublicPage = async (id) => {
  try {
    const html = await request(`/gallery/${encodeURIComponent(id)}`);
    if (typeof html !== 'string') return '';

    // 线上旧接口没有给未置顶案例返回 content，但公开详情页已经包含正文。
    // 只截取正文容器，不把相关推荐、脚本等页面内容带进小程序。
    const match = html.match(/<div class="article-content[^>]*>([\s\S]*?)<\/div><\/div><\/div><\/div><a\b/i)
      || html.match(/<div class="article-content[^>]*>([\s\S]*?)<\/div><\/div><\/div><\/div><\/article>/i);
    return match && match[1] ? match[1].trim() : '';
  } catch (error) {
    console.warn('Fetch gallery page content failed:', error);
    return '';
  }
};

const api = {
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
        content: item.content || '',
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
        const detailResult = await request(`/api/gallery-stories?id=${encodeURIComponent(finalId)}`);
        // 新接口返回单篇详情；旧线上接口会忽略 id 参数并返回置顶列表。
        // 必须识别两种返回值，不能把整个数组当成文章对象。
        if (detailResult && !Array.isArray(detailResult) && !detailResult.error) {
          return detailResult;
        }

        const detailFromLegacyList = Array.isArray(detailResult)
          ? detailResult.find(item => String(item.id) === String(finalId))
          : null;
        if (detailFromLegacyList) return detailFromLegacyList;

        // 后台新建但未置顶的案例只会出现在 feed 中。接口发布前先用 feed
        // 的标题、图片和摘要兜底，避免详情页整页空白。
        const allStories = await api.getGalleryStories(true);
        const storyFromFeed = allStories.find(item => String(item.id) === String(finalId));
        if (storyFromFeed) {
          if (storyFromFeed.content) return storyFromFeed;
          const pageContent = await getGalleryContentFromPublicPage(finalId);
          return { ...storyFromFeed, content: pageContent };
        }

        throw new Error((detailResult && detailResult.error) || 'Gallery story not found');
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

  recordArticleView: (path) => {
    return request('/api/views', 'POST', { path });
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

  // 只查询后台已经生成的文章音频。trigger 固定为 false，
  // 小程序端无权创建或重新生成音频。
  getExistingArticleAudio: ({ text, articleId }) => {
    return request('/api/doubao/podcast/generate', 'POST', {
      text,
      articleId,
      promptText: '',
      mode: 'summary',
      trigger: false
    }, 30000);
  },

  generatePodcast: (data) => {
    return request('/api/doubao/podcast/generate', 'POST', data, 30000);
  }
};

module.exports = api;
