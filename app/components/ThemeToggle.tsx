'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'dark' | 'light';

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove('dark', 'light');
  root.classList.add(theme);
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    const current = document.documentElement.classList.contains('light') ? 'light' : 'dark';
    setTheme(current);
  }, []);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    localStorage.setItem('weilai-theme', next);
    setTheme(next);
  };

  const isLight = theme === 'light';
  return (
    <button
      type="button"
      onClick={toggle}
      className={`site-chrome-control grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:border-cyan-300/50 hover:bg-cyan-300/10 hover:text-cyan-200 ${className}`}
      aria-label={isLight ? '切换到深色模式' : '切换到浅色模式'}
      title={isLight ? '深色模式' : '浅色模式'}
      aria-pressed={isLight}
    >
      {isLight ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
    </button>
  );
}
