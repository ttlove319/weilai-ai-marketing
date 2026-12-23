'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const Button = ({
  onClick,
  children,
  color = 'gray',
}: {
  onClick: () => void;
  children: React.ReactNode;
  color?: 'gray' | 'blue' | 'orange' | 'purple' | 'green';
}) => {
  const colorMap: Record<string, string> = {
    gray: 'bg-gray-800/90 border-gray-700/50 hover:bg-gray-800 hover:border-gray-600/70',
    blue: 'bg-blue-900/90 border-blue-700/30 hover:bg-blue-900/90 hover:border-blue-600/50',
    orange:
      'bg-orange-900/90 border-orange-700/30 hover:bg-orange-900/90 hover:border-orange-600/50',
    purple:
      'bg-purple-900/90 border-purple-700/30 hover:bg-purple-900/90 hover:border-purple-600/50',
    green:
      'bg-green-900/90 border-green-700/30 hover:bg-green-900/90 hover:border-green-600/50',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={`p-4 rounded-xl border transition-all group text-left ${colorMap[color]} w-full`}
    >
      {children}
    </button>
  );
};

export default function SystemTools() {
  const [message, setMessage] = useState<string>('');
  const [devNoCache, setDevNoCache] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const router = useRouter();
  
  useEffect(() => {
    try {
      const has = document.cookie.split(';').some(c => c.trim().startsWith('dev_nocache=1'));
      setDevNoCache(has);
    } catch {}
  }, []);

  const callApi = async (url: string, body?: any) => {
    if (busy) return;
    setBusy(true);
    setMessage('执行中...');
    console.log(`Calling API: ${url}`, body);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      console.log('API Response:', data);
      setMessage(data.message || '操作完成');
      if (typeof data.enabled === 'boolean') {
        setDevNoCache(data.enabled);
      }
      router.refresh();
    } catch (e) {
      console.error('API Error:', e);
      setMessage('操作失败: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  const confirmAndCall = (message: string, url: string, body?: any) => {
    if (window.confirm(message)) void callApi(url, body);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="space-y-4">
        <Button color="blue" onClick={() => confirmAndCall('确定深度清理全站缓存吗？', '/api/admin/system/cache', { action: 'clearAll' })}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">深度清理缓存</p>
              <p className="text-xs text-gray-400">revalidatePath('/', 'layout')</p>
            </div>
            <span className="text-xs text-blue-300">全站</span>
          </div>
        </Button>

        <Button
          color="orange"
          onClick={() =>
            confirmAndCall('确定重新验证首页缓存吗？', '/api/admin/system/cache', {
              action: 'revalidatePath',
              path: '/',
              type: 'page',
            })
          }
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">重新验证首页</p>
              <p className="text-xs text-gray-400">revalidatePath('/', 'page')</p>
            </div>
            <span className="text-xs text-orange-300">主页</span>
          </div>
        </Button>

        <Button
          color="purple"
          onClick={() =>
            confirmAndCall('确定使文章统计缓存标签失效吗？', '/api/admin/system/cache', {
              action: 'revalidateTag',
              tag: 'article-stats',
            })
          }
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">使文章统计标签失效</p>
              <p className="text-xs text-gray-400">revalidateTag('article-stats')</p>
            </div>
            <span className="text-xs text-purple-300">标签</span>
          </div>
        </Button>
        
        <Button
          color="purple"
          onClick={() =>
            confirmAndCall('确定使访客统计缓存标签失效吗？', '/api/admin/system/cache', {
              action: 'revalidateTag',
              tag: 'visitor-stats',
            })
          }
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">使访客统计标签失效</p>
              <p className="text-xs text-gray-400">revalidateTag('visitor-stats')</p>
            </div>
            <span className="text-xs text-purple-300">标签</span>
          </div>
        </Button>

        <Button
          color="green"
          onClick={() =>
            confirmAndCall('确定切换开发跳过缓存状态吗？', '/api/admin/system/cache', {
              action: 'toggleDevNoCache',
              enable: !devNoCache,
            })
          }
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">
                {devNoCache ? '关闭开发跳过缓存' : '开启开发跳过缓存'}
              </p>
              <p className="text-xs text-gray-400">设置 dev_nocache Cookie</p>
            </div>
            <span className="text-xs text-green-300">{devNoCache ? '已开启' : '未开启'}</span>
          </div>
        </Button>
      </div>

      <div className="space-y-4">
        <Button color="blue" onClick={() => confirmAndCall('确定无停机重载服务吗？', '/api/admin/system/reload')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">无停机重载服务</p>
              <p className="text-xs text-gray-400">pm2 reload ai-web-portal</p>
            </div>
            <span className="text-xs text-blue-300">PM2</span>
          </div>
        </Button>

        <Button color="orange" onClick={() => confirmAndCall('确定重启服务吗？短时间内可能无法访问。', '/api/admin/system/restart')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">重启服务</p>
              <p className="text-xs text-gray-400">pm2 restart ai-web-portal</p>
            </div>
            <span className="text-xs text-orange-300">PM2</span>
          </div>
        </Button>

        <div className="p-4 rounded-xl bg-gray-900/90 border border-gray-800">
          <p className="text-sm text-gray-300">状态</p>
          <p className="text-xs text-gray-400 mt-1">{busy ? '执行中...' : message || '就绪'}</p>
        </div>
      </div>
    </div>
  );
}
