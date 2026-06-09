"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X, Send } from "lucide-react";
import { useComments } from "@/lib/comments/store";
import {
  COMMENT_UI,
  captureAnchor,
  resolveAnchor,
  topElementExcludingUi,
} from "@/lib/comments/selector";
import {
  CATEGORY_META,
  PRIORITY_META,
  ROLE_META,
  ROLE_FALLBACK,
  type CommentCategory,
  type CommentPriority,
} from "@/lib/comments/types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface PinPos {
  x: number;
  y: number;
  visible: boolean;
}

export function CommentLayer() {
  const pathname = usePathname();
  const enabled = useComments((s) => s.enabled);
  const comments = useComments((s) => s.comments);
  const draft = useComments((s) => s.draft);
  const beginDraft = useComments((s) => s.beginDraft);
  const cancelDraft = useComments((s) => s.cancelDraft);
  const addComment = useComments((s) => s.addComment);
  const setEnabled = useComments((s) => s.setEnabled);
  const setPanelOpen = useComments((s) => s.setPanelOpen);
  const focus = useComments((s) => s.focus);

  const pageComments = comments.filter((c) => c.page === pathname);

  const [hoverRect, setHoverRect] = useState<DOMRect | null>(null);
  const [pins, setPins] = useState<Record<string, PinPos>>({});
  const draftRef = useRef(draft);
  draftRef.current = draft;

  // composer form state
  const [text, setText] = useState("");
  const [category, setCategory] = useState<CommentCategory>("ux");
  const [priority, setPriority] = useState<CommentPriority>("medium");
  const textRef = useRef(text);
  textRef.current = text;

  useEffect(() => {
    if (draft) {
      setText("");
      setCategory("ux");
      setPriority("medium");
    }
  }, [draft]);

  /* ── hover highlight + click capture while comment mode is on ─────────── */
  useEffect(() => {
    if (!enabled) {
      setHoverRect(null);
      return;
    }
    const move = (e: MouseEvent) => {
      if (draftRef.current) return;
      const el = topElementExcludingUi(e.clientX, e.clientY);
      setHoverRect(el ? el.getBoundingClientRect() : null);
    };
    const click = (e: MouseEvent) => {
      const t = e.target as Element;
      if (t.closest(COMMENT_UI)) return; // interacting with our own UI
      e.preventDefault();
      e.stopPropagation();
      if (draftRef.current) {
        cancelDraft();
        setHoverRect(null);
        return;
      }
      const el = topElementExcludingUi(e.clientX, e.clientY);
      if (el) {
        beginDraft({ anchor: captureAnchor(el, e.clientX, e.clientY), x: e.clientX, y: e.clientY });
        setHoverRect(null);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (draftRef.current) {
        // Don't silently discard a comment in progress — keep the draft if typed.
        if (textRef.current.trim()) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        cancelDraft();
      } else {
        setEnabled(false);
      }
    };
    document.addEventListener("mousemove", move, true);
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("mousemove", move, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [enabled, beginDraft, cancelDraft, setEnabled]);

  /* ── pin positioning (anchored to live element rects) ────────────────── */
  useEffect(() => {
    if (pageComments.length === 0) {
      setPins({});
      return;
    }
    const cache = new Map<string, Element | null>();
    let raf = 0;

    const compute = () => {
      raf = 0;
      const next: Record<string, PinPos> = {};
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      for (const c of pageComments) {
        let el = cache.get(c.id) ?? null;
        if (!el || !el.isConnected) {
          el = resolveAnchor(c.anchor);
          cache.set(c.id, el);
        }
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const off = r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw;
        next[c.id] = {
          x: clamp(r.left + c.anchor.xRatio * r.width, 8, vw - 8),
          y: clamp(r.top + c.anchor.yRatio * r.height, 8, vh - 8),
          visible: !off && (r.width > 0 || r.height > 0),
        };
      }
      setPins((prev) => {
        const ka = Object.keys(prev);
        const kb = Object.keys(next);
        if (ka.length === kb.length) {
          let same = true;
          for (const k of kb) {
            const a = prev[k];
            const b = next[k];
            if (!a || a.x !== b.x || a.y !== b.y || a.visible !== b.visible) {
              same = false;
              break;
            }
          }
          if (same) return prev;
        }
        return next;
      });
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    const invalidate = () => {
      cache.clear();
      schedule();
    };

    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(document.documentElement);
    const mo = new MutationObserver((muts) => {
      const relevant = muts.filter((m) => !(m.target as Element).closest?.(COMMENT_UI));
      if (relevant.length === 0) return;
      // Only structural changes can detach cached elements → re-resolve then.
      if (relevant.some((m) => m.type === "childList")) invalidate();
      else schedule(); // attribute changes can move elements; reposition only
    });
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden"],
    });
    const interval = window.setInterval(schedule, 400);
    schedule();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule, { capture: true } as EventListenerOptions);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
      mo.disconnect();
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, comments]);

  const submit = () => {
    if (!text.trim()) return;
    addComment({ page: pathname, text, category, priority });
  };

  const openComment = (id: string) => {
    focus(id);
    setPanelOpen(true);
  };

  const composerPos = draft
    ? {
        left: clamp(draft.x, 16, (typeof window !== "undefined" ? window.innerWidth : 1200) - 340),
        top: clamp(draft.y + 12, 16, (typeof window !== "undefined" ? window.innerHeight : 800) - 320),
      }
    : null;

  return (
    <div data-comment-ui className="pointer-events-none fixed inset-0 z-[55]">
      {/* hover highlight */}
      {enabled && hoverRect && !draft && (
        <div
          className="pointer-events-none absolute rounded-md ring-2 ring-ploy ring-offset-0 transition-[width,height,transform] duration-75"
          style={{
            transform: `translate(${hoverRect.left}px, ${hoverRect.top}px)`,
            width: hoverRect.width,
            height: hoverRect.height,
            background: "rgba(241,85,108,0.08)",
          }}
        />
      )}

      {/* mode banner */}
      {enabled && !draft && (
        <div
          data-comment-ui
          className="pointer-events-auto fixed left-1/2 top-3 -translate-x-1/2 rounded-full bg-ploy px-4 py-1.5 text-sm font-medium text-white shadow-soft"
        >
          🖱️ โหมดคอมเมนต์เปิดอยู่ — คลิกองค์ประกอบใดก็ได้เพื่อแสดงความคิดเห็น (ESC เพื่อออก)
        </div>
      )}

      {/* existing pins */}
      {pageComments.map((c) => {
        const p = pins[c.id];
        if (!p || !p.visible) return null;
        const color = c.status === "resolved" ? "#94A3B8" : (ROLE_META[c.role] ?? ROLE_FALLBACK).color;
        return (
          <button
            key={c.id}
            data-comment-ui
            onClick={() => openComment(c.id)}
            title={c.text}
            aria-label={`คอมเมนต์ #${c.seq} (${c.role}) ${c.anchor.label}: ${c.text}`}
            className="pointer-events-auto absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full rounded-bl-none text-[11px] font-bold text-white shadow-md ring-2 ring-white transition hover:scale-110"
            style={{ left: p.x, top: p.y, backgroundColor: color }}
          >
            {c.status === "resolved" ? "✓" : c.seq}
          </button>
        );
      })}

      {/* composer */}
      {draft && composerPos && (
        <div
          data-comment-ui
          className="animate-pop pointer-events-auto fixed w-80 overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-black/10"
          style={{ left: composerPos.left, top: composerPos.top }}
        >
          <div className="flex items-center justify-between bg-ploy px-4 py-2.5 text-white">
            <span className="text-sm font-semibold">เพิ่มคอมเมนต์</span>
            <button onClick={cancelDraft} className="grid h-6 w-6 place-items-center rounded hover:bg-white/20">
              <X size={15} />
            </button>
          </div>
          <div className="space-y-3 p-4">
            <div className="truncate rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs text-gray-500">
              📍 {draft.anchor.label}
            </div>
            <textarea
              autoFocus
              className="input min-h-[84px] resize-none text-sm"
              placeholder="พิมพ์ความคิดเห็น / สิ่งที่อยากให้แก้…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                className="input !py-1.5 text-sm"
                value={category}
                onChange={(e) => setCategory(e.target.value as CommentCategory)}
              >
                {Object.entries(CATEGORY_META).map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                className="input !py-1.5 text-sm"
                value={priority}
                onChange={(e) => setPriority(e.target.value as CommentPriority)}
              >
                {(["high", "medium", "low"] as CommentPriority[]).map((p) => (
                  <option key={p} value={p}>
                    ความสำคัญ: {PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn-ghost !py-1.5 text-sm" onClick={cancelDraft}>
                ยกเลิก
              </button>
              <button className="btn-primary !py-1.5 text-sm" onClick={submit} disabled={!text.trim()}>
                <Send size={14} /> บันทึก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
