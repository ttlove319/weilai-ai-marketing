'use client';

import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Users, Clock, Globe, MapPin, Search, Link2 } from 'lucide-react';

interface StatisticsClientProps {
  stats: {
    totalVisits: number;
    uniqueVisitors: number;
    todayVisits: number;
    todayUniqueVisitors: number;
    filteredOut: number;
    recentVisitors: {
      id: number;
      visitTime: Date;
      ip: string;
      location: string | null;
      path: string;
      referer: string | null;
      /** 后端已归一化：本站来源为 null，表示直接访问 / 站内跳转 */
      refererHost?: string | null;
    }[];
    topPages: { path: string; count: number }[];
    /** 站外来源 Top（后端全量聚合，非最近 N 条） */
    topReferers?: { host: string; count: number; category: string }[];
    /** 来源类型占比：direct / search / social / external */
    refererCategories?: { key: string; count: number; percent: number }[];
    /** 搜索关键词 Top（后端从全量 referer 的查询参数解析所得） */
    topKeywords?: { keyword: string; engine: string; count: number }[];
    /** 各搜索引擎带来的可归因访问数 */
    keywordEngines?: { engine: string; count: number }[];
    /** 能解析出关键词的访问数 */
    keywordVisits?: number;
    /** 归为「搜索引擎」来源的访问总数，作为关键词覆盖率的分母 */
    searchVisits?: number;
    topLocations: { location: string; count: number }[];
    topLocationsToday: { location: string; count: number }[];
    topLocationsWeek: { location: string; count: number }[];
    topLocationsMonth: { location: string; count: number }[];
  };
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

/** 来源类型展示配置 */
const REFERER_META: Record<string, { label: string; bar: string; dot: string }> = {
  direct: { label: '直接访问', bar: 'bg-blue-500', dot: 'bg-blue-500' },
  search: { label: '搜索引擎', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  social: { label: '社交媒体', bar: 'bg-purple-500', dot: 'bg-purple-500' },
  external: { label: '外部链接', bar: 'bg-amber-500', dot: 'bg-amber-500' },
};

/** 排名徽章样式：前三名高亮 */
const rankBadge = (index: number, size: 'sm' | 'md' = 'md') => {
  const box = size === 'sm' ? 'w-4 h-4 text-[9px]' : 'w-5 h-5 text-[10px]';
  const tone =
    index === 0
      ? 'bg-yellow-500 text-black shadow-lg shadow-yellow-500/20'
      : index === 1
      ? 'bg-gray-300 text-black shadow-lg shadow-gray-300/20'
      : index === 2
      ? 'bg-orange-400 text-black shadow-lg shadow-orange-400/20'
      : 'bg-gray-800 text-gray-500 border border-gray-700';
  return `flex items-center justify-center ${box} rounded font-bold flex-shrink-0 ${tone}`;
};

export default function StatisticsClient({ stats }: StatisticsClientProps) {
  const {
    totalVisits,
    uniqueVisitors = 0,
    todayVisits,
    todayUniqueVisitors = 0,
    filteredOut = 0,
    recentVisitors = [],
    topPages = [],
    topReferers = [],
    refererCategories = [],
    topKeywords = [],
    keywordEngines = [],
    keywordVisits = 0,
    searchVisits = 0,
    topLocations = [],
    topLocationsToday = [],
    topLocationsWeek = [],
    topLocationsMonth = []
  } = stats || {};

  const [activeTab, setActiveTab] = useState<'day' | 'week' | 'month'>('day');

  const getCurrentLocations = () => {
    switch (activeTab) {
      case 'day': return topLocationsToday;
      case 'week': return topLocationsWeek;
      case 'month': return topLocationsMonth;
      default: return topLocationsToday;
    }
  };

  const currentTopLocations = getCurrentLocations();

  const translateLocation = (s: string) => {
    if (!s) return '未知地区';
    let t = s;
    const pairs: [string, string][] = [
      ['United States', '美国'],
      ['China', '中国'],
      ['Ireland', '爱尔兰'],
      ['Shandong Jinan', '山东 济南'],
      ['Oregon Portland', '俄勒冈州 波特兰'],
      ['Leinster Dublin', '伦斯特省 都柏林'],
      ['New York New York', '纽约州 纽约'],
      ['Henan Guancheng', '河南 管城'],
      ['Guangdong Guangzhou', '广东 广州'],
      ['Shanghai Shanghai', '上海'],
      ['Jiangsu Nanjing', '江苏 南京'],
    ];
    for (const [from, to] of pairs) {
      t = t.replace(new RegExp(from, 'g'), to);
    }
    return t;
  };

  const topLocationsZh = topLocations.map((item) => ({
    location: translateLocation(item.location),
    count: item.count,
  }));

  /**
   * 来源数据全部由后端全量聚合（refererCategories / topReferers）。
   * 旧实现从 recentVisitors（仅最近 50 条）里现算，样本太小，且后端的
   * Server Action Referer 头恒为本站域名，导致来源里只剩一个地址。
   */
  const refererTotal = refererCategories.reduce((s, c) => s + c.count, 0);
  const hasExternalSource = topReferers.length > 0;
  const keywordCoverage = searchVisits > 0 ? Math.round((keywordVisits / searchVisits) * 100) : 0;

  /** 图表 tooltip 统一深色样式 */
  const tooltipStyle = {
    backgroundColor: 'rgba(17, 24, 39, 0.95)',
    borderColor: '#374151',
    color: '#F3F4F6',
    borderRadius: '0.5rem',
    padding: '8px',
    backdropFilter: 'blur(8px)',
    fontSize: '12px',
  };

  /** 面板头部统一样式 */
  const panelHead = 'flex items-center justify-between px-4 py-3 border-b border-gray-800/60 flex-shrink-0';

  return (
    <div className="space-y-4 shrink-0 overflow-x-hidden pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {/* 数据口径说明 */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-gray-500 bg-gray-900/60 border border-gray-800 rounded-lg px-3 py-2">
        <span className="inline-flex w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        <span>
          已排除爬虫 / 内网 / 后台访问，累计过滤{' '}
          <span className="text-gray-300 font-semibold">{filteredOut.toLocaleString()}</span> 条无效记录
        </span>
        <span className="text-gray-600">· 数据每 5 分钟刷新</span>
      </div>

      {/* ── Row 1：核心指标（4 张等宽小卡） ───────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 总访问量 */}
        <div className="group relative overflow-hidden bg-gray-900/90 backdrop-blur-md px-4 py-3.5 rounded-xl border border-gray-800 hover:border-blue-500/40 transition-all duration-300">
          <div className="absolute -right-2 top-1/2 -translate-y-1/2 opacity-[0.06] group-hover:opacity-[0.12] transition-opacity pointer-events-none">
            <Users size={68} className="text-blue-500" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-1.5 mb-2">
              <Users size={13} className="text-blue-500" />
              <span className="text-[11px] text-gray-400 font-medium">总访问量 PV</span>
            </div>
            <p className="text-2xl font-bold text-white tracking-tight leading-none">
              {totalVisits.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 mt-2">
              独立访客 <span className="text-blue-400 font-semibold">{uniqueVisitors.toLocaleString()}</span>
            </p>
          </div>
        </div>

        {/* 今日访问 */}
        <div className="group relative overflow-hidden bg-gray-900/90 backdrop-blur-md px-4 py-3.5 rounded-xl border border-gray-800 hover:border-emerald-500/40 transition-all duration-300">
          <div className="absolute -right-2 top-1/2 -translate-y-1/2 opacity-[0.06] group-hover:opacity-[0.12] transition-opacity pointer-events-none">
            <Clock size={68} className="text-emerald-500" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-1.5 mb-2">
              <Clock size={13} className="text-emerald-500" />
              <span className="text-[11px] text-gray-400 font-medium">今日访问 PV</span>
            </div>
            <p className="text-2xl font-bold text-white tracking-tight leading-none">
              {todayVisits.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 mt-2">
              独立访客 <span className="text-emerald-400 font-semibold">{todayUniqueVisitors.toLocaleString()}</span>
            </p>
          </div>
        </div>

        {/* 站外来源 */}
        <div className="group relative overflow-hidden bg-gray-900/90 backdrop-blur-md px-4 py-3.5 rounded-xl border border-gray-800 hover:border-purple-500/40 transition-all duration-300">
          <div className="absolute -right-2 top-1/2 -translate-y-1/2 opacity-[0.06] group-hover:opacity-[0.12] transition-opacity pointer-events-none">
            <Link2 size={68} className="text-purple-500" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-1.5 mb-2">
              <Link2 size={13} className="text-purple-500" />
              <span className="text-[11px] text-gray-400 font-medium">站外来源</span>
            </div>
            <p className="text-2xl font-bold text-white tracking-tight leading-none">
              {topReferers.length.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 mt-2">
              收录域名 <span className="text-purple-400 font-semibold">{refererTotal.toLocaleString()} 次</span> 归因
            </p>
          </div>
        </div>

        {/* 搜索关键词 */}
        <div className="group relative overflow-hidden bg-gray-900/90 backdrop-blur-md px-4 py-3.5 rounded-xl border border-gray-800 hover:border-cyan-500/40 transition-all duration-300">
          <div className="absolute -right-2 top-1/2 -translate-y-1/2 opacity-[0.06] group-hover:opacity-[0.12] transition-opacity pointer-events-none">
            <Search size={68} className="text-cyan-500" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-1.5 mb-2">
              <Search size={13} className="text-cyan-500" />
              <span className="text-[11px] text-gray-400 font-medium">搜索关键词</span>
            </div>
            <p className="text-2xl font-bold text-white tracking-tight leading-none">
              {topKeywords.length.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 mt-2">
              可归因 <span className="text-cyan-400 font-semibold">{keywordVisits.toLocaleString()} 次</span>
            </p>
          </div>
        </div>
      </div>

      {/* ── Row 2：访客来源（主） + 地区分布 ───────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 访客来源 */}
        <div className="bg-gray-900/90 backdrop-blur-md rounded-xl border border-gray-800 hover:border-purple-500/30 transition-all duration-300 flex flex-col lg:h-[400px]">
          <div className={panelHead}>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                <Link2 size={14} className="text-purple-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white leading-tight">访客来源</h3>
                <p className="text-[10px] text-gray-500 leading-tight">Traffic Sources</p>
              </div>
            </div>
            <span className="text-[10px] font-mono text-gray-400 bg-gray-800 px-2 py-0.5 rounded">
              {refererTotal.toLocaleString()} 次
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col px-4 py-3 gap-3">
            {/* 来源类型：占比条 + 图例（横向一排，省垂直空间） */}
            <div className="flex-shrink-0">
              <div className="flex h-2 w-full rounded-full overflow-hidden bg-gray-800">
                {refererCategories.map((c) =>
                  c.count > 0 ? (
                    <div
                      key={c.key}
                      className={`${REFERER_META[c.key]?.bar || 'bg-gray-600'} h-full`}
                      style={{ width: `${c.percent}%` }}
                      title={`${REFERER_META[c.key]?.label || c.key} ${c.percent}%`}
                    />
                  ) : null
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 mt-2.5">
                {refererCategories.map((c) => (
                  <div key={c.key} className="flex items-center justify-between gap-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${REFERER_META[c.key]?.dot || 'bg-gray-600'}`} />
                      <span className="text-[10px] text-gray-400 truncate">
                        {REFERER_META[c.key]?.label || c.key}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-gray-300 flex-shrink-0">{c.percent}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 站外来源 Top：占据剩余高度，完整展示 */}
            <div className="flex-1 min-h-[120px] flex flex-col border-t border-gray-800/60 pt-3">
              <div className="flex items-center justify-between mb-2 flex-shrink-0">
                <span className="text-[10px] text-gray-500 uppercase tracking-wider">站外来源 Top</span>
                <span className="text-[10px] text-gray-600">{topReferers.length} 个域名</span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1.5 space-y-1.5">
                {hasExternalSource ? (
                  topReferers.map((item, index) => {
                    const maxCount = topReferers[0].count;
                    const percent = Math.round((item.count / maxCount) * 100);

                    return (
                      <div key={item.host} className="relative group">
                        <div className="flex items-center justify-between relative z-10 mb-0.5 gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className={rankBadge(index, 'sm')}>{index + 1}</span>
                            <span className="text-xs text-gray-300 truncate font-medium group-hover:text-white transition-colors" title={item.host}>
                              {item.host}
                            </span>
                            {REFERER_META[item.category] && (
                              <span className="text-[9px] text-gray-600 flex-shrink-0 hidden xl:inline">
                                {REFERER_META[item.category].label}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-gray-500 group-hover:text-purple-400 transition-colors flex-shrink-0">
                            {item.count}
                          </span>
                        </div>
                        <div className="h-1 w-full bg-gray-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-600 to-blue-600 rounded-full opacity-50 group-hover:opacity-100 transition-all duration-500"
                            style={{ width: `${percent}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-2 py-4">
                    <Globe size={20} className="opacity-20" />
                    <span className="text-[10px]">暂未采集到站外来路</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 访客地区分布 */}
        <div className="bg-gray-900/90 backdrop-blur-md rounded-xl border border-gray-800 hover:border-blue-500/30 transition-all duration-300 flex flex-col lg:h-[400px]">
          <div className={panelHead}>
            <div className="flex items-center gap-2">
              <Globe size={15} className="text-blue-500" />
              <h3 className="text-sm font-bold text-white">访客地区分布</h3>
            </div>
          </div>
          <div className="flex-1 min-h-[260px] px-2 py-2">
            {topLocations.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                  <Pie
                    data={topLocationsZh}
                    cx="50%"
                    cy="46%"
                    labelLine={false}
                    label={(props: unknown) => {
                      const p = props as { name?: string; percent?: number };
                      const pct = p.percent ?? 0;
                      if (pct < 0.06) return null;
                      const nRaw = (p.name ?? '') as string;
                      const n =
                        typeof nRaw === 'string' && nRaw.includes(' ')
                          ? nRaw.split(' ').pop() || nRaw
                          : nRaw;
                      return `${n} ${Math.round(pct * 100)}%`;
                    }}
                    outerRadius={96}
                    innerRadius={52}
                    paddingAngle={4}
                    dataKey="count"
                    nameKey="location"
                    style={{ fontSize: '11px', fontWeight: 500 }}
                  >
                    {topLocationsZh.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="rgba(0,0,0,0.2)" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: '#F3F4F6' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} iconSize={8} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-2">
                <Globe size={24} className="opacity-20" />
                <span className="text-xs">暂无地区数据</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Row 3：热门页面（横向条形，路径更易读） + 地区排名 ─────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-gray-900/90 backdrop-blur-md rounded-xl border border-gray-800 hover:border-blue-500/30 transition-all duration-300 flex flex-col lg:h-[400px]">
          <div className={panelHead}>
            <div className="flex items-center gap-2">
              <Clock size={15} className="text-blue-500" />
              <h3 className="text-sm font-bold text-white">热门页面访问</h3>
            </div>
            <span className="text-[10px] text-gray-600">Top {topPages.length}</span>
          </div>
          <div className="flex-1 min-h-[280px] p-3 pr-4">
            {topPages.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topPages} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.95} />
                      <stop offset="95%" stopColor="#60A5FA" stopOpacity={0.45} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" horizontal={false} opacity={0.4} />
                  <XAxis
                    type="number"
                    stroke="#9CA3AF"
                    fontSize={10}
                    tick={{ fontSize: 10, fill: '#9CA3AF' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="path"
                    stroke="#9CA3AF"
                    fontSize={10}
                    width={124}
                    tick={{ fontSize: 10, fill: '#9CA3AF' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: string) => (v && v.length > 17 ? v.slice(0, 16) + '…' : v)}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: '#F3F4F6' }}
                  />
                  <Bar dataKey="count" name="访问次数" fill="url(#colorCount)" radius={[0, 4, 4, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-2">
                <Clock size={24} className="opacity-20" />
                <span className="text-xs">暂无页面数据</span>
              </div>
            )}
          </div>
        </div>

        {/* 访客地区统计排名 */}
        <div className="bg-gray-900/90 backdrop-blur-md rounded-xl border border-gray-800 hover:border-blue-500/30 transition-all duration-300 flex flex-col lg:h-[400px]">
          <div className={panelHead}>
            <div className="flex items-center gap-2">
              <Globe size={15} className="text-blue-500" />
              <h3 className="text-sm font-bold text-white">访客地区统计排名</h3>
            </div>
          </div>

          <div className="px-4 pt-3 flex-shrink-0">
            <div className="flex bg-gray-950/90 p-1 rounded-lg border border-gray-800">
              {(['day', 'week', 'month'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                    activeTab === tab
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25'
                      : 'text-gray-400 hover:text-white hover:bg-gray-800'
                  }`}
                >
                  {tab === 'day' ? '今日' : tab === 'week' ? '本周' : '本月'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-[180px] overflow-y-auto custom-scrollbar px-4 py-3 space-y-3">
            {currentTopLocations.length > 0 ? (
              currentTopLocations.map((item, index) => {
                const maxCount = currentTopLocations[0].count;
                const percent = Math.round((item.count / maxCount) * 100);

                return (
                  <div key={index} className="relative group">
                    <div className="flex items-center justify-between relative z-10 mb-1.5 gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className={rankBadge(index, 'md')}>{index + 1}</span>
                        <span className="text-xs text-gray-300 truncate font-medium group-hover:text-white transition-colors" title={translateLocation(item.location)}>
                          {translateLocation(item.location)}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-gray-500 group-hover:text-blue-400 transition-colors flex-shrink-0">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-1 w-full bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-cyan-500 rounded-full opacity-50 group-hover:opacity-100 transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center h-full py-8 text-gray-500 gap-2">
                <Globe size={24} className="opacity-20" />
                <span className="text-xs">暂无数据</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Row 4：最近访客记录（主） + 搜索关键词 ────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 最近访客记录 */}
        <div className="bg-gray-900/90 backdrop-blur-md rounded-xl border border-gray-800 hover:border-emerald-500/30 transition-all duration-300 flex flex-col lg:h-[400px]">
          <div className={panelHead}>
            <div className="flex items-center gap-2">
              <Users size={15} className="text-emerald-500" />
              <h3 className="text-sm font-bold text-white">最近访客记录</h3>
            </div>
            <span className="text-[10px] text-gray-600">{recentVisitors.length} 条</span>
          </div>

          <div className="flex-1 min-h-[240px] overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-gray-900/95 backdrop-blur-sm z-10">
                <tr className="border-b border-gray-800">
                  <th className="py-2 pl-4 text-[10px] font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">时间</th>
                  <th className="py-2 text-[10px] font-medium text-gray-500 uppercase tracking-wider">IP</th>
                  <th className="py-2 text-[10px] font-medium text-gray-500 uppercase tracking-wider">地区</th>
                  <th className="py-2 text-[10px] font-medium text-gray-500 uppercase tracking-wider">页面</th>
                  <th className="py-2 pr-4 text-[10px] font-medium text-gray-500 uppercase tracking-wider">来源</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {recentVisitors.map((visitor) => (
                  <tr key={visitor.id} className="group hover:bg-gray-800/90 transition-colors">
                    <td className="py-2 pl-4 text-[10px] text-gray-400 whitespace-nowrap group-hover:text-gray-300" suppressHydrationWarning>
                      {new Date(visitor.visitTime).toLocaleString('zh-CN', {
                        month: 'numeric',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td className="py-2 text-[10px] text-gray-400 font-mono whitespace-nowrap group-hover:text-emerald-400 transition-colors">
                      {visitor.ip}
                    </td>
                    <td className="py-2 text-[10px] text-gray-300 max-w-[120px] truncate" title={visitor.location ? translateLocation(visitor.location) : ''}>
                      {visitor.location ? translateLocation(visitor.location) : '-'}
                    </td>
                    <td className="py-2 text-[10px] text-gray-300 max-w-[180px] truncate" title={visitor.path}>
                      {visitor.path}
                    </td>
                    <td className="py-2 pr-4 text-[10px] text-gray-500 max-w-[150px] truncate group-hover:text-gray-400" title={visitor.refererHost || '直接访问'}>
                      {visitor.refererHost || '直接访问'}
                    </td>
                  </tr>
                ))}
                {recentVisitors.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-gray-500">
                      暂无访客数据
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 搜索关键词 */}
        <div className="bg-gray-900/90 backdrop-blur-md rounded-xl border border-gray-800 hover:border-emerald-500/30 transition-all duration-300 flex flex-col lg:h-[400px]">
          <div className={panelHead}>
            <div className="flex items-center gap-2">
              <Search size={15} className="text-emerald-500" />
              <h3 className="text-sm font-bold text-white">搜索关键词</h3>
            </div>
            <span className="text-[10px] font-mono text-gray-400 bg-gray-800 px-2 py-0.5 rounded">
              {keywordVisits.toLocaleString()} 次可归因
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col px-4 py-3 gap-3">
            {/* 来源引擎：标签流式排布，紧凑 */}
            {keywordEngines.length > 0 && (
              <div className="flex-shrink-0">
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1.5">来源引擎</div>
                <div className="flex flex-wrap gap-1.5">
                  {keywordEngines.map((e) => (
                    <span
                      key={e.engine}
                      className="inline-flex items-center gap-1 text-[10px] text-gray-400 bg-gray-800/70 border border-gray-700/60 rounded px-1.5 py-[2px]"
                    >
                      {e.engine}
                      <span className="text-emerald-400 font-mono">{e.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 关键词 Top 榜 */}
            <div className="flex-1 min-h-[130px] flex flex-col border-t border-gray-800/60 pt-3">
              <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2 flex-shrink-0">
                关键词 Top 榜
              </div>
              {topKeywords.length > 0 ? (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1.5 space-y-2">
                  {topKeywords.map((item, index) => {
                    const maxCount = topKeywords[0].count;
                    const percent = Math.round((item.count / maxCount) * 100);
                    return (
                      <div key={`${item.engine}-${item.keyword}`} className="relative group">
                        <div className="flex items-center justify-between relative z-10 mb-0.5 gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className={rankBadge(index, 'sm')}>{index + 1}</span>
                            <span
                              className="text-xs text-gray-200 truncate font-medium group-hover:text-white transition-colors"
                              title={item.keyword}
                            >
                              {item.keyword}
                            </span>
                            <span className="text-[9px] text-gray-500 bg-gray-800/80 border border-gray-700/60 rounded px-1 py-[1px] flex-shrink-0">
                              {item.engine}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-gray-500 group-hover:text-emerald-400 transition-colors flex-shrink-0">
                            {item.count}
                          </span>
                        </div>
                        <div className="h-1 w-full bg-gray-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-600 to-teal-500 rounded-full opacity-50 group-hover:opacity-100 transition-all duration-500"
                            style={{ width: `${percent}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-500 gap-2 py-4">
                  <Search size={22} className="opacity-20" />
                  <span className="text-[11px]">暂未解析到搜索关键词</span>
                  <span className="text-[10px] text-gray-600 max-w-[300px] text-center leading-relaxed">
                    关键词只存在于来路 URL 的查询参数中，需要真实搜索引擎流量积累
                  </span>
                </div>
              )}
            </div>

            {/* 可得性说明 */}
            <div className="flex-shrink-0 text-[10px] leading-relaxed text-gray-500 bg-gray-950/60 border border-gray-800 rounded-lg p-2.5 space-y-1">
              <div className="flex items-start gap-1.5">
                <span className="w-1 h-1 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0"></span>
                <span>
                  <span className="text-gray-400">可获取：</span>
                  搜狗、360 —— 结果页允许跨站传递完整 URL
                </span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="w-1 h-1 rounded-full bg-amber-500 mt-1.5 flex-shrink-0"></span>
                <span>
                  <span className="text-gray-400">不可获取：</span>
                  百度 PC、必应、神马、头条 —— 浏览器默认策略已裁掉参数
                </span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="w-1 h-1 rounded-full bg-gray-600 mt-1.5 flex-shrink-0"></span>
                <span>
                  百度完整搜索词请走「百度搜索资源平台」· 覆盖率{' '}
                  <span className="text-gray-300 font-semibold">{keywordCoverage}%</span>
                  （搜索引擎来源 {searchVisits.toLocaleString()} 次）
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
