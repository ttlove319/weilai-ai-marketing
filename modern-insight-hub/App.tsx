
import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Banner from './components/Banner';
import ArticleList from './components/ArticleList';
import { Icon } from './components/Icon';

const App: React.FC = () => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 80);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    // 注意：这里的 overflow-x-hidden 移到了 body 或通过其他方式处理，以防阻断 sticky
    <div className="min-h-screen bg-slate-50 flex">
      {/* 侧边栏 */}
      <Sidebar 
        isCollapsed={isSidebarCollapsed} 
        onToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)} 
        isScrolled={isScrolled}
      />

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col min-w-0 transition-all duration-500">
        
        {/* 固定导航栏 */}
        <header className={`fixed top-0 right-0 left-0 z-50 h-20 flex items-center px-8 md:px-12 justify-between transition-all duration-500 pointer-events-none ${
          isSidebarCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}>
          <div className={`absolute inset-0 transition-all duration-700 border-b border-white/5 ${
            isScrolled ? 'bg-slate-950/90 backdrop-blur-xl shadow-xl' : 'bg-transparent'
          }`} />

          <div className="flex items-center gap-6 flex-1 pointer-events-auto relative z-10">
            <div className="relative w-full max-w-sm hidden lg:block">
              <Icon name="Search" className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <input 
                type="text" 
                placeholder="Search articles, design trends..." 
                className="w-full bg-white/5 border border-white/10 backdrop-blur-md focus:bg-white/10 rounded-lg py-2.5 pl-12 pr-4 text-sm text-white placeholder:text-white/40 transition-all outline-none"
              />
            </div>
          </div>
        </header>

        {/* 大 Banner 区域 */}
        <section className="relative w-full overflow-hidden">
           <Banner isSidebarCollapsed={isSidebarCollapsed} />
        </section>

        {/* 文章列表与侧边栏动态布局 */}
        <div className={`w-full relative z-20 transition-all duration-500 ${isSidebarCollapsed ? 'pl-20' : 'pl-72'}`}>
          <main className="container mx-auto px-6 md:px-10 py-20 max-w-[1400px]">
            <ArticleList />
          </main>

          <footer className="border-t border-slate-200 py-16 bg-white">
            <div className="container mx-auto px-10">
              <div className="flex flex-col md:row justify-between items-center gap-6">
                <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em]">© 2024 Insight Hub • All Intelligence Reserved</p>
                <div className="flex gap-6 text-[10px] text-slate-400 font-black uppercase tracking-[0.2em]">
                  <a href="#" className="hover:text-indigo-600 transition-colors">Privacy</a>
                  <a href="#" className="hover:text-indigo-600 transition-colors">Terms</a>
                  <a href="#" className="hover:text-indigo-600 transition-colors">API</a>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default App;
