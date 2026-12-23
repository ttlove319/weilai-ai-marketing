// pages/index/index.js
Page({
  data: {
    message: '欢迎'
  },

  onLoad: function(options) {
    console.log('页面加载完成');
  },

  onButtonTap: function() {
    wx.showToast({
      title: '按钮点击成功',
      icon: 'success',
      duration: 2000
    });
  }
});
