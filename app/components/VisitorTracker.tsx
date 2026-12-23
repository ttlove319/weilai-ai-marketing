'use client';

import { useEffect, startTransition } from 'react';
import { usePathname } from 'next/navigation';
import { trackVisitor } from '@/app/actions/track-visitor';

/**
 * 访客来源采集 (2026-09-20 修复)
 *
 * 为什么必须在前端读 document.referrer：
 *   trackVisitor 是 Server Action，浏览器发起该 POST 时带的 Referer 头
 *   等于「当前页面 URL」（即本站域名），而非访客来路 —— 后端拿到的永远是
 *   www.weilai.wang，导致来源统计里只有一个地址。
 *   真实来路只存在于浏览器的 document.referrer 中，必须由客户端读取后传上去。
 *
 * 用 sessionStorage 固定「会话首个来源」：
 *   站点是 SPA，站内跳转时 document.referrer 不变；但用户刷新页面后它会变成
 *   本站域名，从而丢失原始来源。因此首次进入即锁定，整会话沿用。
 */
const SESSION_REFERRER_KEY = 'visitor_entry_referrer_v1';

function getEntryReferrer(): string {
  if (typeof window === 'undefined') return '';
  try {
    const cached = window.sessionStorage.getItem(SESSION_REFERRER_KEY);
    if (cached !== null) return cached; // 已锁定（空字符串也是有效结果）
    const ref = document.referrer || '';
    window.sessionStorage.setItem(SESSION_REFERRER_KEY, ref);
    return ref;
  } catch {
    // 隐私模式等场景 sessionStorage 不可用，降级为当次 document.referrer
    return document.referrer || '';
  }
}

export default function VisitorTracker() {
  const pathname = usePathname();

  useEffect(() => {
    // Don't track if we are in an iframe (e.g. HandFlow system)
    if (typeof window !== 'undefined' && window.self !== window.top) {
      return;
    }

    if (pathname) {
      // Small delay to ensure we are not tracking redirects too aggressively
      const timer = setTimeout(() => {
        const referrer = getEntryReferrer();
        startTransition(() => {
          trackVisitor(pathname, referrer).catch(() => {
            // Ignore errors silently to avoid console noise on aborts
          });
        });
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [pathname]);

  return null;
}
