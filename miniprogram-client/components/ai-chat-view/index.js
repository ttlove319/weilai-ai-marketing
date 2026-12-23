Component({
  properties: {
    floating: { type: Boolean, value: false },
    messages: { type: Array, value: [] },
    inputText: {
      type: String,
      value: '',
      observer(value) {
        if (value !== this.data.localInputText) this.setData({ localInputText: value || '' });
      }
    },
    isLoading: { type: Boolean, value: false },
    scrollToView: { type: String, value: '' },
    scrollTop: { type: Number, value: 0 },
    currentSuggestions: { type: Array, value: [] },
    quickActions: { type: Array, value: [] },
    assistantPortrait: { type: String, value: '' },
    statusBarHeight: { type: Number, value: 0 },
    navRightMargin: { type: Number, value: 0 },
    menuButtonHeight: { type: Number, value: 32 }
    ,menuButtonTop: { type: Number, value: 24 }
  },
  data: {
    localInputText: ''
  },
  methods: {
    emit(name, detail = {}) {
      this.triggerEvent(name, detail, { bubbles: false, composed: true });
    },
    emitClose() { this.emit('close'); },
    emitClear() { this.emit('clear'); },
    emitRefresh() { this.emit('refresh'); },
    emitInput(e) {
      const value = e.detail.value || '';
      this.setData({ localInputText: value });
      this.emit('input', { value });
    },
    emitSend() { this.emit('send', { text: String(this.data.localInputText || '').trim() }); },
    emitSuggestion(e) { this.emit('suggestion', { text: e.currentTarget.dataset.text || '' }); },
    emitQuick(e) { this.emit('quick', { prompt: e.currentTarget.dataset.prompt || '' }); },
    emitTts(e) { this.emit('tts', { text: e.currentTarget.dataset.text || '' }); },
    emitPublish(e) { this.emit('publish', { text: e.currentTarget.dataset.text || '' }); }
  }
});
