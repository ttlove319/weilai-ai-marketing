"use client";

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Database, Server, User, CheckCircle2, AlertCircle, Rocket, Loader2, ArrowRight, ArrowLeft } from 'lucide-react';
import { toast } from 'react-hot-toast';

export default function InstallPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [validatingStep, setValidatingStep] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installStatus, setInstallStatus] = useState<string>('');
  const [installError, setInstallError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    checkInstallStatus();
  }, []);

  const checkInstallStatus = async () => {
    try {
      const res = await fetch('/api/install');
      const data = await res.json();
      if (data.installed) {
        setIsInstalled(true);
      }
    } catch (error) {
      console.error('Failed to check install status:', error);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [logs]);

  const [formData, setFormData] = useState({
    // Database
    db_host: 'localhost',
    db_port: '3306',
    db_user: '',
    db_pass: '',
    db_name: 'ai_weilai_wang',
    // Site
    site_name: '未来已来 AI 门户',
    site_url: '',
    // Admin
    admin_user: 'admin',
    admin_pass: '',
    admin_email: '',
  });

  const nextStep = async () => {
    if (step === 1) {
      // Validate Database Connection
      if (!formData.db_host || !formData.db_port || !formData.db_user || !formData.db_pass || !formData.db_name) {
        toast.error('请填写完整的数据库信息');
        return;
      }
      
      setValidatingStep(true);
      try {
        const res = await fetch('/api/install/check-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        const data = await res.json();
        
        if (!res.ok) {
          throw new Error(data.error || '数据库连接失败');
        }
        
        toast.success(data.message || '数据库连接成功');
        setStep(s => s + 1);
      } catch (error: any) {
        toast.error(error.message);
      } finally {
        setValidatingStep(false);
      }
    } else if (step === 2) {
      // Validate Site Info
      if (!formData.site_name) {
        toast.error('请填写站点名称');
        return;
      }
      if (formData.site_url && !formData.site_url.startsWith('http')) {
        toast.error('站点 URL 必须以 http:// 或 https:// 开头');
        return;
      }
      setStep(s => s + 1);
    } else {
      setStep(s => s + 1);
    }
  };
  const prevStep = () => setStep(s => s - 1);

  const handleInstall = async () => {
    if (!formData.db_user || !formData.db_pass || !formData.db_name) {
      toast.error('请填写完整的数据库信息');
      setStep(1);
      return;
    }
    if (!formData.admin_pass) {
      toast.error('请设置管理员密码');
      setStep(3);
      return;
    }

    try {
      setLoading(true);
      setInstallError(null);
      setInstallStatus('正在连接数据库并保存配置...');
      setLogs(['开始安装...']);
      
      const res = await fetch('/api/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      // Handle JSON error response (e.g. lock file exists)
      const contentType = res.headers.get('content-type');
      if (!res.ok && contentType && contentType.includes('application/json')) {
        const data = await res.json();
        if (res.status === 400 && data.error && data.error.includes('系统已安装')) {
          setIsInstalled(true);
          return;
        }
        throw new Error(data.error || '安装失败');
      }

      if (!res.body) throw new Error('无法连接到服务器');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let success = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const text = decoder.decode(value);
        const lines = text.split('\n');
        
        for (const line of lines) {
          if (!line.trim()) continue;
          
          setLogs(prev => [...prev, line]);
          setInstallStatus(line.replace(/^\[.*?\]\s*/, '')); // Remove [INFO] etc for status text

          if (line.includes('SUCCESS: 安装成功')) {
            success = true;
          }
          if (line.startsWith('ERROR:')) {
            throw new Error(line.substring(7));
          }
        }
      }
      
      if (success) {
        setInstallStatus('安装成功！正在跳转到后台...');
        toast.success('安装成功');
        setTimeout(() => {
          router.push('/admin/login');
        }, 2000);
      } else {
         if (!success && !logs.some(l => l.includes('ERROR'))) {
             // Stream finished but no success message and no explicit error
             // Could be a connection close
         }
      }

    } catch (error: any) {
      setInstallError(error.message);
      setInstallStatus('安装失败');
      setLogs(prev => [...prev, `ERROR: ${error.message}`]);
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="flex flex-col items-center">
          <Loader2 size={48} className="text-purple-500 animate-spin mb-4" />
          <p className="text-gray-400">正在检查系统环境...</p>
        </div>
      </div>
    );
  }

  if (isInstalled) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-gray-900/50 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 shadow-2xl text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-500/10 text-green-500 mb-6 border border-green-500/20">
            <CheckCircle2 size={40} />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">系统已安装</h1>
          <p className="text-gray-400 mb-8">
            检测到系统已经完成安装配置。为了安全起见，如需重新安装，请先删除服务器根目录下的 <code className="bg-gray-800 px-2 py-1 rounded text-gray-300 text-sm">install.lock</code> 文件。
          </p>
          <div className="space-y-4">
            <button
              onClick={() => router.push('/admin/login')}
              className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
            >
              前往管理后台
              <ArrowRight size={18} />
            </button>
            <button
              onClick={() => router.push('/')}
              className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold transition-all"
            >
              返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4 relative z-[9999]">
      <div className="max-w-2xl w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-purple-500/10 text-purple-500 mb-4 border border-purple-500/20">
            <Rocket size={32} className="animate-pulse" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">系统安装向导</h1>
          <p className="text-gray-400">欢迎使用，请按照步骤完成系统初始化配置</p>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-between mb-12 px-4">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center flex-1 last:flex-none">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                step >= s ? 'bg-purple-600 border-purple-600 text-white' : 'border-gray-800 text-gray-500'
              }`}>
                {step > s ? <CheckCircle2 size={20} /> : s}
              </div>
              {s < 3 && (
                <div className={`h-0.5 flex-1 mx-4 transition-all ${
                  step > s ? 'bg-purple-600' : 'bg-gray-800'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Form Content */}
        <div className="bg-gray-900/50 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
          {(loading || installError) && (
            <div className="absolute inset-0 z-50 bg-gray-950/95 backdrop-blur-sm flex flex-col p-8">
              {installError ? (
                <div className="flex flex-col items-center justify-center mb-6 h-full">
                  <div className="w-16 h-16 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center mb-4">
                    <AlertCircle size={32} />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">安装过程中出错</h3>
                  <p className="text-red-400 mb-6 text-center max-w-md">{installError}</p>
                  
                  <div className="w-full bg-black/50 rounded-xl border border-red-900/30 p-4 overflow-y-auto font-mono text-sm max-h-[200px] mb-6 text-left">
                    {logs.map((log, i) => (
                      <div key={i} className={`${
                        log.includes('ERROR') ? 'text-red-400' : 
                        log.includes('SUCCESS') ? 'text-green-400' : 
                        log.includes('[INFO]') ? 'text-blue-400' :
                        log.includes('---') ? 'text-purple-400 font-bold mt-2' : 'text-gray-400'
                      }`}>
                        {log}
                      </div>
                    ))}
                    <div ref={logsEndRef} />
                  </div>

                  <button
                    onClick={() => setInstallError(null)}
                    className="px-6 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-all"
                  >
                    返回修改配置
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col items-center justify-center mb-6">
                    <Loader2 size={48} className="text-purple-500 animate-spin mb-4" />
                    <p className="text-lg font-medium text-white mb-2">{installStatus}</p>
                    <p className="text-sm text-gray-400">正在进行深度安装检查，请勿关闭页面...</p>
                  </div>
                  
                  <div className="flex-1 bg-black/50 rounded-xl border border-gray-800 p-4 overflow-y-auto font-mono text-sm max-h-[300px]">
                    {logs.map((log, i) => (
                      <div key={i} className={`${
                        log.includes('ERROR') ? 'text-red-400' : 
                        log.includes('SUCCESS') ? 'text-green-400' : 
                        log.includes('[INFO]') ? 'text-blue-400' :
                        log.includes('---') ? 'text-purple-400 font-bold mt-2' : 'text-gray-400'
                      }`}>
                        {log}
                      </div>
                    ))}
                    <div ref={logsEndRef} />
                  </div>
                </>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <Database size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">数据库配置</h2>
                  <p className="text-sm text-gray-400">设置系统连接 MySQL 数据库的参数</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">数据库地址</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.db_host}
                    onChange={e => setFormData({...formData, db_host: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">端口</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.db_port}
                    onChange={e => setFormData({...formData, db_port: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">用户名</label>
                  <input
                    type="text"
                    placeholder="db_user"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.db_user}
                    onChange={e => setFormData({...formData, db_user: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">密码</label>
                  <input
                    type="password"
                    placeholder="db_password"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.db_pass}
                    onChange={e => setFormData({...formData, db_pass: e.target.value})}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-400">数据库名称</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                  value={formData.db_name}
                  onChange={e => setFormData({...formData, db_name: e.target.value})}
                />
              </div>

              <button
                onClick={nextStep}
                disabled={validatingStep}
                className={`w-full py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2 mt-8 ${validatingStep ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                {validatingStep ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    正在连接数据库...
                  </>
                ) : (
                  <>
                    下一步
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-green-500/10 text-green-500 flex items-center justify-center">
                  <Server size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">站点设置</h2>
                  <p className="text-sm text-gray-400">设置网站的基本显示信息</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">站点名称</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.site_name}
                    onChange={e => setFormData({...formData, site_name: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">站点 URL (可选)</label>
                  <input
                    type="text"
                    placeholder="https://example.com"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.site_url}
                    onChange={e => setFormData({...formData, site_url: e.target.value})}
                  />
                  <p className="text-xs text-gray-500 italic">部署主机的访问域名或 IP 地址</p>
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={prevStep}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft size={18} />
                  上一步
                </button>
                <button
                  onClick={nextStep}
                  className="flex-1 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                >
                  下一步
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <User size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">管理员设置</h2>
                  <p className="text-sm text-gray-400">创建首个超级管理员账号</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">用户名</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.admin_user}
                    onChange={e => setFormData({...formData, admin_user: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">管理员密码</label>
                  <input
                    type="password"
                    placeholder="设置强密码"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.admin_pass}
                    onChange={e => setFormData({...formData, admin_pass: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">邮箱 (可选)</label>
                  <input
                    type="email"
                    placeholder="admin@example.com"
                    className="w-full px-4 py-2.5 bg-gray-950 border border-gray-700 rounded-xl text-white focus:border-purple-500 outline-none transition-all"
                    value={formData.admin_email}
                    onChange={e => setFormData({...formData, admin_email: e.target.value})}
                  />
                </div>
              </div>

              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex gap-3">
                <AlertCircle className="text-amber-500 shrink-0" size={20} />
                <p className="text-xs text-amber-200/80">
                  点击“开始安装”后，系统将尝试连接数据库并执行初始化脚本。这可能需要一些时间，请耐心等待。
                </p>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={prevStep}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft size={18} />
                  上一步
                </button>
                <button
                  onClick={handleInstall}
                  className="flex-1 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-900/20"
                >
                  开始安装
                  <Rocket size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
