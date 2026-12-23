'use client';

import { motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import type { NavigationItem } from '../types';
import Link from 'next/link';

interface FooterProps {
  siteName: string;
  footerText?: string;
  icp?: string;
  navigation?: NavigationItem[];
}

export default function Footer({ siteName, footerText, icp, navigation = [] }: FooterProps) {
  const pathname = usePathname();
  const resolvedIcp = icp || '鲁ICP备2024094268号-2';
  const resolvedFooterText = footerText
    ? footerText.replace(/©\s*2024(?:\s*[–-]\s*\d{4})?/, '© 2024–2026')
    : `© 2024–2026 ${siteName}. All rights reserved.`;
  const footerNavigation = navigation
    .filter((item) => item.position === 'footer' && !item.parentId)
    .sort((left, right) => left.order - right.order);

  // Hide Footer on Admin and HandFlow pages
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/cs/') || pathname === '/handflow' || pathname === '/en' || pathname?.startsWith('/en/')) return null;

  return (
    <footer className="w-full border-t border-white/10 bg-[#02103d] pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:py-4">
      <div className="container mx-auto px-6 text-center">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
          <a href="https://theaitoolsdir.com/product/weilai-ai-portal?ref=badge">
            <img src="https://theaitoolsdir.com/badge/weilai-ai-portal.svg" alt="Featured on TheAIToolsDir" width="182" height="46" loading="lazy" decoding="async" />
          </a>
          <a href="https://thesaasdir.com/product/weilai-ai-portal?ref=badge">
            <img src="https://thesaasdir.com/badge/weilai-ai-portal.svg" alt="Featured on TheSaaSDir" width="182" height="46" loading="lazy" decoding="async" />
          </a>
          <a href="https://indielineup.com/product/weilai-ai-portal?ref=badge">
            <img src="https://indielineup.com/badge/weilai-ai-portal.svg" alt="Featured on IndieLineup" width="182" height="46" loading="lazy" decoding="async" />
          </a>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <span className="text-xs text-slate-400">
            {resolvedFooterText}
          </span>

          <Link href="/editorial-policy" className="text-xs text-slate-400 transition-colors hover:text-cyan-300">编辑政策</Link>
          <Link href="/gallery" className="text-xs text-slate-400 transition-colors hover:text-cyan-300">解决方案</Link>
          {footerNavigation.map((item) => (
            <Link key={item.id} href={item.href} className="text-xs text-slate-400 transition-colors hover:text-cyan-300">
              {item.label}
            </Link>
          ))}
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Link href="/links" className="font-medium text-cyan-300/90 transition-colors hover:text-cyan-200">友情链接</Link>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400">欢迎互换友链</span>
          </span>

          {resolvedIcp && (
            <a 
              href="https://beian.miit.gov.cn/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs text-slate-400 transition-colors hover:text-cyan-300 hover:underline"
            >
              {resolvedIcp}
            </a>
          )}
        </motion.div>
      </div>
    </footer>
  );
}
