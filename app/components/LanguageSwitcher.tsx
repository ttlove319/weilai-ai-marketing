'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function LanguageSwitcher() {
  const pathname = usePathname();
  const isEnglishPage = pathname === '/en' || pathname.startsWith('/en/');

  return (
    <Link
      href={isEnglishPage ? '/' : '/en'}
      hrefLang={isEnglishPage ? 'zh-CN' : 'en'}
      lang={isEnglishPage ? 'zh-CN' : 'en'}
      className="site-chrome-control inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 px-3 text-xs font-bold tracking-wide text-white transition-colors hover:border-cyan-300/50 hover:bg-cyan-300/10 hover:text-cyan-200"
      aria-label={isEnglishPage ? '切换到中文' : 'Switch to English'}
      title={isEnglishPage ? '中文' : 'English'}
    >
      <span className="sm:hidden">{isEnglishPage ? '中' : 'EN'}</span>
      <span className="hidden sm:inline">{isEnglishPage ? '中文' : 'English'}</span>
    </Link>
  );
}
