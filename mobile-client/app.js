// app.js
App({
  onLaunch: function () {
    console.log('小程序启动');
    
    // 获取系统信息
    const systemInfo = wx.getSystemInfoSync();
    console.log('系统信息:', systemInfo);
  },

  onShow: function () {
    console.log('小程序显示');
  },

  onHide: function () {
    console.log('小程序隐藏');
  },

  globalData: {
    userInfo: null,
    apiUrl: 'https://your-api-url.com' // 根据需要修改
  }
});
