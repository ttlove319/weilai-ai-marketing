'use client';

import Link from 'next/link';
import { Sparkles, MessageSquare, Mic, User } from 'lucide-react';

export default function AIInteractionDashboard() {
  return (
    <div className="px-4 py-4 md:p-8 max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-2">AI交互系统概览</h1>
      <p className="text-gray-400 mb-8">统一管理全站AI语音交互、数字人形象及对话策略</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
        <Link href="/admin/ai-interaction/avatar" className="group bg-gray-900/90 border border-gray-800 rounded-2xl p-6 hover:border-purple-500/50 transition-all hover:shadow-lg hover:shadow-purple-900/10">
          <div className="w-12 h-12 bg-purple-500/10 rounded-xl flex items-center justify-center text-purple-400 mb-4 group-hover:scale-110 transition-transform">
            <User size={24} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">动态头像配置</h3>
          <p className="text-gray-400 text-sm">
            设置AI助手在聆听、思考、说话时的视觉表现，支持视频与图片序列。
          </p>
        </Link>

        <Link href="/admin/ai-interaction/keywords" className="group bg-gray-900/90 border border-gray-800 rounded-2xl p-6 hover:border-blue-500/50 transition-all hover:shadow-lg hover:shadow-blue-900/10">
          <div className="w-12 h-12 bg-blue-500/10 rounded-xl flex items-center justify-center text-blue-400 mb-4 group-hover:scale-110 transition-transform">
            <Mic size={24} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">关键词唤醒</h3>
          <p className="text-gray-400 text-sm">
            配置特定的语音指令，触发页面跳转、弹窗或其他自定义操作。
          </p>
        </Link>

        <Link href="/admin/ai-interaction/prompts" className="group bg-gray-900/90 border border-gray-800 rounded-2xl p-6 hover:border-green-500/50 transition-all hover:shadow-lg hover:shadow-green-900/10">
          <div className="w-12 h-12 bg-green-500/10 rounded-xl flex items-center justify-center text-green-400 mb-4 group-hover:scale-110 transition-transform">
            <MessageSquare size={24} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Prompt 模板库</h3>
          <p className="text-gray-400 text-sm">
            管理不同场景下的对话模板（客服、营销、专业等），定制AI人格。
          </p>
        </Link>
      </div>

      <div className="mt-12 bg-gray-900/90 rounded-2xl p-8 border border-gray-800">
        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <Sparkles size={20} className="text-yellow-500" />
          系统状态
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-400">服务状态</span>
              <span className="text-green-400 flex items-center gap-1.5">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                运行中
              </span>
            </div>
            <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden">
              <div className="w-full h-full bg-green-500 rounded-full"></div>
            </div>
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-400">调用配额 (Doubao API)</span>
              <span className="text-blue-400">充足</span>
            </div>
            <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden">
              <div className="w-[80%] h-full bg-blue-500 rounded-full"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
