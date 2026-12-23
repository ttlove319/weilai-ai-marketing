"use client";

import { useEffect } from "react";

const JWEIXIN_SRC = "https://res.wx.qq.com/open/js/jweixin-1.6.0.js";

declare global {
  interface Window {
    wx?: {
      config: (cfg: Record<string, unknown>) => void;
      ready: (cb: () => void) => void;
      error: (cb: (err: unknown) => void) => void;
      updateAppMessageShareData?: (data: Record<string, unknown>) => void;
      updateTimelineShareData?: (data: Record<string, unknown>) => void;
      onMenuShareAppMessage?: (data: Record<string, unknown>) => void;
      onMenuShareTimeline?: (data: Record<string, unknown>) => void;
    };
  }
}

function isMicroMessenger(): boolean {
  if (typeof navigator === "undefined") return false;
  return /MicroMessenger/i.test(navigator.userAgent || "");
}

function readMeta(property: string): string {
  const byProp = document.querySelector(`meta[property="${property}"]`);
  if (byProp) return byProp.getAttribute("content") || "";
  const byName = document.querySelector(`meta[name="${property}"]`);
  if (byName) return byName.getAttribute("content") || "";
  return "";
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null;
    if (existing) {
      if ((existing as HTMLScriptElement & { dataset?: DOMStringMap }).dataset?.loaded === "1" || (window as unknown as { wx?: unknown }).wx) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("jweixin load failed")), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => {
      s.dataset.loaded = "1";
      resolve();
    };
    s.onerror = () => reject(new Error("jweixin load failed"));
    document.head.appendChild(s);
  });
}

/**
 * WeChat in-app H5 share bootstrap.
 * Only runs under MicroMessenger; fails soft on any error.
 */
export default function WeChatShareBootstrap() {
  useEffect(() => {
    if (!isMicroMessenger()) return;

    let cancelled = false;

    (async () => {
      try {
        const pageUrl = window.location.href.split("#")[0];
        const signRes = await fetch(
          `/api/wechat/js-sdk-sign?url=${encodeURIComponent(pageUrl)}`,
          { cache: "no-store" }
        );
        if (!signRes.ok || cancelled) return;
        const cfg = await signRes.json();
        if (!cfg?.appId || !cfg?.signature || cancelled) return;

        await loadScript(JWEIXIN_SRC);
        if (cancelled || !window.wx) return;

        const title = readMeta("og:title") || document.title || "";
        const desc = readMeta("og:description") || "";
        let imgUrl = readMeta("og:image") || "";
        if (imgUrl.startsWith("/")) {
          imgUrl = `${window.location.origin}${imgUrl}`;
        }
        const link = pageUrl;

        window.wx.config({
          debug: false,
          appId: cfg.appId,
          timestamp: cfg.timestamp,
          nonceStr: cfg.nonceStr,
          signature: cfg.signature,
          jsApiList: [
            "updateAppMessageShareData",
            "updateTimelineShareData",
            "onMenuShareAppMessage",
            "onMenuShareTimeline",
          ],
        });

        window.wx.ready(() => {
          if (cancelled) return;
          const appMessage = { title, desc, link, imgUrl };
          const timeline = { title, link, imgUrl };
          try {
            window.wx?.updateAppMessageShareData?.(appMessage);
          } catch {
            /* fail soft */
          }
          try {
            window.wx?.updateTimelineShareData?.(timeline);
          } catch {
            /* fail soft */
          }
          try {
            window.wx?.onMenuShareAppMessage?.(appMessage);
          } catch {
            /* fail soft */
          }
          try {
            window.wx?.onMenuShareTimeline?.(timeline);
          } catch {
            /* fail soft */
          }
        });

        window.wx.error(() => {
          /* fail soft — invalid signature / domain not verified, etc. */
        });
      } catch {
        /* fail soft */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
