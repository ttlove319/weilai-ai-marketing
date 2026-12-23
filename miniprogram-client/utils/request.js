const config = require('../config/index');
const { resolveUrl } = require('./url');

const getAuthorizationHeader = () => {
  const token = wx.getStorageSync('app_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const normalizeError = (res, fallback = '请求失败') => {
  const data = res && res.data;
  const message = data && typeof data === 'object'
    ? data.error || data.message
    : typeof data === 'string' && data.length < 200
      ? data
      : '';
  const error = new Error(message || `${fallback}（${res && res.statusCode ? res.statusCode : '网络异常'}）`);
  error.statusCode = res && res.statusCode;
  error.data = data;
  return error;
};

const rememberNetworkError = (url, error) => {
  const detail = {
    url: resolveUrl(url),
    message: error.message || error.errMsg || '未知网络错误',
    statusCode: error.statusCode || 0,
    time: new Date().toISOString()
  };
  console.error('[network]', detail);
  try {
    wx.setStorageSync('last_network_error', detail);
  } catch (_) {}
  return error;
};

const request = (url, options = {}) => new Promise((resolve, reject) => {
  wx.request({
    url: resolveUrl(url),
    method: options.method || 'GET',
    data: options.body || options.data || {},
    header: {
      'content-type': 'application/json',
      ...getAuthorizationHeader(),
      ...(options.headers || {})
    },
    timeout: options.timeout || config.requestTimeout,
    responseType: options.responseType || 'text',
    success: (res) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        resolve(res.data);
        return;
      }
      if (res.statusCode === 401) wx.removeStorageSync('app_token');
      reject(rememberNetworkError(url, normalizeError(res)));
    },
    fail: (error) => {
      const normalized = new Error(error.errMsg || '网络连接失败，请稍后重试');
      normalized.cause = error;
      reject(rememberNetworkError(url, normalized));
    }
  });
});

const uploadFile = (url, filePath, name = 'file', formData = {}) => new Promise((resolve, reject) => {
  wx.uploadFile({
    url: resolveUrl(url),
    filePath,
    name,
    formData,
    header: getAuthorizationHeader(),
    timeout: config.uploadTimeout,
    success: (res) => {
      let data = res.data;
      try {
        data = JSON.parse(res.data);
      } catch (_) {}
      if (res.statusCode >= 200 && res.statusCode < 300) {
        resolve(data);
        return;
      }
      reject(normalizeError({ statusCode: res.statusCode, data }, '上传失败'));
    },
    fail: (error) => reject(new Error(error.errMsg || '文件上传失败'))
  });
});

module.exports = {
  request,
  uploadFile,
  baseUrl: config.apiBaseUrl
};
