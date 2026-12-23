"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const destination = submitter?.value === 'dashboard' ? '/admin' : '/admin/customer-service';

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (res.ok) {
        // Store auth state locally for client-side checks
        if (typeof window !== 'undefined') {
          localStorage.setItem('isAuthenticated', 'true');
          localStorage.setItem('adminUser', username);
        }
        router.push(destination);
      } else if (res.status === 401) {
        setError('用户名或密码错误');
      } else {
        setError('服务不可用，请稍后重试');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('连接服务器失败，请检查网络');
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center bg-gray-950 px-5 py-[max(2rem,env(safe-area-inset-top))]">
      <div className="w-full max-w-md space-y-8 bg-gray-950 sm:bg-gray-900 sm:p-8 sm:rounded-xl sm:border sm:border-gray-800 sm:shadow-2xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-white">后台登录</h2>
          <p className="mt-2 text-gray-400">请输入管理员账号和密码以继续</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full min-h-14 px-4 py-3 bg-gray-900 sm:bg-gray-950 border border-gray-700 sm:border-gray-800 rounded-xl text-base text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition mb-4"
              placeholder="请输入管理员名称"
              required
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-14 px-4 py-3 bg-gray-900 sm:bg-gray-950 border border-gray-700 sm:border-gray-800 rounded-xl text-base text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition"
              placeholder="请输入密码"
              required
            />
          </div>

          {error && (
            <div className="text-red-400 text-sm text-center bg-red-500/10 py-2 rounded">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <button type="submit" value="messages" className="w-full min-h-14 py-3 px-4 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold rounded-xl hover:opacity-90 transition-opacity">登录并进入消息</button>
            <button type="submit" value="dashboard" className="w-full min-h-12 py-3 px-4 bg-gray-800 text-gray-200 font-semibold rounded-xl hover:bg-gray-700 transition-colors">登录并进入控制台</button>
          </div>
        </form>
      </div>
    </div>
  );
}
