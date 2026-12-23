"use client";

import { useEffect, useState } from 'react';
import { Plus, Play, Save, Trash2, Pause, RefreshCw, Wand, Database, Calendar } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Task = {
  id: number
  name: string
  sourceUrl: string | null
  sourceDomain: string | null
  selectors: string
  cron: string | null
  limit: number | null
  excludeSelectors: string | null
  listExcludeSelectors: string | null
  enabled: boolean
  lastRun: string | null
  successCount: number
  errorCount: number
}

export default function CrawlerManager() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [editing, setEditing] = useState<Partial<Task> | null>(null)
  const [saving, setSaving] = useState(false)
  const [snippet, setSnippet] = useState<string>("")
  const [detecting, setDetecting] = useState<boolean>(false)
  const [contentSnippet, setContentSnippet] = useState<string>("")
  const [detectingContent, setDetectingContent] = useState<boolean>(false)
  const [cronType, setCronType] = useState<'every15' | 'every30' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'custom'>('every30')
  const [tHour, setTHour] = useState<number>(9)
  const [tMinute, setTMinute] = useState<number>(0)
  const [tWeekday, setTWeekday] = useState<number>(1)
  const [tDay, setTDay] = useState<number>(1)
  const [runningId, setRunningId] = useState<number | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [stats, setStats] = useState({ totalCollected: 0, todayCollected: 0 })
  const router = useRouter()

  useEffect(() => {
    (async () => {
      const [resTasks, resStats] = await Promise.all([
        fetch('/api/crawler/tasks', { credentials: 'include' }),
        fetch('/api/crawler/stats', { credentials: 'include' })
      ])
      
      if (resTasks.ok) setTasks(await resTasks.json())
      if (resStats.ok) setStats(await resStats.json())
    })()
  }, [])

  const startNew = () => {
    setEditing({
      name: '',
      sourceUrl: '',
      sourceDomain: '',
      selectors: JSON.stringify({
        list: '',
        item: { title: '', url: '', cover: '', summary: '', date: '', content: '' },
        resolveUrlBase: ''
      }, null, 2),
      cron: '*/30 * * * *',
      limit: 1,
      excludeSelectors: '',
      listExcludeSelectors: '',
      enabled: true,
    } as Partial<Task>)
    setCronType('every30')
    setSnippet("")
    setContentSnippet("")
  }

  const startEdit = (t: Task) => {
    setEditing({
      ...t,
      selectors: formatSelectors(t.selectors)
    })
  }

  function formatSelectors(s: string) {
    try {
      return JSON.stringify(JSON.parse(s), null, 2)
    } catch {
      return s
    }
  }

  useEffect(() => {
    if (!editing) return
    const v = editing.cron || ''
    if (v === '*/15 * * * *') setCronType('every15')
    else if (v === '*/30 * * * *') setCronType('every30')
    else if (v === '0 * * * *') setCronType('hourly')
    else if (/^0 \d+ \* \* \*$/.test(v)) {
      setCronType('daily')
      const parts = v.split(' ')
      setTHour(Number(parts[1]))
      setTMinute(Number(parts[0]))
    } else if (/^0 \d+ \* \* [0-6]$/.test(v)) {
      setCronType('weekly')
      const parts = v.split(' ')
      setTHour(Number(parts[1]))
      setTMinute(Number(parts[0]))
      setTWeekday(Number(parts[4]))
    } else if (/^0 \d+ \d+ \* \*$/.test(v)) {
      setCronType('monthly')
      const parts = v.split(' ')
      setTHour(Number(parts[1]))
      setTMinute(Number(parts[0]))
      setTDay(Number(parts[2]))
    } else setCronType('custom')
  }, [editing?.cron])

  useEffect(() => {
    setEditing(prev => {
      if (!prev) return null
      let newCron = prev.cron
      if (cronType === 'every15') newCron = '*/15 * * * *'
      else if (cronType === 'every30') newCron = '*/30 * * * *'
      else if (cronType === 'hourly') newCron = '0 * * * *'
      else if (cronType === 'daily') newCron = `${tMinute} ${tHour} * * *`
      else if (cronType === 'weekly') newCron = `${tMinute} ${tHour} * * ${tWeekday}`
      else if (cronType === 'monthly') newCron = `${tMinute} ${tHour} ${tDay} * *`
      
      if (newCron === prev.cron) return prev
      return { ...prev, cron: newCron }
    })
  }, [cronType, tHour, tMinute, tWeekday, tDay])

  function cronExplain(v?: string | null) {
    const c = v || ''
    if (c === '*/15 * * * *') return '每15分钟执行'
    if (c === '*/30 * * * *') return '每30分钟执行'
    if (c === '0 * * * *') return '每小时整点执行'
    const m = c.split(' ')
    if (m.length === 5) {
      const [mi, hr, day, mon, wk] = m.map(x => Number.isNaN(Number(x)) ? x : Number(x))
      if (wk !== '*' && typeof wk === 'number') return `每周${['日','一','二','三','四','五','六'][wk]} ${hr}:${String(mi).padStart(2,'0')} 执行`
      if (day !== '*' && typeof day === 'number') return `每月${day}日 ${hr}:${String(mi).padStart(2,'0')} 执行`
      if (hr !== '*' && typeof hr === 'number') return `每天 ${hr}:${String(mi).padStart(2,'0')} 执行`
    }
    return '自定义 Cron 表达式'
  }

  const save = async () => {
    if (!editing) return
    if (!editing.name || !editing.selectors) {
      alert('请填写任务名称与选择器')
      return
    }
    setSaving(true)
    try {
      const isUpdate = !!editing.id
      const url = isUpdate ? `/api/crawler/tasks/${editing.id}` : '/api/crawler/tasks'
      const res = await fetch(url, {
        method: isUpdate ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...editing,
          selectors: editing.selectors
        })
      })
      if (res.ok) {
        const saved = await res.json()
        setTasks(prev => {
          if (isUpdate) {
            return prev.map(p => p.id === saved.id ? saved : p)
          }
          return [saved, ...prev]
        })
        setEditing(null)
        router.refresh()
      } else {
        const err = await res.json().catch(() => ({}))
        alert(`保存失败：${err.error || res.statusText}${err.detail ? `（${err.detail}）` : ''}`)
      }
    } finally {
      setSaving(false)
    }
  }

  const run = async (id: number) => {
    setRunningId(id)
    const res = await fetch(`/api/crawler/run/${id}`, { method: 'POST', credentials: 'include' })
    if (res.ok) {
      const r = await res.json()
      alert(`执行成功：新增 ${r.success} 条`)
      router.refresh()
    } else {
      const err = await res.json().catch(() => ({}))
      alert(`执行失败：${err.error || res.statusText}${err.detail ? `（${err.detail}）` : ''}`)
    }
    setRunningId(null)
  }

  const remove = async (id: number) => {
    if (!confirm('确定停止并删除该任务？')) return
    // Stop the task first
    await fetch(`/api/crawler/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ enabled: false })
    }).catch(() => {})

    // Then delete
    const res = await fetch(`/api/crawler/tasks/${id}`, { method: 'DELETE', credentials: 'include' })
    if (res.ok) {
      setTasks(prev => prev.filter(p => p.id !== id))
      router.refresh()
    } else {
      const err = await res.json().catch(() => ({}))
      alert(`删除失败：${err.error || res.statusText}${err.detail ? `（${err.detail}）` : ''}`)
    }
  }

  const toggleEnabled = async (t: Task) => {
    setTogglingId(t.id)
    const res = await fetch(`/api/crawler/tasks/${t.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ enabled: !t.enabled })
    })
    if (res.ok) {
      setTasks(prev => prev.map(p => p.id === t.id ? { ...p, enabled: !p.enabled } : p))
      router.refresh()
    } else {
      const err = await res.json().catch(() => ({}))
      alert(`更新失败：${err.error || res.statusText}`)
    }
    setTogglingId(null)
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">定时采集任务</h1>
          <p className="text-sm text-gray-400 mt-1">添加多个新闻源并自动采集“热点”文章</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:items-center md:gap-6">
          <div className="flex items-center justify-between gap-4 md:gap-6 bg-gradient-to-r from-gray-900 to-gray-800 px-4 md:px-6 py-3 rounded-xl border border-gray-700 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Database size={18} className="text-blue-400" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-gray-400">累计采集</span>
                <span className="text-xl font-bold text-white">{stats.totalCollected}</span>
              </div>
            </div>
            <div className="w-px h-8 bg-gray-700"></div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-lg">
                <Calendar size={18} className="text-emerald-400" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-gray-400">今日采集</span>
                <span className="text-xl font-bold text-emerald-400">+{stats.todayCollected}</span>
              </div>
            </div>
          </div>
          <button onClick={startNew} className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 text-white text-sm rounded-lg shadow-lg hover:shadow-cyan-500/20 transition-all">
            <Plus size={16} />
            新建任务
          </button>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-[110] h-dvh overflow-y-auto bg-gray-900 p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))] space-y-4 md:static md:h-auto md:rounded-xl md:border md:border-gray-800 md:p-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-2">任务名称</label>
              <input className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={editing.name || ''} onChange={e => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">来源域名</label>
              <input className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={editing.sourceDomain || ''} onChange={e => setEditing({ ...editing, sourceDomain: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">列表页面 URL</label>
              <input className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={editing.sourceUrl || ''} onChange={e => setEditing({ ...editing, sourceUrl: e.target.value })} placeholder="https://news.example.com/" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">选择器 JSON</label>
              <textarea className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white h-40 font-mono text-xs" value={editing.selectors || ''} onChange={e => setEditing({ ...editing, selectors: e.target.value })} />
              <p className="text-xs text-gray-500 mt-1">示例：{"{ list: '.news-list', item: { title: 'a.title', url: 'a', cover: 'img', summary: '.desc', date: '.time', content: '.article-body' }, resolveUrlBase: 'https://news.example.com' }"}</p>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">每次限制采集多少条文章 (0表示不限制)</label>
              <input type="number" min="0" className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={editing.limit || 0} onChange={e => setEditing({ ...editing, limit: Number(e.target.value) })} />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">列表排除选择器 (逗号分隔)</label>
              <input className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={editing.listExcludeSelectors || ''} onChange={e => setEditing({ ...editing, listExcludeSelectors: e.target.value })} placeholder=".ad-box, #sidebar" />
              <p className="text-xs text-gray-500 mt-1">采集列表时，匹配这些选择器的元素将被移除</p>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">内容排除选择器 (逗号分隔)</label>
              <input className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={editing.excludeSelectors || ''} onChange={e => setEditing({ ...editing, excludeSelectors: e.target.value })} placeholder=".ad-box, #sidebar, .related-posts" />
              <p className="text-xs text-gray-500 mt-1">采集正文时，匹配这些选择器的元素将被移除</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">列表页 HTML 片段 (识别列表)</label>
                  <textarea
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white h-40 font-mono text-xs"
                    value={snippet}
                    onChange={(e) => setSnippet(e.target.value)}
                    placeholder="<div class='news-list'>...</div>"
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={async () => {
                        if (!snippet.trim() || !editing?.sourceUrl) {
                          alert('请先填写列表页面URL并粘贴HTML片段')
                          return
                        }
                        setDetecting(true)
                        try {
                          const res = await fetch('/api/crawler/auto-select', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ htmlSnippet: snippet, sourceUrl: editing.sourceUrl })
                          })
                          if (res.ok) {
                            const data = await res.json()
                            // Merge with existing selectors to preserve content selector if any
                            let currentSelectors = {}
                            try { currentSelectors = JSON.parse(editing.selectors || '{}') } catch {}
                            
                            const newSelectors = {
                                ...data,
                                item: {
                                    ...data.item,
                                    content: (currentSelectors as any)?.item?.content || ''
                                }
                            }
                            setEditing({ ...editing, selectors: JSON.stringify(newSelectors, null, 2) })
                          } else {
                            const err = await res.json().catch(() => ({}))
                            alert(`${err.error || '识别失败'}${err.detail ? `：${err.detail}` : ''}`)
                          }
                        } catch {
                          alert('识别失败')
                        } finally {
                          setDetecting(false)
                        }
                      }}
                      className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs rounded-lg disabled:opacity-50"
                      disabled={detecting}
                    >
                      <Wand size={14} />
                      {detecting ? '识别中...' : '识别列表选择器'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">详情页 HTML 片段 (识别正文)</label>
                  <textarea
                    className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white h-40 font-mono text-xs"
                    value={contentSnippet}
                    onChange={(e) => setContentSnippet(e.target.value)}
                    placeholder="<article class='post-content'>...正文...</article>"
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={async () => {
                        if (!contentSnippet.trim()) {
                          alert('请先粘贴详情页HTML片段')
                          return
                        }
                        setDetectingContent(true)
                        try {
                          const res = await fetch('/api/crawler/auto-select-content', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ htmlSnippet: contentSnippet })
                          })
                          if (res.ok) {
                            const data = await res.json()
                            if (data.selector) {
                                let currentSelectors: any = {}
                                try { currentSelectors = JSON.parse(editing.selectors || '{}') } catch {}
                                
                                const newSelectors = {
                                    ...currentSelectors,
                                    item: {
                                        ...(currentSelectors.item || {}),
                                        content: data.selector
                                    }
                                }
                                setEditing({ ...editing, selectors: JSON.stringify(newSelectors, null, 2) })
                                alert(`已识别正文选择器: ${data.selector}`)
                            }
                          } else {
                            const err = await res.json().catch(() => ({}))
                            alert(`${err.error || '识别失败'}${err.detail ? `：${err.detail}` : ''}`)
                          }
                        } catch {
                          alert('识别失败')
                        } finally {
                          setDetectingContent(false)
                        }
                      }}
                      className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xs rounded-lg disabled:opacity-50"
                      disabled={detectingContent}
                    >
                      <Wand size={14} />
                      {detectingContent ? '识别中...' : '识别正文选择器'}
                    </button>
                  </div>
                </div>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">执行频率</label>
              <div className="grid grid-cols-1 gap-2">
                <select
                  className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white"
                  value={cronType}
                  onChange={e => setCronType(e.target.value as any)}
                >
                  <option value="every15">每15分钟</option>
                  <option value="every30">每30分钟</option>
                  <option value="hourly">每小时整点</option>
                  <option value="daily">每天固定时间</option>
                  <option value="weekly">每周固定时间</option>
                  <option value="monthly">每月固定时间</option>
                  <option value="custom">自定义 Cron</option>
                </select>
                {cronType === 'daily' && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-400">时间</span>
                    <input type="number" min={0} max={23} className="w-20 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tHour} onChange={e => setTHour(Number(e.target.value))} />
                    <span className="text-gray-400">时</span>
                    <input type="number" min={0} max={59} className="w-20 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tMinute} onChange={e => setTMinute(Number(e.target.value))} />
                    <span className="text-gray-400">分</span>
                  </div>
                )}
                {cronType === 'weekly' && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-400">星期</span>
                    <select className="bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tWeekday} onChange={e => setTWeekday(Number(e.target.value))}>
                      <option value={1}>一</option>
                      <option value={2}>二</option>
                      <option value={3}>三</option>
                      <option value={4}>四</option>
                      <option value={5}>五</option>
                      <option value={6}>六</option>
                      <option value={0}>日</option>
                    </select>
                    <span className="text-sm text-gray-400">时间</span>
                    <input type="number" min={0} max={23} className="w-20 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tHour} onChange={e => setTHour(Number(e.target.value))} />
                    <span className="text-gray-400">时</span>
                    <input type="number" min={0} max={59} className="w-20 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tMinute} onChange={e => setTMinute(Number(e.target.value))} />
                    <span className="text-gray-400">分</span>
                  </div>
                )}
                {cronType === 'monthly' && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-400">日期</span>
                    <input type="number" min={1} max={28} className="w-24 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tDay} onChange={e => setTDay(Number(e.target.value))} />
                    <span className="text-sm text-gray-400">时间</span>
                    <input type="number" min={0} max={23} className="w-20 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tHour} onChange={e => setTHour(Number(e.target.value))} />
                    <span className="text-gray-400">时</span>
                    <input type="number" min={0} max={59} className="w-20 bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={tMinute} onChange={e => setTMinute(Number(e.target.value))} />
                    <span className="text-gray-400">分</span>
                  </div>
                )}
                {cronType === 'custom' && (
                  <input className="w-full bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 text-white" value={editing.cron || ''} onChange={e => setEditing({ ...editing, cron: e.target.value })} placeholder="*/30 * * * *" />
                )}
                <div className="text-xs text-gray-500">当前：{cronExplain(editing.cron)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" checked={!!editing.enabled} onChange={e => setEditing({ ...editing, enabled: e.target.checked })} />
              <span className="text-sm text-gray-300">启用</span>
            </div>
          </div>

          <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-gray-800 bg-gray-900 px-4 py-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
            <button onClick={save} disabled={saving} className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm rounded-lg">
              <Save size={16} />
              {saving ? '保存中...' : '保存'}
            </button>
            <button onClick={() => setEditing(null)} className="px-4 py-1.5 text-sm text-gray-300 border border-gray-700 rounded-lg">取消</button>
          </div>
        </div>
      )}

      <div className="grid gap-2">
        {tasks.map(t => (
          <div key={t.id} className="task-item bg-gray-900/90 rounded-none md:rounded-xl border-x-0 border-t md:border border-gray-800 p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between" data-name={t.name}>
            <div className="flex-1">
              <div className="text-white font-semibold">{t.name}</div>
              <div className="text-xs text-gray-400 mt-1">{t.sourceDomain || ''} · {t.sourceUrl || ''}</div>
              <div className="text-xs text-gray-500 mt-1">Cron: {t.cron || '未设置'} · 限制: {t.limit || '无'} · 启用: {t.enabled ? '是' : '否'} · 成功: {t.successCount} · 上次: {t.lastRun ? new Date(t.lastRun).toLocaleString() : '从未'}</div>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:flex-nowrap">
              <button onClick={() => startEdit(t)} className="px-3 py-1.5 text-sm text-gray-300 border border-gray-700 rounded-lg">编辑</button>
              <button 
                onClick={() => toggleEnabled(t)} 
                disabled={togglingId === t.id} 
                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm border rounded-lg transition-colors disabled:opacity-50 ${
                  t.enabled 
                    ? 'text-amber-400 border-amber-500/30 hover:bg-amber-500/10' 
                    : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10'
                }`}
                title={t.enabled ? "暂停自动采集" : "开启自动采集"}
              >
                {t.enabled ? (
                  <>
                    <Pause size={14} />
                    <span>暂停</span>
                  </>
                ) : (
                  <>
                    <Play size={14} />
                    <span>开启</span>
                  </>
                )}
              </button>
              <button onClick={() => run(t.id)} disabled={runningId === t.id} className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg disabled:opacity-50">
                <Play size={14} /> 运行
              </button>
              <button onClick={() => remove(t.id)} className="px-3 py-1.5 text-sm text-red-400 border border-red-500/50 rounded-lg">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
        {tasks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500 bg-gray-900/90 rounded-xl border border-gray-800 border-dashed">
            暂无任务，点击右上角新建
          </div>
        )}
      </div>
    </div>
  )
}
