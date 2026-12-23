"use client";

import { useState, useEffect } from 'react';
import { ArrowUpCircle, RefreshCw, CheckCircle2, AlertCircle, Clock, GitBranch, Terminal, Loader2, History, FileText } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface UpgradeInfo {
  current: string;
  remote: string;
  hasUpdate: boolean;
  history: string[];
  recentLogs?: {
    hash: string;
    subject: string;
    date: string;
    author: string;
  }[];
}

interface UpgradeHistory {
  id: string;
  date: string;
  version: string;
  content: string;
}

// 简单的汉化处理
const translateCommit = (subject: string) => {
  let translated = subject;
  
  const prefixes: Record<string, string> = {
    'feat:': '✨ 新增功能:',
    'fix:': '🐛 修复问题:',
    'docs:': '📝 文档更新:',
    'style:': '💄 样式调整:',
    'refactor:': '♻️ 代码重构:',
    'perf:': '⚡️ 性能优化:',
    'test:': '✅ 测试相关:',
    'chore:': '🔧 构建/工具:',
    'revert:': '⏪ 回退代码:',
    'merge:': '🔀 合并分支:'
  };

  for (const [key, value] of Object.entries(prefixes)) {
    if (translated.toLowerCase().startsWith(key)) {
      translated = translated.replace(new RegExp(`^${key}`, 'i'), value);
      break;
    }
  }

  return translated;
};

export default function UpgradePage() {
  const [info, setInfo] = useState<UpgradeInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [upgradeHistory, setUpgradeHistory] = useState<UpgradeHistory[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');

  useEffect(() => {
    fetchInfo();
    fetchHistory();
    
    // Check if system was just upgraded
    const justUpgraded = localStorage.getItem('system_upgrade_success');
    if (justUpgraded) {
      handleUpgradeSuccess();
    }
  }, []);

  useEffect(() => {
    if (countdown > 1) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (countdown === 1) {
      const checkServer = async () => {
        try {
          const res = await fetch('/api/admin/system/upgrade/status');
          if (res.ok) {
            window.location.reload();
          } else {
            setTimeout(checkServer, 2000);
          }
        } catch (e) {
          setTimeout(checkServer, 2000);
        }
      };
      checkServer();
    }
  }, [countdown]);

  const handleUpgradeSuccess = async () => {
    localStorage.removeItem('system_upgrade_success');
    toast.success('系统升级成功！已更新到最新版本。', {
      duration: 5000,
      icon: '🎉',
      style: {
        background: '#10B981',
        color: '#fff',
      },
    });

    // Record this upgrade to history
    // Since info might be outdated or reset, we fetch the latest logs to get content
    try {
      const res = await fetch('/api/admin/system/upgrade');
      const data = await res.json();
      
      // Get the latest commit as content
      const latestLog = data.recentLogs?.[0];
      if (latestLog) {
        await fetch('/api/admin/system/upgrade/history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            version: latestLog.hash,
            content: translateCommit(latestLog.subject)
          })
        });
        fetchHistory(); // Refresh history list
      }
    } catch (e) {
      console.error('Failed to record upgrade history', e);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/admin/system/upgrade/history');
      if (res.ok) {
        const data = await res.json();
        setUpgradeHistory(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Failed to fetch upgrade history', e);
    }
  };

  const fetchInfo = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/system/upgrade');
      if (!res.ok) throw new Error('Failed to fetch upgrade info');
      const data = await res.json();
      setInfo(data);
    } catch (error) {
      toast.error('获取版本信息失败');
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async () => {
    if (!confirm('系统将执行代码拉取、环境更新、数据库迁移和重新构建，期间网站可能暂时无法访问。确定要开始吗？')) return;

    try {
      setUpgrading(true);
      setProgress(0);
      setStatusMessage('正在初始化...');

      const res = await fetch('/api/admin/system/upgrade', { method: 'POST' });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || '升级失败');

      toast.success(data.message);
      
      let lastProgress = 0;
      
      // Start polling
      const interval = setInterval(async () => {
        try {
          const statusRes = await fetch('/api/admin/system/upgrade/status');
          const statusData = await statusRes.json();
          
          // Check for restart completion (progress reset to 0 after being high)
          if (lastProgress > 50 && statusData.progress === 0) {
            clearInterval(interval);
            toast.success('系统重启完成，页面即将刷新');
            localStorage.setItem('system_upgrade_success', 'true');
            setCountdown(5);
            return;
          }

          lastProgress = statusData.progress;
          setProgress(statusData.progress);
          setStatusMessage(statusData.message);
          
          if (statusData.status === 'error') {
            clearInterval(interval);
            setUpgrading(false);
            toast.error(statusData.message || '升级过程中发生错误');
          }
          
          if (statusData.progress >= 95) {
            clearInterval(interval);
            toast.success('服务重启中，页面即将刷新');
            // Set flag for success message on reload
            localStorage.setItem('system_upgrade_success', 'true');
            setCountdown(10); // Short countdown for reload
          }
        } catch (e) {
          // Ignore errors during restart
        }
      }, 1000);

    } catch (error: any) {
      toast.error(error.message);
      setUpgrading(false);
    }
  };

  return (
    <div className="space-y-5 md:space-y-6 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ArrowUpCircle className="text-purple-500" />
            系统一键升级
          </h1>
          <p className="text-gray-400 text-sm mt-1">检查并同步远程仓库的最新的系统代码和功能</p>
        </div>
        <button
          onClick={fetchInfo}
          disabled={loading || upgrading}
          className="p-2 text-gray-400 hover:text-white bg-gray-900/90 border border-gray-800 rounded-xl transition-all"
        >
          <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        {/* Version Status */}
        <div className="md:col-span-2 space-y-6">
          <div className="bg-gray-900/90 backdrop-blur-xl border border-gray-800 rounded-2xl p-4 md:p-6">
            <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <GitBranch size={20} className="text-blue-400" />
              版本状态
            </h2>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 gap-4">
                <Loader2 className="text-purple-500 animate-spin" size={32} />
                <p className="text-gray-500">正在检查更新...</p>
              </div>
            ) : info ? (
              <div className="space-y-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-around">
                  <div className="text-center space-y-2">
                    <p className="text-xs text-gray-500 uppercase tracking-wider">当前版本 (Local)</p>
                    <div className="font-mono text-lg text-gray-300 bg-gray-950 px-4 py-2 rounded-xl border border-gray-800">
                      {info.current.substring(0, 7)}
                    </div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className={`h-px w-24 ${info.hasUpdate ? 'bg-amber-500' : 'bg-green-500'}`} />
                    {info.hasUpdate ? (
                      <span className="text-[10px] text-amber-500 font-bold mt-1">发现新版本</span>
                    ) : (
                      <span className="text-[10px] text-green-500 font-bold mt-1">已是最新</span>
                    )}
                  </div>
                  <div className="text-center space-y-2">
                    <p className="text-xs text-gray-500 uppercase tracking-wider">最新版本 (Remote)</p>
                    <div className="font-mono text-lg text-purple-400 bg-gray-950 px-4 py-2 rounded-xl border border-purple-900/20">
                      {info.remote.substring(0, 7)}
                    </div>
                  </div>
                </div>

                {info.hasUpdate ? (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex gap-3">
                    <AlertCircle className="text-amber-500 shrink-0" size={20} />
                    <div>
                      <p className="text-sm text-amber-200 font-medium">检测到可用更新</p>
                      <p className="text-xs text-amber-200/60 mt-1">建议您在系统空闲时段进行升级，升级过程大约需要 1-3 分钟。</p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 flex gap-3">
                    <CheckCircle2 className="text-green-500 shrink-0" size={20} />
                    <div>
                      <p className="text-sm text-green-200 font-medium">系统运行在最新版本</p>
                      <p className="text-xs text-green-200/60 mt-1">您的系统已同步到 GitHub 仓库的最新的提交。</p>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleUpgrade}
                  disabled={!info.hasUpdate || upgrading}
                  className={`w-full py-4 rounded-xl font-bold transition-all flex flex-col items-center justify-center gap-2 shadow-lg ${
                    info.hasUpdate && !upgrading
                      ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-900/20'
                      : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  {upgrading ? (
                    <div className="w-full px-4">
                      <div className="flex justify-between text-xs text-purple-200 mb-1">
                        <span>{statusMessage}</span>
                        <span>{progress}%</span>
                      </div>
                      <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-purple-400 transition-all duration-500 ease-out"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <ArrowUpCircle size={20} />
                      立即执行一键升级
                    </div>
                  )}
                </button>
              </div>
            ) : null}
          </div>

          {/* Commit History */}
          <div className="bg-gray-900/90 backdrop-blur-xl border border-gray-800 rounded-2xl p-4 md:p-6">
            <div className="flex items-center gap-3 mb-6 overflow-x-auto">
              <button
                onClick={() => setActiveTab('pending')}
                className={`flex items-center gap-2 text-lg font-bold transition-colors ${
                  activeTab === 'pending' ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                <Terminal size={20} className={activeTab === 'pending' ? 'text-purple-400' : ''} />
                待更新日志
              </button>
              <div className="w-px h-6 bg-gray-800" />
              <button
                onClick={() => setActiveTab('history')}
                className={`flex items-center gap-2 text-lg font-bold transition-colors ${
                  activeTab === 'history' ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                <History size={20} className={activeTab === 'history' ? 'text-blue-400' : ''} />
                历史更新记录
              </button>
            </div>

            <div className="max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {activeTab === 'pending' ? (
                <div className="space-y-4">
                  {info?.history && info.history.length > 0 ? (
                    info.history.map((log, i) => (
                      <div key={i} className="flex gap-4 group">
                        <div className="w-1.5 h-1.5 rounded-full bg-gray-700 mt-2 group-hover:bg-purple-500 transition-colors shrink-0" />
                        <p className="text-sm text-gray-400 font-mono group-hover:text-gray-200 transition-colors break-all">
                          {translateCommit(log)}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-center py-10 text-gray-600 text-sm italic">暂无待更新记录</p>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {upgradeHistory.length > 0 ? (
                    upgradeHistory.map((record) => (
                      <div key={record.id} className="relative pl-6 border-l border-gray-800 pb-6 last:pb-0 last:border-0">
                        <div className="absolute left-[-5px] top-0 w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-gray-900" />
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span>{new Date(record.date).toLocaleString()}</span>
                            <span className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">
                              {record.version.substring(0, 7)}
                            </span>
                          </div>
                          <p className="text-sm text-gray-200 mt-1 font-medium">{record.content}</p>
                        </div>
                      </div>
                    ))
                  ) : info?.recentLogs && info.recentLogs.length > 0 ? (
                    // Fallback to git logs if no history file yet
                    info.recentLogs.map((log) => (
                      <div key={log.hash} className="relative pl-6 border-l border-gray-800 pb-6 last:pb-0 last:border-0">
                        <div className="absolute left-[-5px] top-0 w-2.5 h-2.5 rounded-full bg-gray-700 ring-4 ring-gray-900" />
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span>{log.date}</span>
                            <span className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">
                              {log.hash.substring(0, 7)}
                            </span>
                            <span>@{log.author}</span>
                          </div>
                          <p className="text-sm text-gray-400 mt-1">{translateCommit(log.subject)}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center py-10 text-gray-600 text-sm italic">暂无历史记录</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Upgrade Sidebar / Tips */}
        <div className="space-y-6">
          <div className="bg-gray-900/90 backdrop-blur-xl border border-gray-800 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-gray-300 mb-4 flex items-center gap-2">
              <Clock size={16} className="text-amber-500" />
              升级注意事项
            </h3>
            <ul className="space-y-3">
              <li className="text-xs text-gray-400 leading-relaxed flex gap-2">
                <span className="text-purple-500">•</span>
                升级前请确保数据库已备份。
              </li>
              <li className="text-xs text-gray-400 leading-relaxed flex gap-2">
                <span className="text-purple-500">•</span>
                升级将拉取远程 `main` 分支的最新的代码。
              </li>
              <li className="text-xs text-gray-400 leading-relaxed flex gap-2">
                <span className="text-purple-500">•</span>
                构建过程会消耗服务器 CPU 和内存资源。
              </li>
              <li className="text-xs text-gray-400 leading-relaxed flex gap-2">
                <span className="text-purple-500">•</span>
                PM2 会在构建完成后自动重启应用。
              </li>
            </ul>
          </div>

          {countdown > 0 && (
            <div className="bg-purple-600/10 border border-purple-500/20 rounded-2xl p-6 text-center animate-pulse">
              <p className="text-sm text-purple-400 font-bold mb-2">正在执行后端构建...</p>
              <div className="text-3xl font-mono text-white mb-2">{countdown}s</div>
              <p className="text-[10px] text-gray-500">倒计时结束后页面将自动刷新</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
