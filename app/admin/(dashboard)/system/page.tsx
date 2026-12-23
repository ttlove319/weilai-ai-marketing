import SystemTools from '../../components/SystemTools';

export default function SystemPage() {
  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-cyan-900/50 to-blue-900/50 border border-cyan-500/20 p-6">
        <div className="relative z-10">
          <h1 className="text-2xl font-bold text-white mb-1">系统工具</h1>
          <p className="text-gray-300 text-sm">缓存与服务控制，优化开发体验。</p>
        </div>
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-cyan-500/20 rounded-full blur-3xl"></div>
      </div>
      <SystemTools />
    </div>
  );
}

