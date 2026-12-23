const { apiBaseUrl } = require('../config/index');

const isAbsoluteUrl = (value = '') => /^https?:\/\//i.test(value);
const imageCache = new Map();

const resolveUrl = (value = '') => {
  if (!value || isAbsoluteUrl(value)) return value;
  const path = value.startsWith('/') ? value : `/${value}`;
  return `${apiBaseUrl}${path}`;
};

const cacheRemoteImage = (value = '') => {
  const url = resolveUrl(value);
  if (!url || !isAbsoluteUrl(url) || typeof wx === 'undefined' || !wx.downloadFile) {
    return Promise.resolve(url);
  }
  if (imageCache.has(url)) return imageCache.get(url);

  const task = new Promise(resolve => {
    wx.downloadFile({
      url,
      timeout: 30000,
      success: result => {
        if (result.statusCode >= 200 && result.statusCode < 300 && result.tempFilePath) {
          resolve(result.tempFilePath);
          return;
        }
        resolve(url);
      },
      fail: () => resolve(url)
    });
  });
  imageCache.set(url, task);
  return task;
};

module.exports = {
  isAbsoluteUrl,
  resolveUrl,
  resolveAssetUrl: resolveUrl,
  cacheRemoteImage
};
