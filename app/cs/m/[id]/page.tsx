'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';

interface Message {
  id: string;
  role: string;
  content: string;
  contentType: string;
  createdAt: string;
}

interface ConversationDetail {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  visitor: {
    ip: string;
    location: string | null;
    userAgent: string | null;
    visitTime: string;
  } | null;
  messages: Message[];
}

function fmtTime(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return '';
  }
}

function sortMessages(list: Message[]): Message[] {
  return [...list].sort((a, b) => {
    const ta = new Date(a.createdAt).getTime() || 0;
    const tb = new Date(b.createdAt).getTime() || 0;
    if (ta !== tb) return ta - tb;
    return String(a.id).localeCompare(String(b.id));
  });
}

function normalizeMessages(raw: unknown): Message[] {
  const list = Array.isArray(raw) ? (raw as Message[]) : [];
  return sortMessages(
    list.filter((m) => m && typeof m === 'object' && m.id && typeof m.content === 'string')
  );
}

function upsertMessage(list: Message[], msg: Message): Message[] {
  const map = new Map<string, Message>();
  for (const m of list) map.set(m.id, m);
  map.set(msg.id, msg);
  return sortMessages(Array.from(map.values()));
}

const CS_M_UI_VER = 'm3-kb';

export default function CsMobileReplyPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  // visualViewport-driven shell: keeps composer above IME in Feishu/iOS WebView
  const [shell, setShell] = useState({ top: 0, height: 0, keyboard: 0 });
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const fetchSeq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const keyboardOpenRef = useRef(false);

  const scrollToBottom = useCallback((force = false) => {
    const el = scrollRef.current;
    const run = () => {
      if (el) el.scrollTop = el.scrollHeight;
      bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'auto' });
    };
    run();
    requestAnimationFrame(run);
    setTimeout(run, 50);
    setTimeout(run, 180);
    if (force) {
      setTimeout(run, 350);
      setTimeout(run, 550);
    }
  }, []);

  const pendingKbScroll = useRef(false);

  // Lock document scroll; size shell to visualViewport (shrinks when keyboard opens).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyH = body.style.height;
    const prevOverscroll = body.style.overscrollBehavior;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.height = '100%';
    body.style.overscrollBehavior = 'none';

    const apply = () => {
      const vv = window.visualViewport;
      const height = vv?.height || window.innerHeight || html.clientHeight;
      const top = vv?.offsetTop || 0;
      const keyboard = Math.max(0, (window.innerHeight || height) - height - top);
      const wasOpen = keyboardOpenRef.current;
      const open = keyboard > 80;
      keyboardOpenRef.current = open;
      setShell({ top, height, keyboard });
      if (open && (!wasOpen || pendingKbScroll.current)) {
        pendingKbScroll.current = false;
        scrollToBottom(true);
      }
    };

    apply();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', apply);
    vv?.addEventListener('scroll', apply);
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      vv?.removeEventListener('resize', apply);
      vv?.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
      window.removeEventListener('orientationchange', apply);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.height = prevBodyH;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [scrollToBottom]);

  // Strip ?h= from URL after middleware consumed it (keeps address bar clean).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const u = new URL(window.location.href);
    if (!u.searchParams.has('h')) return;
    u.searchParams.delete('h');
    window.history.replaceState({}, '', u.pathname + (u.search || ''));
  }, []);

  const fetchDetail = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!id) return;
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const ac = new AbortController();
      abortRef.current = ac;
      const seq = ++fetchSeq.current;
      try {
        const res = await fetch(`/api/admin/conversations/${id}`, {
          credentials: 'include',
          cache: 'no-store',
          headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
          signal: ac.signal,
        });
        if (seq !== fetchSeq.current) return;
        if (res.status === 401) {
          setError('登录已失效，请从飞书通知重新打开（点新卡片）。');
          setConversation(null);
          return;
        }
        if (!res.ok) {
          if (!opts?.silent) setError('会话加载失败');
          return;
        }
        const data = await res.json();
        if (seq !== fetchSeq.current) return;
        const messages = normalizeMessages(data.messages ?? data.message);
        setConversation((prev) => {
          if (sendingRef.current && prev?.messages?.length) {
            const merged = [...prev.messages];
            const ids = new Set(merged.map((m) => m.id));
            for (const m of messages) {
              if (!ids.has(m.id)) {
                merged.push(m);
                ids.add(m.id);
              }
            }
            return { ...data, messages: sortMessages(merged) };
          }
          return { ...data, messages };
        });
        setError('');
        fetch(`/api/admin/conversations/${id}/read`, {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
        }).catch(() => {});
      } catch (e: unknown) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        console.error(e);
        if (!opts?.silent) setError('网络错误');
      } finally {
        if (seq === fetchSeq.current) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    fetchDetail();
    const interval = setInterval(() => {
      if (sendingRef.current) return;
      fetchDetail({ silent: true });
    }, 4000);
    return () => {
      clearInterval(interval);
      abortRef.current?.abort();
    };
  }, [fetchDetail]);

  const lastMessageId =
    conversation?.messages && conversation.messages.length > 0
      ? conversation.messages[conversation.messages.length - 1]?.id
      : undefined;

  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages?.length, lastMessageId, shell.height, shell.keyboard, scrollToBottom]);

  const handleSend = async () => {
    const text = replyText.trim();
    if (!text || !id || sending) return;
    setSending(true);
    sendingRef.current = true;
    try {
      const res = await fetch(`/api/admin/conversations/${id}/reply`, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ content: text }),
      });
      if (!res.ok) {
        alert(res.status === 401 ? '登录已失效，请从飞书重新打开' : '发送失败');
        return;
      }
      const created = (await res.json()) as Message;
      if (created?.id) {
        setConversation((prev) => {
          if (!prev) {
            return {
              id,
              status: 'active',
              createdAt: created.createdAt,
              updatedAt: created.createdAt,
              visitor: null,
              messages: [created],
            };
          }
          return {
            ...prev,
            updatedAt: created.createdAt || prev.updatedAt,
            messages: upsertMessage(prev.messages || [], {
              id: created.id,
              role: created.role || 'admin',
              content: created.content || text,
              contentType: created.contentType || 'text',
              createdAt: created.createdAt || new Date().toISOString(),
            }),
          };
        });
        scrollToBottom(true);
      }
      setReplyText('');
      await fetchDetail({ silent: true });
      scrollToBottom(true);
      inputRef.current?.focus();
    } catch (e) {
      console.error(e);
      alert('发送失败');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const onComposerFocus = () => {
    pendingKbScroll.current = true;
    scrollToBottom(true);
    // Feishu often animates keyboard over ~250–400ms
    setTimeout(() => scrollToBottom(true), 100);
    setTimeout(() => scrollToBottom(true), 280);
    setTimeout(() => scrollToBottom(true), 480);
  };

  const messages = conversation?.messages || [];
  const shellHeight = shell.height > 0 ? shell.height : undefined;
  const safeBottom = shell.keyboard > 40 ? 8 : undefined;

  return (
    <div
      style={{
        position: 'fixed',
        top: shell.top || 0,
        left: 0,
        right: 0,
        height: shellHeight ?? '100dvh',
        maxHeight: shellHeight ?? '100dvh',
        display: 'flex',
        flexDirection: 'column',
        background: '#0b1220',
        color: '#e8eefc',
        fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif',
        overflow: 'hidden',
        boxSizing: 'border-box',
        // When vv API missing, still respect iOS home indicator
        paddingBottom: shell.keyboard > 40 ? 0 : 'env(safe-area-inset-bottom)',
      }}
    >
      <header
        style={{
          flexShrink: 0,
          padding: '10px 16px',
          background: 'rgba(18,26,43,.98)',
          borderBottom: '1px solid rgba(255,255,255,.08)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div
          style={{
            fontWeight: 700,
            fontSize: 16,
            display: 'flex',
            justifyContent: 'space-between',
            gap: 8,
            alignItems: 'baseline',
          }}
        >
          <span>客服回复</span>
          <span style={{ fontSize: 10, opacity: 0.45, fontWeight: 500 }}>{CS_M_UI_VER}</span>
        </div>
        <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4, wordBreak: 'break-all' }}>
          {conversation?.visitor?.ip
            ? `访客 ${conversation.visitor.ip}${
                conversation.visitor.location ? ' · ' + conversation.visitor.location : ''
              }`
            : id
              ? `会话 ${id.slice(0, 8)}…`
              : '加载中'}
        </div>
      </header>

      <div
        ref={scrollRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '12px 12px 4px',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
        }}
      >
        {loading && !conversation ? (
          <p style={{ textAlign: 'center', opacity: 0.7, marginTop: 40 }}>加载会话…</p>
        ) : error && !conversation ? (
          <p style={{ textAlign: 'center', color: '#ff8b8b', marginTop: 40, padding: 16 }}>{error}</p>
        ) : (
          messages.map((m) => {
            const isAdmin = m.role === 'admin' || m.role === 'assistant' || m.role === 'bot';
            const isVisitor = m.role === 'user' || m.role === 'visitor';
            const mine = isAdmin;
            return (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  justifyContent: mine ? 'flex-end' : 'flex-start',
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    maxWidth: '86%',
                    padding: '10px 12px',
                    borderRadius: mine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    background: mine ? '#6d28d9' : '#1e293b',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    lineHeight: 1.45,
                    fontSize: 15,
                  }}
                >
                  <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 4 }}>
                    {mine ? '客服' : isVisitor ? '访客' : m.role} · {fmtTime(m.createdAt)}
                  </div>
                  {m.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} aria-hidden style={{ height: 12, flexShrink: 0 }} />
      </div>

      <div
        ref={composerRef}
        style={{
          flexShrink: 0,
          padding: safeBottom != null ? `10px 12px ${safeBottom}px` : '10px 12px 10px',
          background: 'rgba(18,26,43,.98)',
          borderTop: '1px solid rgba(255,255,255,.08)',
          display: 'flex',
          gap: 8,
          alignItems: 'flex-end',
        }}
      >
        <textarea
          ref={inputRef}
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          onFocus={onComposerFocus}
          placeholder="输入回复…"
          rows={2}
          enterKeyHint="send"
          style={{
            flex: 1,
            resize: 'none',
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,.12)',
            background: '#0f172a',
            color: '#e8eefc',
            padding: '10px 12px',
            fontSize: 16,
            lineHeight: 1.4,
            outline: 'none',
            maxHeight: 120,
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !replyText.trim()}
          style={{
            border: 'none',
            borderRadius: 12,
            padding: '12px 16px',
            background: sending || !replyText.trim() ? '#4c1d95' : '#7c3aed',
            color: '#fff',
            fontWeight: 600,
            fontSize: 15,
            opacity: sending || !replyText.trim() ? 0.6 : 1,
            minWidth: 72,
          }}
        >
          {sending ? '…' : '发送'}
        </button>
      </div>
    </div>
  );
}
