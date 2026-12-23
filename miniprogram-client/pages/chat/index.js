const api = require('../../api/api.js');

const DEFAULT_MESSAGES = [
  { role: 'assistant', text: '您好！我是未来已来的 AI 客服助手，有什么可以帮您？' }
];

const SUGGESTION_SETS = [
  [
    { icon: '▣', text: '你们可以做哪些软件开发服务？', tone: 'cyan' },
    { icon: '¥', text: '项目开发一般需要多少钱？', tone: 'violet' },
    { icon: '◷', text: '项目周期一般是多久？', tone: 'cyan' },
    { icon: '▤', text: '可以提供案例参考吗？', tone: 'violet' }
  ],
  [
    { icon: '⌘', text: '你们有哪些产品与服务？', tone: 'cyan' },
    { icon: '◇', text: '可以为我的项目定制方案吗？', tone: 'violet' },
    { icon: '♔', text: '有哪些成功案例？', tone: 'cyan' },
    { icon: '◉', text: '如何联系人工客服？', tone: 'violet' }
  ]
];

Page({
  data: {
    messages: [],
    inputText: '',
    isLoading: false,
    scrollToView: '',
    conversationId: null,
    showPublishModal: false,
    generatedArticle: null,
    // innerAudioContext removed from data to avoid serialization issues
    scrollTop: 0,
    suggestionPage: 0,
    currentSuggestions: SUGGESTION_SETS[0],
    quickActions: [
      { icon: '▦', label: '产品与服务', prompt: '请介绍产品与服务' },
      { icon: '▤', label: '解决方案', prompt: '请介绍解决方案' },
      { icon: '♔', label: '成功案例', prompt: '请介绍成功案例' },
      { icon: '◉', label: '人工客服', prompt: '如何联系人工客服？' }
    ],
    assistantPortrait: 'https://www.weilai.wang/images/ai-customer-portrait.png'
  },

  onLoad(options) {
    // Voice-to-text has been removed. Stop any recorder left active by an
    // earlier hot-reload/preview session before initializing this page.
    try {
      const legacyRecorder = wx.getRecorderManager && wx.getRecorderManager();
      if (legacyRecorder) legacyRecorder.stop();
    } catch (e) {
      console.warn('Failed to stop legacy recorder', e);
    }

    // Enable playback in silent mode
    if (wx.setInnerAudioOption) {
        wx.setInnerAudioOption({
            obeyMuteSwitch: false,
            mixWithOther: false
        });
    }

    // Initialize innerAudioContext directly on the instance
    this.innerAudioContext = wx.createInnerAudioContext();
    this.innerAudioContext.onPlay(() => console.log('开始播放'));
    this.innerAudioContext.onError((res) => {
        console.error('Audio Context Error:', res);
        wx.showToast({ title: '播放器错误: ' + res.errMsg, icon: 'none' });
    });
    let statusBarHeight = 20;
    let navRightMargin = 108;
    let menuButtonHeight = 32;
    let menuButtonTop = 24;
    try {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      statusBarHeight = info.statusBarHeight;
      const menuButton = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
      if (menuButton && menuButton.left) {
        navRightMargin = info.windowWidth - menuButton.left + 18;
        menuButtonHeight = menuButton.height || menuButtonHeight;
        menuButtonTop = menuButton.top || (statusBarHeight + 4);
      }
    } catch (e) {
      console.warn('Failed to get system info', e);
    }
    this.setData({ statusBarHeight, navRightMargin, menuButtonHeight, menuButtonTop });

    const uiVersion = wx.getStorageSync('chat_ui_version');
    const saved = uiVersion === 'pc-cs-v1' ? wx.getStorageSync('chat_history') : null;
    if (saved) {
      this.setData({ messages: saved });
    } else {
      this.setData({ messages: DEFAULT_MESSAGES });
      wx.setStorageSync('chat_history', DEFAULT_MESSAGES);
      wx.setStorageSync('chat_ui_version', 'pc-cs-v1');
    }
    
    // this.initAudio(); // Moved to onLoad
    // Delay scroll to ensure rendering
    setTimeout(() => this.scrollToBottom(), 500);
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  // initAudio removed

  scrollToBottom() {
    // Reset first to ensure trigger
    this.setData({ scrollToView: '' }, () => {
        setTimeout(() => {
            this.setData({
                scrollToView: 'bottom-anchor',
                scrollTop: 99999 // Force scroll to bottom
            });
        }, 100);
    });
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  changeSuggestions() {
    const suggestionPage = (this.data.suggestionPage + 1) % SUGGESTION_SETS.length;
    this.setData({ suggestionPage, currentSuggestions: SUGGESTION_SETS[suggestionPage] });
  },

  sendSuggestion(e) {
    const text = e.currentTarget.dataset.text || '';
    this._resumeAiOnce = true;
    this.setData({ inputText: text }, () => this.sendMessage());
  },

  fillQuickPrompt(e) {
    const prompt = e.currentTarget.dataset.prompt || '';
    this.setData({ inputText: prompt });
  },

  onSharedSuggestion(e) {
    const text = e.detail.text || '';
    this._resumeAiOnce = true;
    this.setData({ inputText: text }, () => this.sendMessage());
  },

  onSharedSend(e) {
    const text = String((e.detail && e.detail.text) || this.data.inputText || '').trim();
    if (!text) return;
    this.setData({ inputText: text }, () => this.sendMessage());
  },

  onSharedQuick(e) {
    this.setData({ inputText: e.detail.prompt || '' });
  },

  onSharedTts(e) {
    this.playTTS({ currentTarget: { dataset: { text: e.detail.text || '' } } });
  },

  onSharedPublish(e) {
    this.onPublish({ currentTarget: { dataset: { text: e.detail.text || '' } } });
  },

  clearHistory() {
    wx.showModal({
      title: '提示',
      content: '确定要清空历史聊天记录吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({ messages: DEFAULT_MESSAGES });
          wx.setStorageSync('chat_history', DEFAULT_MESSAGES);
          this.scrollToBottom();
        }
      }
    });
  },

  async sendMessage() {
    const text = this.data.inputText.trim();
    if (!text) return;

    const newMsg = { role: 'user', text };
    const updatedMessages = [...this.data.messages, newMsg];
    
    this.setData({
      messages: updatedMessages,
      inputText: '',
      isLoading: true
    }, () => {
      this.scrollToBottom();
      wx.setStorageSync('chat_history', updatedMessages);
    });

    try {
      const resumeAi = !!this._resumeAiOnce;
      this._resumeAiOnce = false;
      const data = await api.sendMessage(text, this.data.conversationId, { resumeAi });
      
      if (data.conversationId) {
        this.setData({ conversationId: data.conversationId });
      }

      // Handle Publish Button Logic (Extract Title)
      if (data.action === 'SHOW_PUBLISH_BUTTON') {
         let title = 'AI 生成文章';
         const responseText = data.text;
         
         // 1. Try Markdown H1
         const h1Match = responseText.match(/^#\s+(.+)$/m);
         if (h1Match) {
            title = h1Match[1];
         } else {
            // 2. Try **Title: ...** pattern
            const boldTitleMatch = responseText.match(/\*\*(?:标题|Title)：\s*(.+?)\*\*/i);
            if (boldTitleMatch) {
               title = boldTitleMatch[1];
            } else {
               // 3. Fallback to first non-empty line
               const firstLine = responseText.split('\n').find(l => l.trim().length > 0);
               if (firstLine) {
                  title = firstLine.replace(/^[#*>\s]+/, '').substring(0, 30);
                  if (firstLine.length > 30) title += '...';
               }
            }
         }
         
         this.setData({
             generatedArticle: { title, content: data.text },
             showPublishModal: true
         });
      }

      const replyMsg = { 
          role: 'assistant', 
          text: data.text, 
          action: data.action 
      };
      
      const finalMessages = [...updatedMessages, replyMsg];
      this.setData({
        messages: finalMessages,
        isLoading: false
      }, () => {
        this.scrollToBottom();
        wx.setStorageSync('chat_history', finalMessages);
        
        // Auto play TTS logic
        // If in voice mode, OR if auto-play is enabled (can be a setting)
        // Here we just auto-play if the response is from assistant
        this.playTTS({ currentTarget: { dataset: { text: data.text } } });
      });

    } catch (e) {
      console.error("Chat error", e);
      let errorText = '抱歉，我现在无法连接到大脑。请检查网络设置或稍后重试。';
      
      if (e.message && e.message.includes('API Error')) {
          errorText = `连接遇到问题: ${e.message.replace('API Error: ', '')}`;
      } else if (e.errMsg && e.errMsg.includes('request:fail')) {
          errorText = '网络连接失败，请检查网络后重试。';
      }

      const errorMsg = { role: 'assistant', text: errorText };
      this.setData({
        messages: [...updatedMessages, errorMsg],
        isLoading: false
      }, () => {
        this.scrollToBottom();
        wx.setStorageSync('chat_history', this.data.messages);
      });
    }
  },

  playTTS(e) {
      const text = e.currentTarget.dataset.text;
      if (!text) return;

      // Stop previous playback
      if (this.innerAudioContext) {
          this.innerAudioContext.stop();
      }

      wx.showLoading({ title: '语音生成中...' });

      api.tts(text).then(data => {
          // console.log('TTS data received, length:', data.byteLength);
          if (!data || data.byteLength === 0) {
              throw new Error('Received empty audio data');
          }

          const fs = wx.getFileSystemManager();
          // Use .mp3 extension
          const filePath = `${wx.env.USER_DATA_PATH}/tts_temp_${Date.now()}.mp3`;
          
          fs.writeFile({
              filePath,
              data,
              encoding: 'binary',
              success: () => {
                  wx.hideLoading();
                  // Ensure context exists
                  if (!this.innerAudioContext) {
                      this.innerAudioContext = wx.createInnerAudioContext();
                  }
                  
                  const iac = this.innerAudioContext;
                  iac.src = filePath;
                  iac.autoplay = true; 
                  
                  // Re-attach listeners just in case
                  iac.offPlay();
                  iac.offError();
                  iac.onPlay(() => {}); // console.log('开始播放')
                  iac.onError((res) => {
                      console.error('Audio play error', res);
                      wx.showToast({ title: '播放出错: ' + res.errMsg, icon: 'none' });
                  });

                  iac.play();
              },
              fail: (err) => {
                  console.error('Write TTS file failed', err);
                  wx.hideLoading();
                  wx.showToast({ title: '文件写入失败', icon: 'none' });
              }
          });
      }).catch(err => {
          console.error('TTS API error', err);
          wx.hideLoading();
          
          // Show more detailed error
          let msg = '语音生成失败';
          if (err.statusCode === 500) {
              if (err.message && err.message.includes('401')) {
                  msg = '鉴权失败(401): 请检查Token是否过期';
              } else if (err.message) {
                  msg = `错误: ${err.message}`;
              }
          } else if (err.message) {
             msg = err.message;
          }
          
          wx.showToast({ title: msg, icon: 'none', duration: 4000 });
      });
  },

  onPublish(e) {
      const text = e.currentTarget.dataset.text;
      
      // Extract Title Logic
      let title = 'AI 生成文章';
      
      // 1. Try Markdown H1
      const h1Match = text.match(/^#\s+(.+)$/m);
      if (h1Match) {
        title = h1Match[1];
      } else {
        // 2. Try **Title: ...** pattern
        const boldTitleMatch = text.match(/\*\*(?:标题|Title)：\s*(.+?)\*\*/i);
        if (boldTitleMatch) {
            title = boldTitleMatch[1];
        } else {
            // 3. Fallback to first non-empty line
            const firstLine = text.split('\n').find(l => l.trim().length > 0);
            if (firstLine) {
                title = firstLine.replace(/^[#*>\s]+/, '').substring(0, 30);
                if (firstLine.length > 30) title += '...';
            }
        }
      }

      wx.navigateTo({
        url: '/pages/editor/index',
        success: (res) => {
          // Pass data to editor via EventChannel
          res.eventChannel.emit('acceptDataFromOpenerPage', {
            title: title,
            content: text
          });
        }
      });
  },
  
  goBack() {
      wx.navigateBack();
  }
});
