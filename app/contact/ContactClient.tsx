'use client';

import { useEffect, useRef, useState, ElementType } from 'react';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  HelpCircle, 
  Mail, 
  Phone, 
  MapPin, 
  Send,
  Github,
  Linkedin,
  Twitter,
  MessageCircle,
  QrCode,
  Facebook,
  Instagram,
  Youtube,
  Globe,
  X,
  ChevronUp
} from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import DOMPurify from 'isomorphic-dompurify';
import { toast } from 'react-hot-toast';

interface Feature {
  icon?: string;
  title: string;
  description: string;
}

interface ContactPageData {
  title: string;
  content: string;
  features: string | Feature[];
}

const IconComponent = ({ name, size = 24, className }: { name?: string, size?: number, className?: string }) => {
  if (!name) return null;
  const Icon = (LucideIcons as unknown as Record<string, ElementType>)[name];
  if (!Icon) return <HelpCircle size={size} className={className} />;
  return <Icon size={size} className={className} />;
};

export default function ContactClient({ initialPage }: { initialPage?: ContactPageData | null }) {
  const [page, setPage] = useState<ContactPageData | null>(initialPage || null);
  const [loading, setLoading] = useState(!initialPage);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    message: ''
  });
  const [showModal, setShowModal] = useState(false);
  const [aiResponse, setAiResponse] = useState('');
  const [voiceHint, setVoiceHint] = useState('');
  const replyAudioRef = useRef<HTMLAudioElement | null>(null);
  const replyAudioUrlRef = useRef<string | null>(null);
  const replyTtsAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  // 来源追踪：/contact?from=gallery-28 等（只接受安全字符，避免注入）
  const [leadSource, setLeadSource] = useState('');
  const [leadSourceTitle, setLeadSourceTitle] = useState('');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      replyTtsAbortRef.current?.abort();
      replyAudioRef.current?.pause();
      if (replyAudioUrlRef.current) URL.revokeObjectURL(replyAudioUrlRef.current);
      replyAudioRef.current = null;
      replyAudioUrlRef.current = null;
    };
  }, []);

  const speakReplyWithBrowser = (text: string) => {
    if (!mountedRef.current || !('speechSynthesis' in window)) return false;
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      window.speechSynthesis.speak(utterance);
      setVoiceHint('已切换为浏览器语音播放');
      return true;
    } catch {
      return false;
    }
  };

  const playReplyVoice = async (text: string) => {
    const spokenText = text.trim();
    if (!spokenText || !mountedRef.current) return;

    replyTtsAbortRef.current?.abort();
    replyAudioRef.current?.pause();
    if (replyAudioUrlRef.current) URL.revokeObjectURL(replyAudioUrlRef.current);
    replyAudioRef.current = null;
    replyAudioUrlRef.current = null;
    setVoiceHint('正在生成本条回复语音…');

    // The existing paid endpoint accepts up to 500 characters. Avoid multiple
    // paid calls for one form submission; long replies use the browser voice.
    if (spokenText.length > 500) {
      if (!speakReplyWithBrowser(spokenText)) setVoiceHint('语音暂不可用，请查看文字回复');
      return;
    }

    const controller = new AbortController();
    replyTtsAbortRef.current = controller;
    try {
      const response = await fetch('/api/doubao-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: spokenText, voice: 'zh_female_wanwanxiaohe_moon_bigtts' }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('TTS unavailable');
      const blob = await response.blob();
      if (!blob.size || controller.signal.aborted || !mountedRef.current) return;

      const url = URL.createObjectURL(blob);
      const player = new Audio(url);
      let fallbackStarted = false;
      replyAudioUrlRef.current = url;
      replyAudioRef.current = player;
      const release = () => {
        URL.revokeObjectURL(url);
        if (replyAudioUrlRef.current === url) replyAudioUrlRef.current = null;
        if (replyAudioRef.current === player) replyAudioRef.current = null;
      };
      player.onended = release;
      player.onerror = () => {
        release();
        if (!fallbackStarted && mountedRef.current) {
          fallbackStarted = true;
          if (!speakReplyWithBrowser(spokenText)) setVoiceHint('语音播放失败，请查看文字回复');
        }
      };
      try {
        await player.play();
      } catch {
        release();
        fallbackStarted = true;
        throw new Error('Audio autoplay blocked');
      }
      if (mountedRef.current) setVoiceHint('正在播放本条回复');
    } catch {
      if (controller.signal.aborted || !mountedRef.current) return;
      if (!speakReplyWithBrowser(spokenText)) setVoiceHint('语音播放失败，请查看文字回复');
    } finally {
      if (replyTtsAbortRef.current === controller) replyTtsAbortRef.current = null;
    }
  };

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('from') || '';
    const from = /^[a-z0-9][a-z0-9_-]{0,47}$/i.test(raw) ? raw.toLowerCase() : '';
    if (!from) return;
    setLeadSource(from);
    const m = /^gallery-(\d+)$/.exec(from);
    if (!m) return;
    const galleryId = m[1];
    setLeadSourceTitle(`图文 #${galleryId}`);
    fetch(`/api/gallery-stories?id=${galleryId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || String(d.id) !== galleryId || !d.title) return;
        const label = `图文 #${galleryId}「${String(d.title).slice(0, 40)}」`;
        setLeadSourceTitle(label);
        setFormData((prev) => (prev.message ? prev : { ...prev, message: `我想咨询${label}相关服务：` }));
      })
      .catch(() => {});
  }, []);
  
  useEffect(() => {
    if (initialPage) return;
    (async () => {
        try {
            const res = await fetch('/api/single-pages/contact-me');
            if (res.ok) {
                const data = await res.json();
                setPage(data);
            } else {
                // Default content if not found
                setPage({
                title: '商务合作与内容反馈',
                content: '<p>欢迎提交商务合作、内容建议、版权问题或工具使用反馈。</p>',
                features: []
                });
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    })();
  }, [initialPage]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    try {
        const messageText = `[联系页面表单]
姓名：${formData.name}
电话：${formData.phone}
留言：${formData.message}${leadSource ? `
来源：${leadSource}${leadSourceTitle ? `（${leadSourceTitle}）` : ''}` : ''}`;

        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                text: messageText,
                scene: 'customer_service', // Use customer service scene to notify admin
                context: {
                    page: leadSource ? `/contact?from=${leadSource}` : '/contact',
                    source: 'contact_form',
                    ...(leadSource ? { from: leadSource } : {})
                }
            })
        });

        if (res.ok) {
            const data = await res.json();
            const replyText = data.text || '消息已发送，我们会尽快联系您！';
            setAiResponse(replyText);
            setVoiceHint('');
            setShowModal(true);
            setFormData({ name: '', phone: '', message: '' });
            void playReplyVoice(replyText);
        } else {
            const error = await res.json();
            toast.error(error.error || '发送失败，请稍后重试');
        }
    } catch (error) {
        console.error('Submit error:', error);
        toast.error('发送出错，请检查网络');
    } finally {
        setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#02103d] text-white">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-400">Loading...</p>
      </div>
    </div>
  );
  
  if (!page) return (
    <div className="min-h-screen flex items-center justify-center bg-[#02103d] text-white">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Page not found</h2>
        <p className="text-gray-400">Unable to load contact information.</p>
      </div>
    </div>
  );

  // Animation variants
  const container: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const item: Variants = {
    hidden: { opacity: 0, y: 20 },
    show: { 
      opacity: 1, 
      y: 0,
      transition: {
        type: "spring",
        stiffness: 50,
        damping: 20
      }
    }
  };

  // Parse features
  let features: Feature[] = [];
  try {
    if (page.features) {
      features = typeof page.features === 'string' ? JSON.parse(page.features) : page.features;
    }
  } catch (e) {
    console.error('Error parsing features:', e);
  }

  // Categorize features based on icons
  const introFeature = features.find(f => f.icon === 'Sparkles') || {
    title: "让我们一起创造精彩",
    description: "无论您是需要一个全新的网站，还是想要改进现有的项目，我都很有意愿帮助您实现目标。让我们一起将您的想法变为现实！"
  };

  const qrCodeFeature = features.find(f => f.icon === 'QrCode');
  
  const contactMethods = features.filter(f => ['Mail', 'Phone', 'MapPin'].includes(f.icon || ''));
  const socialLinks = features.filter(f => ['Github', 'Linkedin', 'Twitter', 'MessageCircle', 'Facebook', 'Instagram', 'Youtube', 'Globe'].includes(f.icon || ''));

  const getGradient = (iconName?: string) => {
    switch(iconName) {
      case 'Mail': return "from-blue-500 to-cyan-500";
      case 'Phone': return "from-purple-500 to-pink-500";
      case 'MapPin': return "from-amber-500 to-orange-500";
      default: return "from-gray-500 to-slate-500";
    }
  };

  return (
    <div className="contact-page min-h-screen text-white pt-24 pb-20 relative overflow-hidden bg-[#02103d]">
      {/* Background Decor */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)]"></div>
          
          <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-indigo-900/20 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '8s' }}></div>
          <div className="absolute bottom-[-20%] right-[-10%] w-[70%] h-[70%] bg-purple-900/20 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '10s' }}></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
         <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
         >
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-4 tracking-tight drop-shadow-2xl">
              {page.title}
            </h1>
            
            <div className="h-1 w-20 bg-gradient-to-r from-blue-500 to-purple-500 mx-auto rounded-full mb-6"></div>

            <div 
              className="text-gray-400 text-lg md:text-xl max-w-2xl mx-auto leading-relaxed" 
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(page.content || '') }} 
            />
         </motion.div>

         <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            {/* Left Column: Contact Info */}
            <motion.div 
              variants={container}
              initial="hidden"
              animate="show"
              className="space-y-8"
            >
              <motion.div variants={item} className="flex flex-col sm:flex-row gap-6 items-start">
                {qrCodeFeature?.description && (
                  <div className="w-[131px] h-[131px] bg-white p-2 rounded-xl shrink-0 flex items-center justify-center shadow-lg shadow-purple-500/10 overflow-hidden">
                      <img src={qrCodeFeature.description} alt={qrCodeFeature.title} className="w-full h-full object-contain" />
                  </div>
                )}
                <div>
                  <h2 className="contact-intro-title text-3xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                    {introFeature.title}
                  </h2>
                  <p className="contact-intro-copy text-gray-400 leading-relaxed text-lg mb-8">
                    {introFeature.description}
                  </p>
                </div>
              </motion.div>

              <div className="space-y-6">
                {contactMethods.map((method, index) => (
                  <motion.div 
                    key={index}
                    variants={item}
                    className="flex items-center gap-6 p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors group"
                  >
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${getGradient(method.icon)} flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                      <IconComponent name={method.icon} className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500 font-medium mb-1">{method.title}</p>
                      <p className="text-lg text-white font-semibold tracking-wide">{method.description}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {socialLinks.length > 0 && (
              <motion.div variants={item} className="pt-8">
                <p className="text-gray-500 mb-4 font-medium">关注我的社交媒体</p>
                <div className="flex gap-4 flex-wrap">
                  {socialLinks.map((link, index) => (
                    <a 
                      key={index}
                      href={link.description}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-3 rounded-full bg-slate-900 border border-slate-800 text-gray-400 hover:text-white hover:border-slate-600 hover:bg-slate-800 transition-all duration-300 flex items-center gap-2 font-medium"
                    >
                      <IconComponent name={link.icon} size={20} />
                      {link.title}
                    </a>
                  ))}
                </div>
              </motion.div>
              )}
            </motion.div>

            {/* Right Column: Contact Form */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4, duration: 0.8 }}
              className="contact-form-panel bg-slate-900/50 backdrop-blur-xl border border-white/10 p-8 md:p-10 rounded-3xl shadow-2xl"
            >
              <form onSubmit={handleSubmit} className="space-y-6">
                {leadSource && (
                  <div className="text-sm text-purple-200 bg-purple-500/10 border border-purple-500/30 rounded-xl px-4 py-3" data-lead-source={leadSource}>
                    咨询来源：{leadSourceTitle || leadSource}
                  </div>
                )}
                <input type="hidden" name="from" value={leadSource} />
                <div className="space-y-2">
                  <label htmlFor="name" className="text-sm font-medium text-gray-400 ml-1">姓名</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="您的姓名"
                    className="contact-form-field w-full px-5 py-4 bg-slate-950/50 border border-slate-800 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="phone" className="text-sm font-medium text-gray-400 ml-1">电话</label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="您的联系电话"
                    className="contact-form-field w-full px-5 py-4 bg-slate-950/50 border border-slate-800 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="message" className="text-sm font-medium text-gray-400 ml-1">留言</label>
                  <textarea
                    id="message"
                    name="message"
                    value={formData.message}
                    onChange={handleInputChange}
                    placeholder="请说明您的需求、预期目标和方便联系的时间…"
                    rows={5}
                    className="contact-form-field w-full px-5 py-4 bg-slate-950/50 border border-slate-800 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all resize-none"
                    required
                  ></textarea>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="contact-submit-safe w-full py-4 px-6 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-bold rounded-xl shadow-lg shadow-purple-500/25 transform hover:-translate-y-1 transition-all duration-300 flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <Send size={20} className="group-hover:translate-x-1 transition-transform" />
                  )}
                  {submitting ? '发送中...' : '发送消息'}
                </button>
              </form>
            </motion.div>
         </div>
      </div>

      {/* AI Response Modal */}
      <AnimatePresence>
        {showModal && (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm"
                onClick={() => setShowModal(false)}
            >
                <motion.div
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    className="bg-slate-900 border border-white/10 rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl relative overflow-hidden"
                    onClick={e => e.stopPropagation()}
                >
                    {/* Modal Background Decor */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/20 rounded-full blur-[50px] pointer-events-none"></div>
                    <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/20 rounded-full blur-[50px] pointer-events-none"></div>

                    <button 
                        onClick={() => setShowModal(false)}
                        className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-2 rounded-full"
                    >
                        <X size={20} />
                    </button>
                    
                    <div className="flex flex-col items-center text-center space-y-6 relative z-10">
                        <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-blue-500 rounded-full flex items-center justify-center shadow-lg shadow-purple-500/25 mb-2 animate-pulse">
                            <Sparkles size={40} className="text-white" />
                        </div>
                        
                        <div>
                            <h3 className="text-2xl font-bold text-white mb-2">消息已提交</h3>
                            <p className="text-gray-400 text-sm">感谢你的联系，我们会尽快处理。</p>
                            {voiceHint && <p className="mt-2 text-xs text-purple-300" aria-live="polite">{voiceHint}</p>}
                        </div>
                        
                        <div className="bg-white/5 rounded-2xl p-6 text-left w-full border border-white/5 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            <p className="text-gray-200 whitespace-pre-wrap leading-relaxed text-base">
                                {aiResponse}
                            </p>
                        </div>
                        
                        <button
                            onClick={() => setShowModal(false)}
                            className="w-full py-3.5 bg-gradient-to-r from-purple-500 to-blue-500 text-white font-bold rounded-xl hover:from-purple-600 hover:to-blue-600 transition-all shadow-lg shadow-purple-500/25"
                        >
                            我知道了
                        </button>
                    </div>
                </motion.div>
            </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
