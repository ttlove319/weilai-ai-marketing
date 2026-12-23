'use client';

import { useEffect } from 'react';

export default function ErrorNoiseFilter() {
  useEffect(() => {
    const origError = console.error;
    const filterConsoleError = (...args: any[]) => {
      const text = args
        .map((a) => {
          if (typeof a === 'string') return a;
          let str = '';
          if (a && typeof a === 'object') {
            if ('message' in a) str += String((a as any).message);
            if ('stack' in a) str += ' ' + String((a as any).stack);
            if ('digest' in a) str += ' ' + String((a as any).digest);
          } else {
             str += String(a);
          }
          return str;
        })
        .join(' ');
      if (
        text.includes('net::ERR_ABORTED') || 
        text.includes('?_rsc=') || 
        text.includes('data-doubao-translate-traverse-mark') ||
        (text.includes('hydration') && text.includes('doubao')) ||
        text.includes('AbortError') ||
        text.includes('The user aborted a request') ||
        text.includes('createFetch') // Filter by stack trace keyword if present in text
      ) return;
      origError(...args);
    };
    console.error = filterConsoleError;

    const onUnhandledRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason;
      const msg =
        typeof reason === 'string'
          ? reason
          : reason && typeof reason === 'object' && 'message' in reason
          ? String((reason as any).message)
          : String(reason);

      // Handle chunk load errors in promises
      if (
        msg.includes('Loading chunk') || 
        msg.includes('Failed to load chunk') ||
        msg.includes('chunk load error')
      ) {
        console.warn('Chunk load error in promise detected, reloading page...', msg);
        window.location.reload();
        return;
      }

      if (msg.includes('AbortError')) {
        e.preventDefault();
        return;
      }
    };

    const onError = (e: ErrorEvent) => {
      const msg = e.message || (e.error && (e.error as any).message) || '';
      
      // Handle chunk load errors
      if (
        msg.includes('Loading chunk') || 
        msg.includes('Failed to load chunk') ||
        msg.includes('chunk load error')
      ) {
        console.warn('Chunk load error detected, reloading page...', msg);
        window.location.reload();
        return;
      }

      if (msg.includes('net::ERR_ABORTED') || msg.includes('AbortError')) {
        e.preventDefault();
        return;
      }
    };

    window.addEventListener('unhandledrejection', onUnhandledRejection);
    window.addEventListener('error', onError);

    return () => {
      console.error = origError;
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
      window.removeEventListener('error', onError);
    };
  }, []);

  return null;
}

