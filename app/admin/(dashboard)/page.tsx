import { getContent } from '../../lib/content';
import { getVisitorStats } from '../../actions/track-visitor';
import { getMessageStats } from '../../actions/get-message-stats';
import { getArticleStats } from '../../actions/get-article-stats';
import { getRecentActivities } from '../../actions/get-recent-activities';
import { Layout, User, Activity, Code, Server, ArrowRight, Users, Clock, MessageSquare, FileText, Zap, Flame, BookOpen, Database, Globe } from 'lucide-react';
import SmartLink from '@/app/components/SmartLink';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AdminDashboard() {
  const content = await getContent();
  const visitorStats = await getVisitorStats();
  const messageStats = await getMessageStats();
  const articleStats = await getArticleStats();
  const recentActivities = await getRecentActivities();
  
  const stats = [
    { label: '总文章数', value: articleStats.totalArticles, icon: FileText, color: 'from-blue-500 to-cyan-500' },
    { label: '今日更新文章', value: articleStats.todayArticles, icon: Zap, color: 'from-purple-500 to-pink-500' },
    { label: '客服消息统计', value: messageStats.totalMessages, icon: MessageSquare, color: 'from-orange-500 to-red-500' },
    { label: '今日访客量', value: visitorStats.todayVisits, icon: Clock, color: 'from-green-500 to-emerald-500' },
    { label: '总访客量', value: visitorStats.totalVisits, icon: Users, color: 'from-indigo-500 to-blue-500' },
  ];

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'update': return <Activity size={16} className="text-blue-400" />;
      case 'hot': return <Flame size={16} className="text-orange-400" />;
      case 'thought': return <BookOpen size={16} className="text-purple-400" />;
      default: return <Activity size={16} className="text-gray-400" />;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'update': return 'bg-blue-500';
      case 'hot': return 'bg-orange-500';
      case 'thought': return 'bg-purple-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="space-y-5 md:space-y-8 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-purple-900/50 to-blue-900/50 border border-purple-500/20 p-6">
        <div className="relative z-10">
          <h1 className="text-2xl font-bold text-white mb-1">欢迎回来, Admin 👋</h1>
          <p className="text-gray-300 text-sm">这里是您的个人作品集控制台，您可以在这里管理所有内容。</p>
        </div>
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl"></div>
      </div>
      
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-6">
        {stats.map((stat) => {
            const Icon = stat.icon;
            let href = '#';
            if (stat.label.includes('文章')) href = '/admin/updates';
            if (stat.label.includes('消息')) href = '/admin/customer-service';
            if (stat.label.includes('访客')) href = '/admin/statistics';
            
            return (
              <SmartLink key={stat.label} href={href} className="bg-gray-900/90 backdrop-blur-sm p-4 md:p-6 rounded-xl border border-gray-800 hover:border-gray-700 transition-all hover:shadow-lg group block min-h-32">
                <div className="flex items-center justify-between mb-4">
                    <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.color} shadow-lg`}>
                        <Icon size={20} className="text-white" />
                    </div>
                </div>
                <h3 className="text-gray-400 text-sm font-medium">{stat.label}</h3>
                <p className="text-2xl font-bold text-white mt-1">{stat.value}</p>
              </SmartLink>
            )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
        <div className="bg-gray-900/90 backdrop-blur-sm p-4 md:p-6 rounded-xl border border-gray-800">
          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <Activity size={20} className="text-purple-500" />
            最近动态 (文章/热点/畅想)
          </h2>
          <div className="space-y-2">
             {recentActivities.map((activity) => (
                 <SmartLink key={activity.id} href={activity.href} className="flex min-h-11 items-center gap-3 rounded-lg border border-transparent p-2 transition-colors hover:border-gray-800 hover:bg-gray-800/90 active:bg-gray-800">
                     <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${getActivityColor(activity.type)}`} />
                     <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                         <div className="flex items-center gap-2 min-w-0 flex-1">
                           {getActivityIcon(activity.type)}
                           <span className="text-[10px] text-gray-400 bg-gray-800 px-1 py-0.5 rounded flex-shrink-0">{activity.source}</span>
                           {activity.isSticky && <span className="shrink-0 rounded bg-amber-500/10 px-1 py-0.5 text-[10px] text-amber-300">置顶</span>}
                           <h4 className="text-white text-sm font-medium truncate flex-1" title={activity.title || '无标题'}>
                               {activity.title || '无标题'}
                           </h4>
                        </div>
                         <p className="text-gray-500 text-xs whitespace-nowrap flex-shrink-0">{activity.date}</p>
                     </div>
                 </SmartLink>
             ))}
             {recentActivities.length === 0 && <p className="text-gray-500 text-sm">暂无动态</p>}
          </div>
          <div className="mt-4 flex gap-4 text-sm">
             <SmartLink href="/admin/updates" className="text-blue-400 hover:text-blue-300 transition-colors flex items-center">
               全部动态 <ArrowRight size={14} className="ml-1" />
             </SmartLink>
             <SmartLink href="/admin/hot-articles" className="text-orange-400 hover:text-orange-300 transition-colors flex items-center">
               全部热点 <ArrowRight size={14} className="ml-1" />
             </SmartLink>
             <SmartLink href="/admin/thoughts" className="text-purple-400 hover:text-purple-300 transition-colors flex items-center">
               全部畅想 <ArrowRight size={14} className="ml-1" />
             </SmartLink>
          </div>
        </div>

        <div className="bg-gray-900/90 backdrop-blur-sm p-4 md:p-6 rounded-xl border border-gray-800">
            <h2 className="text-xl font-bold text-white mb-4">快速操作</h2>
            <div className="grid grid-cols-2 gap-4">
            <SmartLink href="/admin/content" className="p-4 rounded-xl bg-gray-800/90 border border-gray-700/50 hover:bg-gray-800 hover:border-purple-500/50 transition-all group text-center">
                <Layout className="mx-auto mb-2 text-blue-400 group-hover:scale-110 transition-transform" size={24} />
                <span className="text-sm font-medium text-gray-300 group-hover:text-white">编辑首页内容</span>
            </SmartLink>
            <SmartLink href="/admin/updates" className="p-4 rounded-xl bg-gray-800/90 border border-gray-700/50 hover:bg-gray-800 hover:border-purple-500/50 transition-all group text-center">
                <Activity className="mx-auto mb-2 text-green-400 group-hover:scale-110 transition-transform" size={24} />
                <span className="text-sm font-medium text-gray-300 group-hover:text-white">发布新动态</span>
            </SmartLink>
            <SmartLink href="/admin/settings" className="p-4 rounded-xl bg-gray-800/90 border border-gray-700/50 hover:bg-gray-800 hover:border-purple-500/50 transition-all group text-center">
                <Code className="mx-auto mb-2 text-purple-400 group-hover:scale-110 transition-transform" size={24} />
                <span className="text-sm font-medium text-gray-300 group-hover:text-white">SEO 设置</span>
            </SmartLink>
            <SmartLink href="/admin/system" className="p-4 rounded-xl bg-gray-800/90 border border-gray-700/50 hover:bg-gray-800 hover:border-purple-500/50 transition-all group text-center">
                <Server className="mx-auto mb-2 text-yellow-400 group-hover:scale-110 transition-transform" size={24} />
                <span className="text-sm font-medium text-gray-300 group-hover:text-white">系统工具</span>
            </SmartLink>
            </div>
        </div>
      </div>

      <div className="bg-gray-900/90 backdrop-blur-sm p-6 rounded-xl border border-gray-800">
        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <Server size={20} className="text-cyan-400" />
            系统信息
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-gray-800/90 border border-gray-700/30">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded bg-blue-500/10">
                        <Globe size={18} className="text-blue-400" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-300">开发框架</p>
                        <p className="text-xs text-gray-500">Framework</p>
                    </div>
                </div>
                <span className="text-sm font-bold text-white bg-blue-500/20 px-2 py-1 rounded border border-blue-500/30">Next.js 15+</span>
            </div>
            
            <div className="flex items-center justify-between p-3 rounded-lg bg-gray-800/90 border border-gray-700/30">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded bg-purple-500/10">
                        <Code size={18} className="text-purple-400" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-300">编程语言</p>
                        <p className="text-xs text-gray-500">Language</p>
                    </div>
                </div>
                <span className="text-sm font-bold text-white bg-purple-500/20 px-2 py-1 rounded border border-purple-500/30">TypeScript</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-gray-800/90 border border-gray-700/30">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded bg-green-500/10">
                                <Database size={18} className="text-green-400" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-300">数据库</p>
                                <p className="text-xs text-gray-500">Database</p>
                            </div>
                        </div>
                        <span className="text-sm font-bold text-white bg-green-500/20 px-2 py-1 rounded border border-green-500/30">MySQL / Prisma</span>
                    </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-gray-800/90 border border-gray-700/30">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded bg-orange-500/10">
                        <Flame size={18} className="text-orange-400" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-300">UI 框架</p>
                        <p className="text-xs text-gray-500">Styling</p>
                    </div>
                </div>
                <span className="text-sm font-bold text-white bg-orange-500/20 px-2 py-1 rounded border border-orange-500/30">Tailwind CSS</span>
            </div>
        </div>
      </div>
    </div>
  );
}
