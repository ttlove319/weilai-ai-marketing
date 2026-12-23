'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { FileText, LogOut, Menu, MessageSquare, MoreHorizontal, PenLine, X } from 'lucide-react';
import AdminSearch from './AdminSearch';
import { setAdminUiMode } from './admin-ui-mode';

const contentLinks = [
  ['/admin/hot-articles', '行业热点'],
  ['/admin/updates', '站内动态'],
  ['/admin/gallery-stories', '图文内容'],
  ['/admin/thoughts', '畅想未来'],
  ['/admin/posts', '文章管理'],
  ['/admin/content', '页面内容'],
] as const;

const writingLinks = [
  ['/admin/hot-articles/batch', '热点批量写作'],
  ['/admin/batch-create', '智能批量创作'],
] as const;

const moreLinks = [
  ['/admin', '控制台'], ['/admin/media', '媒体库'], ['/admin/settings', '基础设置'],
  ['/admin/banners', 'Banner 管理'], ['/admin/navigation', '导航管理'], ['/admin/friend-links', '友情链接'],
  ['/admin/customer-service/prompts', '客服提示词'], ['/admin/customer-service/settings', '客服设置'],
  ['/admin/ai-interaction', 'AI 大脑'], ['/admin/ai-interaction/avatar', '动态头像'],
  ['/admin/ai-interaction/keywords', '关键词唤醒'], ['/admin/ai-interaction/prompts', 'AI Prompt 模板'],
  ['/admin/members/users', '用户与会员'], ['/admin/members/roles', '角色管理'], ['/admin/members/permissions', '权限定义'],
  ['/admin/crawler', '采集管理'], ['/admin/statistics', '访客统计'],
  ['/admin/system', '系统工具'], ['/admin/system/upgrade', '系统升级'],
  ['/admin/single-pages/edit/about-platform', '编辑关于平台'],
  ['/admin/single-pages/edit/about-author', '编辑关于作者'],
  ['/admin/single-pages/edit/contact-me', '编辑联系页面'],
] as const;

function pageTitle(pathname: string) {
  if (pathname.startsWith('/admin/customer-service/settings')) return '客服设置';
  if (pathname.startsWith('/admin/customer-service/prompts')) return '客服提示词';
  if (pathname.startsWith('/admin/customer-service/')) return '客服对话';
  if (pathname === '/admin/customer-service') return '消息';
  if (pathname.startsWith('/admin/hot-articles/batch')) return '批量写作';
  if (pathname.startsWith('/admin/batch-create')) return '智能批量创作';
  if (pathname.startsWith('/admin/hot-articles/')) return '编辑热点';
  if (pathname.startsWith('/admin/hot-articles')) return '行业热点';
  if (pathname.startsWith('/admin/updates')) return '站内动态';
  if (pathname.startsWith('/admin/gallery-stories')) return '图文内容';
  if (pathname.startsWith('/admin/thoughts')) return '畅想未来';
  if (pathname.startsWith('/admin/posts')) return '文章管理';
  if (pathname.startsWith('/admin/content')) return '页面内容';
  if (pathname.startsWith('/admin/settings')) return '基础设置';
  if (pathname.startsWith('/admin/banners')) return 'Banner 管理';
  if (pathname.startsWith('/admin/navigation')) return '导航管理';
  if (pathname.startsWith('/admin/friend-links')) return '友情链接';
  if (pathname.startsWith('/admin/media')) return '媒体库';
  if (pathname.startsWith('/admin/ai-interaction/avatar')) return '动态头像';
  if (pathname.startsWith('/admin/ai-interaction/keywords')) return '关键词唤醒';
  if (pathname.startsWith('/admin/ai-interaction/prompts')) return 'AI Prompt 模板';
  if (pathname.startsWith('/admin/ai-interaction')) return 'AI 大脑';
  if (pathname.startsWith('/admin/members/users')) return '用户与会员';
  if (pathname.startsWith('/admin/members/roles')) return '角色管理';
  if (pathname.startsWith('/admin/members/permissions')) return '权限定义';
  if (pathname.startsWith('/admin/crawler')) return '采集管理';
  if (pathname.startsWith('/admin/statistics')) return '访客统计';
  if (pathname.startsWith('/admin/system/upgrade')) return '系统升级';
  if (pathname.startsWith('/admin/system')) return '系统工具';
  if (pathname.startsWith('/admin/single-pages/edit/about-platform')) return '编辑关于平台';
  if (pathname.startsWith('/admin/single-pages/edit/about-author')) return '编辑关于作者';
  if (pathname.startsWith('/admin/single-pages/edit/contact-me')) return '编辑联系页面';
  if (pathname.startsWith('/admin/single-pages/edit/')) return '编辑单页';
  return '移动后台';
}

export default function MobileAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [panel, setPanel] = useState<'content' | 'writing' | 'more' | null>(null);
  const [unread, setUnread] = useState(0);
  const [editorActive, setEditorActive] = useState(false);
  const searchable = ['/admin/hot-articles', '/admin/updates', '/admin/thoughts', '/admin/posts'].includes(pathname);
  const showSearch = searchable && !editorActive;
  const title = useMemo(() => pageTitle(pathname), [pathname]);

  useEffect(() => {
    const syncEditorState = (event?: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }> | undefined)?.detail;
      setEditorActive(detail?.active ?? document.documentElement.dataset.adminEditorActive === 'true');
    };
    window.addEventListener('admin-editor-state', syncEditorState);
    syncEditorState();
    return () => window.removeEventListener('admin-editor-state', syncEditorState);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/admin/messages/unread', { cache: 'no-store' });
        if (response.ok && active) {
          const data = await response.json();
          setUnread(Number(data.count ?? data.unreadCount ?? 0));
        }
      } catch { /* badge is non-critical */ }
    };
    void load();
    const timer = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [pathname]);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('adminUser');
    router.replace('/admin/login');
  };
  const panelLinks: ReadonlyArray<readonly [string, string]> = panel === 'content' ? contentLinks : panel === 'writing' ? writingLinks : moreLinks;

  return (
    <div data-admin-shell="mobile" className="min-h-dvh bg-gray-950 text-gray-100">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-gray-950/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="flex h-14 items-center justify-between">
          <h1 className="truncate text-lg font-bold">{title}</h1>
          <button type="button" onClick={() => setPanel('more')} className="-mr-2 p-3 text-gray-300" aria-label="更多菜单"><Menu size={22} /></button>
        </div>
        {showSearch && <div className="pb-3"><AdminSearch mobile /></div>}
      </header>

      <main className={`${showSearch ? 'pt-[calc(6.5rem+env(safe-area-inset-top))]' : 'pt-[calc(3.5rem+env(safe-area-inset-top))]'} min-h-dvh overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))]`}>
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-4 border-t border-white/10 bg-gray-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <MobileNavLink href="/admin/customer-service" label="消息" active={pathname.startsWith('/admin/customer-service')} icon={<MessageSquare size={20} />} badge={unread} />
        <button type="button" onClick={() => setPanel('content')} className="flex flex-col items-center justify-center gap-1 text-xs text-gray-400"><FileText size={20} /><span>内容</span></button>
        <button type="button" onClick={() => setPanel('writing')} className={`flex flex-col items-center justify-center gap-1 text-xs ${pathname.startsWith('/admin/hot-articles/batch') || pathname.startsWith('/admin/batch-create') ? 'text-purple-400' : 'text-gray-400'}`}><PenLine size={20} /><span>写作</span></button>
        <button type="button" onClick={() => setPanel('more')} className="flex flex-col items-center justify-center gap-1 text-xs text-gray-400"><MoreHorizontal size={20} /><span>更多</span></button>
      </nav>

      {panel && (
        <div className="fixed inset-0 z-[100] bg-black/60" onClick={() => setPanel(null)}>
          <section className="absolute inset-x-0 bottom-0 max-h-[78dvh] overflow-y-auto rounded-t-2xl bg-gray-900 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={event => event.stopPropagation()}>
            <div className="sticky top-0 flex items-center justify-between border-b border-white/10 bg-gray-900 px-4 py-4">
              <h2 className="font-bold">{panel === 'content' ? '内容管理' : panel === 'writing' ? '写作工具' : '更多功能'}</h2>
              <button type="button" onClick={() => setPanel(null)} className="p-2" aria-label="关闭"><X size={20} /></button>
            </div>
            <div className="divide-y divide-white/10 px-4">
              {panelLinks.map(([href, label]) => <Link key={href} href={href} onClick={() => setPanel(null)} className="block py-4 text-base">{label}</Link>)}
              {panel === 'more' && <>
                <button type="button" onClick={() => setAdminUiMode('desktop')} className="flex w-full items-center gap-3 py-4 text-left"><MoreHorizontal size={18} />桌面版</button>
                <button type="button" onClick={logout} className="flex w-full items-center gap-3 py-4 text-left text-red-400"><LogOut size={18} />退出登录</button>
              </>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function MobileNavLink({ href, label, active, icon, badge = 0 }: { href: string; label: string; active: boolean; icon: React.ReactNode; badge?: number }) {
  return <Link href={href} className={`relative flex flex-col items-center justify-center gap-1 text-xs ${active ? 'text-purple-400' : 'text-gray-400'}`}><span className="relative">{icon}{badge > 0 && <span className="absolute -right-3 -top-2 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] leading-4 text-white">{badge > 99 ? '99+' : badge}</span>}</span><span>{label}</span></Link>;
}
