const api = require('../../api/api');
const { resolveAssetUrl } = require('../../utils/url');

Page({
  data: {
    topic: '', title: '', description: '', content: '', altText: '', highlightsText: '',
    image: '', miniProgramImage: '', order: 0, isVisible: true, isPinned: true,
    generating: false, generatingContent: false, uploadingImage: false,
    uploadingMiniImage: false, submitting: false
  },

  onLoad() { this.verifyAccess(); },

  async verifyAccess() {
    try {
      const profile = await api.getMe();
      const cards = profile && profile.access && profile.access.managementCards;
      if (!Array.isArray(cards) || !cards.includes('gallery_create')) throw new Error('无新增图文动态权限');
    } catch (error) {
      wx.showModal({
        title: '无法访问', content: error.message || '无新增图文动态权限', showCancel: false,
        success: () => wx.navigateBack()
      });
    }
  },

  input(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value }); },
  toggle(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value }); },

  async generateBase() {
    if (!this.data.topic.trim()) return wx.showToast({ title: '请输入创作主题', icon: 'none' });
    this.setData({ generating: true });
    try {
      const result = await api.generateGalleryStory(this.data.topic);
      this.setData({
        title: result.title || '', description: result.description || '', altText: result.altText || '',
        highlightsText: Array.isArray(result.highlights) ? result.highlights.join('，') : ''
      });
      wx.showToast({ title: '已生成，可继续修改', icon: 'none' });
    } catch (error) { wx.showToast({ title: error.message || '生成失败', icon: 'none' }); }
    finally { this.setData({ generating: false }); }
  },

  async generateContent() {
    if (!this.data.title.trim() || !this.data.description.trim()) {
      return wx.showToast({ title: '请先填写标题和摘要', icon: 'none' });
    }
    this.setData({ generatingContent: true });
    try {
      const result = await api.generateGalleryContent({
        title: this.data.title, description: this.data.description, highlights: this.getHighlights()
      });
      this.setData({ content: result.content || '' });
    } catch (error) { wx.showToast({ title: error.message || '生成失败', icon: 'none' }); }
    finally { this.setData({ generatingContent: false }); }
  },

  chooseImage(e) {
    const target = e.currentTarget.dataset.target;
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'],
      success: result => this.uploadImage(result.tempFiles[0].tempFilePath, target)
    });
  },

  async uploadImage(filePath, target) {
    const stateKey = target === 'miniProgramImage' ? 'uploadingMiniImage' : 'uploadingImage';
    this.setData({ [stateKey]: true });
    try {
      let uploadPath = filePath;
      try {
        const compressed = await new Promise((resolve, reject) => wx.compressImage({
          // Keep the source aspect ratio. The server limits the longest edge to
          // 1920px and converts to WebP without cropping or stretching.
          src: filePath, quality: 84,
          success: value => resolve(value.tempFilePath), fail: reject
        }));
        uploadPath = compressed;
      } catch (_) {}
      const result = await api.uploadGalleryImage(uploadPath);
      if (!result || !result.url) throw new Error('上传失败');
      this.setData({ [target]: resolveAssetUrl(result.url) });
      wx.showToast({ title: '上传成功', icon: 'success' });
    } catch (error) { wx.showToast({ title: error.message || '上传失败', icon: 'none' }); }
    finally { this.setData({ [stateKey]: false }); }
  },

  removeImage(e) { this.setData({ [e.currentTarget.dataset.target]: '' }); },
  previewImage(e) {
    const value = this.data[e.currentTarget.dataset.target];
    if (value) wx.previewImage({ urls: [resolveAssetUrl(value)] });
  },
  getHighlights() {
    return this.data.highlightsText.split(/[，,\n]/).map(value => value.trim()).filter(Boolean).slice(0, 8);
  },

  async submit() {
    const data = this.data;
    if (!data.title.trim()) return wx.showToast({ title: '请输入标题', icon: 'none' });
    if (!data.description.trim()) return wx.showToast({ title: '请输入摘要', icon: 'none' });
    if (Array.from(data.content.trim()).length > 600) return wx.showToast({ title: '详细内容不能超过600字', icon: 'none' });
    if (!data.image) return wx.showToast({ title: '请上传主图片', icon: 'none' });
    this.setData({ submitting: true });
    try {
      await api.createGalleryStory({
        title: data.title, description: data.description, content: data.content,
        altText: data.altText || data.title, highlights: this.getHighlights(), image: data.image,
        miniProgramImage: data.miniProgramImage, order: Number(data.order) || 0,
        isVisible: data.isVisible, isPinned: data.isPinned
      });
      wx.showToast({ title: '发布成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1200);
    } catch (error) { wx.showToast({ title: error.message || '发布失败', icon: 'none' }); }
    finally { this.setData({ submitting: false }); }
  },

  goBack() { wx.navigateBack(); }
});
