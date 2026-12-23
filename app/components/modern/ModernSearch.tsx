'use client';

import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface ModernSearchProps {
  initialValue?: string;
  onSearch?: (query: string) => void;
  placeholder?: string;
  className?: string;
}

const ModernSearch: React.FC<ModernSearchProps> = ({ 
  initialValue = '', 
  onSearch,
  placeholder = "搜索文章、观点与案例…",
  className
}) => {
  const [inputValue, setInputValue] = useState(initialValue);
  const router = useRouter();

  const handleSearch = () => {
    const trimmed = inputValue.trim();

    if (onSearch) {
      onSearch(trimmed);
      return;
    }

    // Search results stay separate from topic browsing. Tags remain a curated
    // discovery path, while a query always opens a clearly labelled result view.
    router.push(trimmed ? `/?q=${encodeURIComponent(trimmed)}` : '/tags');
  };

  return (
    <div className={`search-hud site-search-control relative w-full group ${className || ''}`}>
      <button
        type="button"
        aria-label="提交搜索"
        className="site-search-icon absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/45 cursor-pointer hover:text-white transition-colors z-20"
        onClick={handleSearch}
      >
        <Search className="w-4 h-4 group-focus-within:text-indigo-400 transition-colors" />
      </button>
      <input
        type="text"
        aria-label="搜索站内文章"
        value={inputValue}
        onChange={(e) => {
          setInputValue(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            handleSearch();
          }
        }}
        placeholder={placeholder}
        className="site-search-input w-full h-11 bg-white/[0.06] border border-white/10 backdrop-blur-md focus:bg-white/10 focus:border-cyan-400/60 focus:shadow-[0_0_24px_rgba(34,211,238,0.14)] rounded-xl pl-12 pr-4 text-sm text-white placeholder:text-white/45 transition-all outline-none relative z-10 box-border"
      />
    </div>
  );
};

export default ModernSearch;
