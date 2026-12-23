import Link from 'next/link';
import type { Metadata } from 'next';

/**
 * 全局 404 页。
 * 注意：robots noindex 是必需的 —— 该应用存在 app/loading.tsx（流式渲染），
 * 在部分情况下 notFound() 无法改变已经发出的 200 响应头，页面会变成「软 404」。
 * 用 noindex 兜底，避免搜索引擎把这些空页当作有效内容收录。
 */
export const metadata: Metadata = {
  title: '页面不存在',
  description: '您访问的页面不存在或已下线。',
  robots: { index: false, follow: false, nocache: true },
};

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-[#02103d] px-6 py-24">
      <div className="text-center max-w-lg">
        <p className="text-7xl font-bold mb-6 bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
          404
        </p>
        <h1 className="text-2xl font-bold text-white mb-3">页面不存在或已下线</h1>
        <p className="text-gray-400 leading-relaxed mb-8">
          您访问的内容可能已被移除，或者链接地址有误。
        </p>
        <div className="flex items-center justify-center gap-4 flex-wrap">
          <Link
            href="/"
            className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-purple-500 to-blue-500 text-white font-medium hover:opacity-90 transition-opacity"
          >
            返回首页
          </Link>
          <Link
            href="/hot"
            className="px-6 py-2.5 rounded-lg border border-white/20 text-gray-300 hover:bg-white/5 transition-colors"
          >
            浏览资讯
          </Link>
        </div>
      </div>
    </div>
  );
}
