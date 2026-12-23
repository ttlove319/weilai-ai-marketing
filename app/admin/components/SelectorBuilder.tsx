"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

type Selectors = {
  list: string;
  item: {
    root?: string;
    title?: string;
    url?: string;
    cover?: string;
    summary?: string;
    date?: string;
  };
  resolveUrlBase?: string;
};

function cssPath(el: Element, root?: Element) {
  const segments: string[] = [];
  let node: Element | null = el;
  const ownerDoc = el.ownerDocument || document;
  while (node && node !== ownerDoc.body && node !== root) {
    const tag = node.tagName.toLowerCase();
    const id = node.getAttribute("id");
    const classList = (node.getAttribute("class") || "")
      .split(" ")
      .filter(Boolean)
      .map((c) => `.${CSS.escape(c)}`)
      .join("");
    let segment = id ? `#${CSS.escape(id)}` : `${tag}${classList}`;
    const parent: Element | null = node.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter((s) => s.tagName === node!.tagName);
      if (siblings.length > 1) {
        const index = Array.from(parent.children).indexOf(node);
        segment += `:nth-child(${index + 1})`;
      }
    }
    segments.unshift(segment);
    node = parent;
  }
  return segments.join(" > ");
}

export default function SelectorBuilder({
  url,
  initialSelectors,
  onApply,
  onClose,
}: {
  url: string;
  initialSelectors?: string;
  onApply: (selectorsJson: string) => void;
  onClose: () => void;
}) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<"idle" | "done">("idle");
  const [selectors, setSelectors] = useState<Selectors>(() => {
    try {
      if (initialSelectors) return JSON.parse(initialSelectors);
    } catch {}
    return { list: "", item: {}, resolveUrlBase: "" };
  });
  const [hoverEl, setHoverEl] = useState<Element | null>(null);
  const [chosenEl, setChosenEl] = useState<Element | null>(null);
  const overlayContainerRef = useRef<HTMLDivElement | null>(null);
  const [tick, setTick] = useState(0);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [statusText, setStatusText] = useState<string>("");

  const [dragStyle, setDragStyle] = useState<React.CSSProperties | null>(null);
  const [hoverStyle, setHoverStyle] = useState<React.CSSProperties | null>(null);
  const [chosenStyle, setChosenStyle] = useState<React.CSSProperties | null>(null);

  const calculateStyle = (rect: { left: number; top: number; width: number; height: number }, overlayRect: DOMRect, iframeRect: DOMRect) => {
    return {
      left: iframeRect.left + rect.left - overlayRect.left,
      top: iframeRect.top + rect.top - overlayRect.top,
      width: rect.width,
      height: rect.height,
    };
  };

  useLayoutEffect(() => {
    const overlayRect = overlayContainerRef.current?.getBoundingClientRect();
    const iframeRect = frameRef.current?.getBoundingClientRect();
    
    if (!overlayRect || !iframeRect) return;

    if (dragRect) {
      setDragStyle({
        position: "absolute",
        border: "2px dashed rgba(59,130,246,0.8)",
        background: "rgba(59,130,246,0.15)",
        left: iframeRect.left + dragRect.left - overlayRect.left,
        top: iframeRect.top + dragRect.top - overlayRect.top,
        width: dragRect.width,
        height: dragRect.height,
      });
    } else {
      setDragStyle(null);
    }

    if (hoverEl) {
      const rect = (hoverEl as HTMLElement).getBoundingClientRect();
      setHoverStyle({
        position: "absolute",
        border: "2px solid rgba(59,130,246,0.8)",
        boxShadow: "0 0 0 10000px rgba(0,0,0,0.05)",
        ...calculateStyle(rect, overlayRect, iframeRect)
      });
    } else {
      setHoverStyle(null);
    }

    if (chosenEl) {
      const rect = (chosenEl as HTMLElement).getBoundingClientRect();
      setChosenStyle({
        position: "absolute",
        border: "2px solid rgba(16,185,129,0.9)",
        ...calculateStyle(rect, overlayRect, iframeRect)
      });
    } else {
      setChosenStyle(null);
    }
  }, [tick, dragRect, hoverEl, chosenEl]);

  const base = useMemo(() => {
    try {
      const u = new URL(url);
      return `${u.origin}${u.pathname.endsWith("/") ? u.pathname : u.pathname + "/"}`;
    } catch {
      return url;
    }
  }, [url]);

  useEffect(() => {
    setLoading(true);
  }, [url]);

  function pickBestElementInRect(doc: Document, rect: { left: number; top: number; width: number; height: number }) {
    const selBox = new DOMRect(rect.left, rect.top, rect.width, rect.height);
    let best: { el: Element; area: number } | null = null;
    const nodes = Array.from(doc.querySelectorAll("*"));
    for (const el of nodes) {
      const r = (el as HTMLElement).getBoundingClientRect();
      const bodyRect = doc.body.getBoundingClientRect();
      const box = new DOMRect(r.left - bodyRect.left, r.top - bodyRect.top, r.width, r.height);
      const ix = Math.max(0, Math.min(selBox.right, box.right) - Math.max(selBox.left, box.left));
      const iy = Math.max(0, Math.min(selBox.bottom, box.bottom) - Math.max(selBox.top, box.top));
      const area = ix * iy;
      if (area > 0) {
        if (!best || area > best.area) best = { el, area };
      }
    }
    return best?.el || null;
  }

  function signature(el: Element) {
    const tag = el.tagName.toLowerCase();
    const classes = Array.from(el.classList.values()).sort().join('.');
    return `${tag}${classes ? '.' + classes : ''}`;
  }

  function detectItemRoot(listEl: Element) {
    const allDesc = Array.from(listEl.querySelectorAll("*"));
    const groups = new Map<string, Element[]>();
    for (const el of allDesc) {
      const sig = signature(el);
      const arr = groups.get(sig) || [];
      arr.push(el);
      groups.set(sig, arr);
    }
    let bestGroup: Element[] = [];
    for (const arr of groups.values()) {
      if (arr.length >= 3) {
        const avgH = arr.reduce((s, e) => s + (e as HTMLElement).getBoundingClientRect().height, 0) / arr.length;
        if (avgH > 20 && arr.length > bestGroup.length) bestGroup = arr;
      }
    }
    const candidate = bestGroup[0] || null;
    return candidate ? cssPath(candidate, listEl) : undefined;
  }

  function findListContainer(doc: Document, start: Element) {
    let node: Element | null = start;
    while (node && node !== doc.body) {
      const itemRootSel = detectItemRoot(node);
      if (itemRootSel) {
        return { listEl: node, itemRootSel };
      }
      node = node.parentElement;
    }
    return null;
  }

  function findDesc(el: Element, selector: string) {
    return el.querySelector(selector) as Element | null;
  }

  function detectFields(itemEl: Element, listEl: Element, itemRootSelector?: string) {
    const titleCandidates = ['h1','h2','h3','.title','a'];
    const urlCandidates = ['a[href]'];
    const coverCandidates = ['img[src]'];
    const summaryCandidates = ['.summary','.desc','p'];
    const dateCandidates = ['time','.date','.time','span'];

    function pickText(cands: string[]) {
      for (const sel of cands) {
        const node = findDesc(itemEl, sel);
        if (node) {
          const text = (node.textContent || '').trim();
          if (text && text.length >= 6) return cssPath(node, itemEl);
        }
      }
      return undefined;
    }
    function pickHref(cands: string[]) {
      for (const sel of cands) {
        const node = findDesc(itemEl, sel);
        if (node) {
          const href = (node as HTMLAnchorElement).getAttribute('href');
          if (href) return cssPath(node, itemEl);
        }
      }
      return undefined;
    }
    function pickImg(cands: string[]) {
      for (const sel of cands) {
        const node = findDesc(itemEl, sel);
        if (node) {
          const src = (node as HTMLImageElement).getAttribute('src');
          if (src) return cssPath(node, itemEl);
        }
      }
      return undefined;
    }
    function pickDate(cands: string[]) {
      const dateRegex = /(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?|\d{1,2}[:时]\d{2}|今天|昨日|昨天|分钟前|小时前)/;
      for (const sel of cands) {
        const node = findDesc(itemEl, sel);
        if (node) {
          const text = (node.textContent || '').trim();
          if (dateRegex.test(text)) return cssPath(node, itemEl);
        }
      }
      return undefined;
    }

    const titleSel = pickText(titleCandidates);
    const urlSel = pickHref(urlCandidates);
    const coverSel = pickImg(coverCandidates);
    let summarySel = pickText(summaryCandidates);
    if (summarySel && summarySel === titleSel) summarySel = undefined;
    const dateSel = pickDate(dateCandidates);

    return {
      list: cssPath(listEl),
      item: {
        root: itemRootSelector,
        title: titleSel,
        url: urlSel,
        cover: coverSel,
        summary: summarySel,
        date: dateSel,
      }
    } as Selectors;
  }

  function autoDetectFromTarget(target: Element, doc: Document) {
    setStatusText("");
    const found = findListContainer(doc, target);
    let listEl: Element | null = null;
    let itemRootSel: string | undefined = undefined;
    if (found) {
      listEl = found.listEl;
      itemRootSel = found.itemRootSel;
    } else {
      // fallback: use clicked element as listEl
      listEl = target;
      itemRootSel = detectItemRoot(listEl);
    }
    const itemRootEl = itemRootSel ? listEl.querySelector(itemRootSel) : null;
    const firstItemEl = itemRootEl || listEl.querySelector('article, li, div, a');
    if (!firstItemEl) {
      setStatusText("未识别到列表结构，请尝试点击或框选更大的区域");
      return;
    }
    const detected = detectFields(firstItemEl, listEl, itemRootSel);
    setSelectors({
      ...detected,
      resolveUrlBase: base,
    });
    setStage("done");
    const itemsCount = itemRootSel ? listEl.querySelectorAll(itemRootSel).length : 0;
    setStatusText(itemsCount >= 3 ? `已识别：列表(${cssPath(listEl)}), 单条(${itemRootSel}), 项数≈${itemsCount}` : "已识别：列表与字段（单条容器未明显重复，已尽力推断）");
  }

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !frame.contentWindow) return;
    const doc = frame.contentDocument!;
      const onLoad = () => {
        setLoading(false);
      // prevent navigation inside iframe
      doc.addEventListener("click", (e: MouseEvent) => e.preventDefault(), { capture: true });
      const onMove = (e: MouseEvent) => {
        const target = e.target as Element | null;
        if (!target || !(target instanceof Element)) return;
        setHoverEl(target);
      };
      const onClick = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const target = e.target as Element | null;
        if (!target || !(target instanceof Element)) return;
        setChosenEl(target);
        setTick((t) => t + 1);
        autoDetectFromTarget(target, doc);
      };
      const onMouseDown = (e: MouseEvent) => {
        const rect = doc.body.getBoundingClientRect();
        setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setDragRect({ left: e.clientX - rect.left, top: e.clientY - rect.top, width: 0, height: 0 });
      };
      const onMouseMoveDrag = (e: MouseEvent) => {
        if (!dragStart) return;
        const rect = doc.body.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const left = Math.min(dragStart.x, x);
        const top = Math.min(dragStart.y, y);
        const width = Math.abs(x - dragStart.x);
        const height = Math.abs(y - dragStart.y);
        setDragRect({ left, top, width, height });
      };
      const onMouseUp = (_e: MouseEvent) => {
        if (!dragRect) return;
        const target = pickBestElementInRect(doc, dragRect);
        if (target) {
          setChosenEl(target);
          setTick((t) => t + 1);
          autoDetectFromTarget(target, doc);
        }
        setDragStart(null);
        setDragRect(null);
      };
      doc.addEventListener("mousemove", onMove, { capture: true });
      doc.addEventListener("click", onClick, { capture: true });
      doc.addEventListener("mousedown", onMouseDown, { capture: true });
      doc.addEventListener("mousemove", onMouseMoveDrag, { capture: true });
      doc.addEventListener("mouseup", onMouseUp, { capture: true });
      doc.addEventListener("scroll", () => setTick((t) => t + 1), { capture: true });
      frame.addEventListener("beforeunload", () => {
        doc.removeEventListener("mousemove", onMove, { capture: true } as any);
        doc.removeEventListener("click", onClick, { capture: true } as any);
        doc.removeEventListener("mousedown", onMouseDown, { capture: true } as any);
        doc.removeEventListener("mousemove", onMouseMoveDrag, { capture: true } as any);
        doc.removeEventListener("mouseup", onMouseUp, { capture: true } as any);
        doc.removeEventListener("scroll", () => setTick((t) => t + 1), { capture: true } as any);
      });
    };
    frame.addEventListener("load", onLoad);
    return () => {
      frame.removeEventListener("load", onLoad);
    };
  }, [stage, selectors.list, selectors.item.root, base]);

  const apply = () => {
    onApply(JSON.stringify(selectors, null, 2));
  };

  const resetStage = () => {
    setStage("idle");
    setSelectors({ list: "", item: {}, resolveUrlBase: base });
    setChosenEl(null);
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex flex-col">
      <div className="flex items-center justify-between p-3 border-b border-gray-700 bg-gray-900">
        <div className="text-white font-semibold text-sm">{statusText || '可视化选择器：在左侧直接点击或框选列表区域，自动识别 JSON'}</div>
        <div className="flex items-center gap-2">
          <button onClick={resetStage} className="px-3 py-1.5 text-xs text-gray-300 border border-gray-700 rounded">
            重新选择
          </button>
          <button onClick={onClose} className="px-3 py-1.5 text-xs text-gray-300 border border-gray-700 rounded">
            关闭
          </button>
          <button onClick={apply} className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded">
            应用到任务
          </button>
        </div>
      </div>
      <div className="grid grid-cols-12 gap-0 flex-1">
        <div className="col-span-8 relative bg-white">
          {loading && <div className="flex items-center justify-center h-full text-gray-600 text-sm">预览加载中...</div>}
          <iframe
            ref={frameRef}
            className="w-full h-full"
            src={`/api/crawler/preview?url=${encodeURIComponent(url)}`}
            sandbox="allow-same-origin allow-scripts"
          />
          <div ref={overlayContainerRef} className="pointer-events-none absolute inset-0">
            {dragStyle && <div style={dragStyle} />}
            {hoverStyle && <div style={hoverStyle} />}
            {chosenStyle && <div style={chosenStyle} />}
          </div>
        </div>
        <div className="col-span-4 border-l border-gray-700 bg-gray-900 p-4 space-y-3">
          <div className="text-xs text-gray-300">预览源：{url}</div>
          <div className="text-xs text-gray-300">Base：{base}</div>
          <div className="text-xs text-gray-400">选择器 JSON</div>
          <textarea
            className="w-full h-72 bg-gray-950/90 border border-gray-800 rounded p-2 text-white text-xs font-mono"
            value={JSON.stringify(selectors, null, 2)}
            onChange={(e) => {
              try {
                setSelectors(JSON.parse(e.target.value));
              } catch {}
            }}
          />
          <div className="text-[10px] text-gray-500">
            按提示依次点击页面元素进行选择，左侧蓝框为当前悬停元素，高亮绿框为已选择元素。
          </div>
        </div>
      </div>
    </div>
  );
}
