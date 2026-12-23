"use client";

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, FileText, LogOut, Settings, Activity, Sparkles, Menu, BookOpen, BarChart3, MessageSquare, ChevronDown, ChevronRight, Flame, ChevronLeft, Layers, Users, Wand2, RotateCw, ImageIcon, Images } from 'lucide-react';
import { useSidebar } from '../context/SidebarContext';
import { useBatchCreate } from '../context/BatchCreateContext';

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { isCollapsed, toggleSidebar } = useSidebar();
  
  // Safe consumption of BatchCreateContext (in case it's used outside provider, though unlikely here)
  let tasks: any[] = [];
  try {
    const batchCtx = useBatchCreate();
    tasks = batchCtx.tasks;
  } catch (e) {
    // Ignore error if provider is missing
  }

  const runningTasksCount = tasks.filter(t => t.status === 'generating' || t.status === 'pending').length;

  const [expandedMenus, setExpandedMenus] = useState<string[]>(() => {
    const initialExpanded = [];
    if (pathname?.startsWith('/admin/ai-interaction') || pathname?.startsWith('/admin/customer-service')) {
      initialExpanded.push('AI大脑');
    }
    if (pathname?.startsWith('/admin/single-pages')) {
      initialExpanded.push('单页管理');
    }
    if (pathname?.startsWith('/admin/members')) {
      initialExpanded.push('会员管理');
    }
    if (['/admin/banners', '/admin/navigation', '/admin/friend-links', '/admin/statistics', '/admin/settings', '/admin/crawler', '/admin/system', '/admin/media'].some(path => pathname?.startsWith(path))) {
      initialExpanded.push('系统设置');
    }
    return initialExpanded;
  });

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      // Clear local auth state
      if (typeof window !== 'undefined') {
        localStorage.removeItem('isAuthenticated');
        localStorage.removeItem('adminUser');
      }
      router.push('/admin/login');
    }
  };

  const toggleMenu = (label: string) => {
    setExpandedMenus(prev => 
      prev.includes(label) 
        ? prev.filter(item => item !== label)
        : [...prev, label]
    );
  };

  const links = [
    { href: '/admin', label: '控制台', icon: LayoutDashboard },
    { href: '/admin/batch-create', label: '批量创作', icon: Wand2 },
    { href: '/admin/content', label: '内容管理', icon: FileText },
    { href: '/admin/updates', label: '动态管理', icon: Activity },
    { href: '/admin/gallery-stories', label: '图文动态', icon: Images },
    { href: '/admin/posts', label: '用户文章', icon: MessageSquare },
    { href: '/admin/hot-articles', label: '热点管理', icon: Flame },
    { href: '/admin/thoughts', label: '畅想管理', icon: BookOpen },
    {
      label: '会员管理',
      icon: Users,
      subItems: [
        { href: '/admin/members/users', label: '用户管理' },
        { href: '/admin/members/roles', label: '角色管理' },
        { href: '/admin/members/permissions', label: '权限定义' },
      ]
    },
    {
      label: 'AI大脑',
      icon: Sparkles,
      subItems: [
        { href: '/admin/ai-interaction/avatar', label: '动态头像配置' },
        { href: '/admin/ai-interaction/keywords', label: '关键词唤醒' },
        { href: '/admin/ai-interaction/prompts', label: 'Prompt模板库' },
        { href: '/admin/customer-service', label: '客服消息列表' },
        { href: '/admin/customer-service/settings', label: '系统接口设置' },
      ]
    },
    {
      label: '单页管理',
      icon: Layers,
      subItems: [
        { href: '/admin/single-pages/edit/about-platform', label: '关于平台' },
        { href: '/admin/single-pages/edit/about-author', label: '关于作者' },
        { href: '/admin/single-pages/edit/contact-me', label: '联系我' },
      ]
    },
    {
      label: '系统设置',
      icon: Settings,
      subItems: [
        { href: '/admin/banners', label: 'Banner 管理' },
        { href: '/admin/navigation', label: '导航管理' },
        { href: '/admin/friend-links', label: '友情链接' },
        { href: '/admin/crawler', label: '采集管理' },
        { href: '/admin/statistics', label: '访客统计' },
        { href: '/admin/settings', label: '基础设置' },
        { href: '/admin/media', label: '素材库' },
        { href: '/admin/system', label: '系统工具' },
        { href: '/admin/system/upgrade', label: '系统升级' },
      ]
    }
  ];

  return (
    <div className={`bg-gray-950/90 backdrop-blur-xl border-r border-gray-800 h-screen fixed left-0 top-0 flex flex-col z-50 shadow-xl transition-all duration-300 ${isCollapsed ? 'w-20' : 'w-64'}`}>
      <div className={`h-16 flex items-center border-b border-gray-800/50 relative ${isCollapsed ? 'justify-center' : 'px-6'}`}>
        <div className={`flex items-center gap-2 text-purple-500 overflow-hidden whitespace-nowrap transition-all duration-300 ${isCollapsed ? 'w-6' : 'w-full'}`}>
          <Sparkles size={24} className="animate-pulse flex-shrink-0" />
          <h2 suppressHydrationWarning className={`text-xl font-bold text-white transition-opacity duration-300 ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100'}`}>
            Portfolio
          </h2>
        </div>
        <button 
          onClick={toggleSidebar}
          className="absolute -right-3 top-1/2 -translate-y-1/2 bg-gray-900 border-2 border-gray-600 text-gray-400 rounded-full w-[30px] h-[30px] flex items-center justify-center hover:text-white hover:bg-gray-800 hover:border-gray-500 transition-all z-50 shadow-lg"
        >
          {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 sidebar-scrollbar">
        <p className={`px-4 text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4 mt-2 transition-all duration-300 ${isCollapsed ? 'opacity-0 h-0 overflow-hidden mb-0' : 'opacity-100'}`}>
          Menu
        </p>
        <nav className="space-y-1">
          {links.map((link) => {
            const Icon = link.icon;
            
            if (link.subItems) {
              const isExpanded = expandedMenus.includes(link.label);
              const isChildActive = link.subItems.some(sub => pathname === sub.href);
              
              return (
                <div key={link.label}>
                  <button
                    onClick={() => toggleMenu(link.label)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group ${
                      isChildActive || isExpanded
                        ? 'text-gray-200 bg-gray-900/90' 
                        : 'text-gray-400 hover:bg-gray-900 hover:text-gray-200'
                    } ${isCollapsed ? 'justify-center px-2' : ''}`}
                    title={isCollapsed ? link.label : ''}
                  >
                    <Icon size={18} className={`${isChildActive ? 'text-purple-400' : 'text-gray-500 group-hover:text-gray-300'} flex-shrink-0`} />
                    <span className={`font-medium text-base flex-1 text-left whitespace-nowrap overflow-hidden transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0' : 'w-full opacity-100'}`}>{link.label}</span>
                    {!isCollapsed && (isExpanded ? <ChevronDown size={16} className="text-gray-500" /> : <ChevronRight size={16} className="text-gray-500" />)}
                  </button>
                  
                  {isExpanded && !isCollapsed && (
                    <div className="mt-1 space-y-1">
                      {link.subItems.map(subItem => {
                        const isSubActive = pathname === subItem.href;
                        return (
                          <Link
                            key={subItem.href}
                            href={subItem.href}
                            prefetch={false}
                            className={`flex items-center pl-12 pr-4 py-2 rounded-lg text-base transition-all duration-200 ${
                              isSubActive 
                                ? 'text-purple-400 bg-purple-500/10 font-medium' 
                                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/90'
                            }`}
                          >
                            {subItem.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href!}
                prefetch={false}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group ${
                  isActive 
                    ? 'bg-purple-500/10 text-purple-400 shadow-sm border border-purple-500/20' 
                    : 'text-gray-400 hover:bg-gray-900 hover:text-gray-200'
                } ${isCollapsed ? 'justify-center px-2' : ''}`}
                title={isCollapsed ? link.label : ''}
              >
                <Icon size={18} className={`${isActive ? 'text-purple-400' : 'text-gray-500 group-hover:text-gray-300'} flex-shrink-0`} />
                <span className={`font-medium text-base whitespace-nowrap overflow-hidden transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0' : 'w-full opacity-100'}`}>{link.label}</span>
                {link.label === '批量创作' && runningTasksCount > 0 && !isCollapsed && (
                  <div className="ml-auto flex items-center gap-2">
                     <RotateCw size={14} className="animate-spin text-purple-400" />
                     <span className="text-xs bg-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded-full">{runningTasksCount}</span>
                  </div>
                )}
                {isActive && !isCollapsed && link.label !== '批量创作' && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.5)]"></div>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto p-4 border-t border-gray-800/50">
        <button
          onClick={handleLogout}
          className={`flex items-center gap-3 px-4 py-3 w-full text-gray-400 hover:bg-red-500/10 hover:text-red-400 rounded-xl transition-all duration-200 group ${isCollapsed ? 'justify-center px-2' : ''}`}
          title={isCollapsed ? '退出登录' : ''}
        >
          <LogOut size={18} className="group-hover:translate-x-1 transition-transform flex-shrink-0" />
          <span className={`text-base font-medium whitespace-nowrap overflow-hidden transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0' : 'w-full opacity-100'}`}>退出登录</span>
        </button>
      </div>
    </div>
  );
}
