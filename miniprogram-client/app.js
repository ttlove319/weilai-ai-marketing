const config = require('./config/index');

App({
  onLaunch() {
    this.globalData.launchedAt = Date.now();
    try {
      const account = wx.getAccountInfoSync();
      this.globalData.runtimeAppId = account.miniProgram.appId || '';
      this.globalData.envVersion = account.miniProgram.envVersion || '';
      console.info('[runtime]', {
        appId: this.globalData.runtimeAppId,
        envVersion: this.globalData.envVersion,
        apiBaseUrl: config.apiBaseUrl
      });
    } catch (error) {
      console.warn('Unable to read runtime account info', error);
    }
  },
  onError(message) {
    console.error('[app-error]', message);
    wx.showModal({
      title: '小程序运行异常',
      content: String(message || '未知错误').slice(0, 500),
      showCancel: false
    });
  },
  onUnhandledRejection(event) {
    const reason = event && event.reason;
    const message = reason && reason.message ? reason.message : String(reason || '未处理的异步错误');
    console.error('[unhandled-rejection]', reason);
    wx.showModal({
      title: '数据加载异常',
      content: message.slice(0, 500),
      showCancel: false
    });
  },
  globalData: {
    userInfo: null,
    baseUrl: config.apiBaseUrl,
    environment: config.environment,
    runtimeAppId: '',
    envVersion: '',
    currentArticleList: [],
    currentArticleIndex: 0,
    launchedAt: null
  }
})
