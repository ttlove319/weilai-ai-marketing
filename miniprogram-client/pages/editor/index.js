const api = require('../../api/api');
const markdown = require('../../utils/markdown');
const { resolveAssetUrl } = require('../../utils/url');

Page({
  data: {
    title: '',
    content: '',
    tags: '',
    coverImage: '',
    
    // Categories
    categories: [
      { name: '动态', value: 'dynamic' },
      { name: '热点', value: 'hot' },
      { name: '畅想', value: 'thought' },
      { name: '技术', value: 'tech' },
      { name: '笔记', value: 'note' }
    ],
    categoryIndex: 0,
    
    // AI States
    aiImagePrompt: '',
    isGeneratingImage: false,
    submitting: false,
    
    // Rewrite States
    rewritingField: null,
    
    // Editor formats
    formats: {},
    editorCtx: null
  },

  onLoad(options) {
    // Check for EventChannel data (from AI Chat)
    const eventChannel = this.getOpenerEventChannel();
    if (eventChannel && eventChannel.on) {
        eventChannel.on('acceptDataFromOpenerPage', (data) => {
            if (data) {
                const { title, content } = data;
                
                if (title) {
                    this.setData({ title });
                }
                
                if (content) {
                    // Convert Markdown to HTML
                    const htmlContent = markdown.parse(content);
                    this.setData({ content: htmlContent });
                    
                    // If editor is already ready, update it immediately
                    if (this.editorCtx) {
                        this.editorCtx.setContents({ html: htmlContent });
                    }
                }
            }
        });
    }
  },

  // Input Handlers
  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  
  handleCategoryChange(e) {
    this.setData({ categoryIndex: e.detail.value });
  },
  
  onEditorReady() {
    wx.createSelectorQuery().select('#editor').context((res) => {
      this.editorCtx = res.context;
      // Initialize content if exists (e.g. edit mode)
      if (this.data.content) {
          this.editorCtx.setContents({ html: this.data.content });
      }
    }).exec();
  },

  onEditorInput(e) {
    this.setData({ content: e.detail.html });
  },

  onStatusChange(e) {
    const formats = e.detail;
    this.setData({ formats });
  },

  format(e) {
    let { name, value } = e.target.dataset;
    if (!name) return;
    this.editorCtx.format(name, value);
  },

  insertImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        wx.showLoading({ title: '上传中...' });
        
        try {
          const result = await api.uploadFile(tempFilePath);
          if (result && result.url) {
            let url = result.url;
            if (url.startsWith('/')) url = resolveAssetUrl(url);
            this.editorCtx.insertImage({
                src: url,
                width: '100%'
            });
          }
        } catch (e) {
          console.error(e);
          wx.showToast({ title: '上传失败', icon: 'none' });
        } finally {
          wx.hideLoading();
        }
      }
    });
  },

  onTagsInput(e) { this.setData({ tags: e.detail.value }); },
  onAiPromptInput(e) { this.setData({ aiImagePrompt: e.detail.value }); },

  // Image Handling
  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        wx.showLoading({ title: '上传中...' });
        
        try {
          const result = await api.uploadFile(tempFilePath);
          if (result && result.url) {
            let url = result.url;
            if (url.startsWith('/')) url = resolveAssetUrl(url);
            this.setData({ coverImage: url });
          }
        } catch (e) {
          console.error(e);
          wx.showToast({ title: '上传失败', icon: 'none' });
        } finally {
          wx.hideLoading();
        }
      }
    });
  },

  removeImage() {
    this.setData({ coverImage: '' });
  },

  // AI Features
  async handleAiGenerateImage() {
    if (!this.data.aiImagePrompt.trim()) {
      return wx.showToast({ title: '请输入提示词', icon: 'none' });
    }
    
    this.setData({ isGeneratingImage: true });
    try {
      const res = await api.aiGenerateImage(this.data.aiImagePrompt);
      if (res && res.url) {
        let url = res.url;
        if (url.startsWith('/')) url = resolveAssetUrl(url);
        this.setData({ 
          coverImage: url,
          aiImagePrompt: '' 
        });
      } else {
        throw new Error(res.error || '生成失败');
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '生成失败', icon: 'none' });
    } finally {
      this.setData({ isGeneratingImage: false });
    }
  },

  async handleAiTitle(e) {
    const type = e.currentTarget.dataset.type; // 'title' (rewrite) or 'generate_title'
    const content = this.data.content;
    const currentTitle = this.data.title;

    // 1. AI Rewrite Title (Existing Logic)
    if (type === 'title') {
      if (!currentTitle) {
        return wx.showToast({ title: '请先输入标题', icon: 'none' });
      }
      
      wx.showLoading({ title: 'AI 思考中...' });
      try {
        const res = await api.aiRewrite(currentTitle, type);
        this._handleTitleResponse(res);
      } catch (e) {
        console.error(e);
        wx.showToast({ title: '生成失败', icon: 'none' });
      } finally {
        wx.hideLoading();
      }
      return;
    }

    // 2. AI Generate Content/Title
    if (type === 'generate_title') {
        // Case A: Generate Content from Title (New Request)
        if (currentTitle) {
            wx.showLoading({ title: 'AI 创作中...' });
            try {
                const res = await api.generateArticle(currentTitle);
                let newContent = '';
                if (res && res.text) newContent = res.text;
                else if (typeof res === 'string') newContent = res;

                if (newContent) {
                    // Update editor and data
                    const htmlContent = markdown.parse(newContent);
                    this.editorCtx.setContents({ html: htmlContent });
                    this.setData({ content: htmlContent });
                } else {
                    throw new Error('No content returned');
                }
            } catch (e) {
                console.error(e);
                wx.showToast({ title: '生成失败', icon: 'none' });
            } finally {
                wx.hideLoading();
            }
            return;
        }

        // Case B: Generate Title from Content (Original Logic)
        if (content) {
            wx.showLoading({ title: 'AI 思考中...' });
            try {
                const res = await api.aiRewrite(content, type);
                this._handleTitleResponse(res);
            } catch (e) {
                console.error(e);
                wx.showToast({ title: '生成失败', icon: 'none' });
            } finally {
                wx.hideLoading();
            }
            return;
        }

        // Case C: Neither
        return wx.showToast({ title: '请先输入标题', icon: 'none' });
    }
  },

  _handleTitleResponse(res) {
      let newTitle = '';
      if (typeof res === 'string') {
          try {
              const parsed = JSON.parse(res);
              newTitle = parsed.title || parsed.content || res;
          } catch (e) {
              newTitle = res;
          }
      } else if (res && typeof res === 'object') {
          newTitle = res.title || res.content || '';
      }
      
      // Clean up quotes if present
      newTitle = newTitle.replace(/^["']|["']$/g, '');

      if (newTitle) {
        this.setData({ title: newTitle });
      }
  },

  async handleAiRewrite(e) {
    const type = e.currentTarget.dataset.type; // 'content'
    if (!this.data.content) {
      return wx.showToast({ title: '请先输入内容', icon: 'none' });
    }

    wx.showLoading({ title: 'AI 润色中...' });
    try {
      const res = await api.aiRewrite(this.data.content, type);
      
      let newContent = '';
      if (typeof res === 'string') {
          try {
              const parsed = JSON.parse(res);
              newContent = parsed.content || res;
          } catch (e) {
              newContent = res;
          }
      } else if (res && typeof res === 'object') {
          newContent = res.content || '';
      }

      if (newContent) {
        // Set content to editor
        const htmlContent = markdown.parse(newContent);
        this.editorCtx.setContents({ html: htmlContent });
        this.setData({ content: htmlContent });
      } else {
        throw new Error('生成失败');
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '润色失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // Navigation
  goBack() {
    wx.navigateBack();
  },

  // Submission
  async submitPost() {
    if (!this.data.title.trim()) {
      return wx.showToast({ title: '请输入标题', icon: 'none' });
    }
    if (!this.data.content.trim()) {
      return wx.showToast({ title: '请输入内容', icon: 'none' });
    }

    this.setData({ submitting: true });

    try {
      const postData = {
        title: this.data.title,
        content: this.data.content,
        categoryId: this.data.categories[this.data.categoryIndex].value,
        tags: this.data.tags,
        coverImage: this.data.coverImage
      };

      await api.createPost(postData);

      wx.showToast({ title: '发布成功', icon: 'success' });
      
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);

    } catch (e) {
      console.error(e);
      wx.showToast({ title: '发布失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  }
});
