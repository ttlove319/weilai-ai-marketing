"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Search } from 'lucide-react';

function SearchInput({ mobile = false }: { mobile?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState('');

  // Sync search input with URL if on searchable pages
  useEffect(() => {
    if (['/admin/posts', '/admin/updates', '/admin/hot-articles', '/admin/thoughts'].includes(pathname)) {
      const q = searchParams.get('search');
      if (q) setSearchQuery(q);
    } else {
      setSearchQuery('');
    }
  }, [pathname, searchParams]);

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      doSearch();
    }
  };

  const doSearch = () => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) {
      params.set('search', searchQuery.trim());
    }
    
    // Determine target page based on current path
    let targetPath = '/admin/posts';
    if (pathname === '/admin/updates') targetPath = '/admin/updates';
    else if (pathname === '/admin/hot-articles') targetPath = '/admin/hot-articles';
    else if (pathname === '/admin/thoughts') targetPath = '/admin/thoughts';
    
    // If not on any of these pages, default to posts search
    
    const url = `${targetPath}?${params.toString()}`;
    if (mobile) router.push(url);
    else window.location.href = url;
  };

  const getPlaceholder = () => {
    if (pathname === '/admin/updates') return '搜索动态...';
    if (pathname === '/admin/hot-articles') return '搜索热点...';
    if (pathname === '/admin/thoughts') return '搜索畅想...';
    return '搜索文章...';
  };

  return (
    <div className={`relative group ${mobile ? 'block' : 'hidden md:block'}`}>
      <Search 
        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 group-hover:text-purple-500 transition-colors cursor-pointer" 
        size={16} 
        onClick={doSearch}
      />
      <input 
        type="text" 
        placeholder={getPlaceholder()}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={handleSearch}
        className="bg-gray-800 border-none rounded-full py-1.5 pl-10 pr-4 text-sm text-gray-300 focus:ring-1 focus:ring-purple-500 w-64 transition-all"
      />
    </div>
  );
}

export default function AdminSearch({ mobile = false }: { mobile?: boolean }) {
  return (
    <Suspense fallback={<div className="w-64 h-8 bg-gray-800 rounded-full animate-pulse hidden md:block" />}>
      <SearchInput mobile={mobile} />
    </Suspense>
  );
}
