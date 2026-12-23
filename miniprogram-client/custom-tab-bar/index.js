Component({
  data: {
    selected: 0,
    color: "rgba(255, 255, 255, 0.4)",
    selectedColor: "#818cf8",
    list: [
      {
        pagePath: "/pages/home/index",
        text: "首页",
        iconPath: "/assets/icons/home.svg",
        selectedIconPath: "/assets/icons/home-active.svg"
      },
      {
        pagePath: "/pages/chat/index",
        text: "AI 对话",
        iconPath: "/assets/icons/chat.svg",
        selectedIconPath: "/assets/icons/chat-active.svg"
      },
      {
        pagePath: "/pages/profile/index",
        text: "我的",
        iconPath: "/assets/icons/user.svg",
        selectedIconPath: "/assets/icons/user-active.svg"
      }
    ]
  },
  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset
      const url = data.path
      wx.switchTab({url})
      // this.setData({
      //   selected: data.index
      // })
    }
  }
})
