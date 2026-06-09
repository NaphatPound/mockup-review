// ────────────────────────────────────────────────────────────────────────────
// DOM element selection + re-resolvable anchoring for comment mode.
// We NEVER mutate target elements — selectors/labels are read from the live DOM.
// Only our own overlay nodes carry [data-comment-ui].
// ────────────────────────────────────────────────────────────────────────────

import type { ElementAnchor } from "./types";

export const COMMENT_UI = "[data-comment-ui]";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* ── volatile / utility token detection ─────────────────────────────────── */

const EMOTION_RE = /^css-[a-z0-9]+$/i;
const SC_RE = /^sc-[a-zA-Z0-9]+$/;
const RADIX_RE = /^:?r[0-9a-z]+:?$/i;
const CSS_MODULE_RE = /^[\w-]+__[\w-]+--[\w-]+$|^[\w-]+_[\w-]{5,}$/;
const NUMERIC_TAIL_RE = /[-_:]\d{3,}$/;
const HASH_RE = /[0-9a-f]{8,}/i;

function digitRatio(t: string): number {
  const d = (t.match(/\d/g) || []).length;
  return d / t.length;
}

function isVolatileToken(t: string): boolean {
  if (!t || t.length > 40) return true;
  if (EMOTION_RE.test(t) || SC_RE.test(t) || RADIX_RE.test(t)) return true;
  if (CSS_MODULE_RE.test(t) || NUMERIC_TAIL_RE.test(t)) return true;
  if (/^\d+$/.test(t)) return true;
  if (t.length >= 6 && digitRatio(t) > 0.4) return true;
  if (t.length >= 10 && HASH_RE.test(t) && !/^[a-z]+(-[a-z]+)+$/i.test(t)) return true;
  return false;
}

// Tailwind / utility classes: useless for identity and often selector-unsafe.
function isUtilityClass(t: string): boolean {
  return /[:/[\].#%!]/.test(t);
}

function isStableClass(t: string): boolean {
  return /^[a-zA-Z][\w-]*$/.test(t) && !isVolatileToken(t) && !isUtilityClass(t);
}

function isStableId(id: string): boolean {
  return /^[a-zA-Z][\w-]*$/.test(id) && !isVolatileToken(id);
}

function cssEscape(s: string): string {
  return typeof window !== "undefined" && window.CSS && CSS.escape
    ? CSS.escape(s)
    : s.replace(/([^\w-])/g, "\\$1");
}

/* ── selector generation ─────────────────────────────────────────────────── */

function isUniqueTo(sel: string, el: Element): boolean {
  try {
    const list = document.querySelectorAll(sel);
    return list.length === 1 && list[0] === el;
  } catch {
    return false;
  }
}

function pickStableClass(node: Element): string | undefined {
  const raw =
    typeof node.className === "string" ? node.className : node.getAttribute("class") ?? "";
  const classes = raw.split(/\s+/).filter(Boolean).filter(isStableClass);
  return classes
    .map((c) => ({ c, n: document.getElementsByClassName(c).length }))
    .sort((a, b) => a.n - b.n)
    .map((x) => x.c)[0];
}

function nthOfType(node: Element): number | null {
  const parent = node.parentElement;
  if (!parent) return null;
  const sibs = Array.from(parent.children).filter((c) => c.localName === node.localName);
  if (sibs.length <= 1) return null;
  return sibs.indexOf(node) + 1;
}

function segmentFor(node: Element): string {
  let seg = node.localName; // localName keeps SVG case-correct
  const cls = pickStableClass(node);
  if (cls) seg += `.${cssEscape(cls)}`;
  const nth = nthOfType(node);
  if (nth != null) seg += `:nth-of-type(${nth})`;
  return seg;
}

export function getCssSelector(el: Element): string {
  if (!el || el === document.body || el === document.documentElement) return "body";

  const id = el.getAttribute("id");
  if (id && isStableId(id) && isUniqueTo(`#${cssEscape(id)}`, el)) {
    return `#${cssEscape(id)}`;
  }

  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== document.body && node.nodeType === 1) {
    const aid = node.getAttribute("id");
    if (aid && isStableId(aid)) {
      parts.unshift(`#${cssEscape(aid)}`);
      const candidate = parts.join(" > ");
      if (isUniqueTo(candidate, el)) return candidate;
      return candidate;
    }
    parts.unshift(segmentFor(node));
    const candidate = parts.join(" > ");
    if (isUniqueTo(candidate, el)) return candidate;
    node = node.parentElement;
  }
  return parts.join(" > ");
}

/* ── labels / accessible name ────────────────────────────────────────────── */

function getTextSnippet(el: Element): string {
  let txt = "";
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    txt = el.value || el.placeholder || "";
  } else {
    txt = (el.textContent || "").replace(/\s+/g, " ").trim();
  }
  return txt.slice(0, 60);
}

function getAccessibleName(el: Element): string | undefined {
  const direct =
    el.getAttribute("aria-label") ||
    el.getAttribute("alt") ||
    el.getAttribute("placeholder") ||
    el.getAttribute("title");
  if (direct) return direct;
  const lb = el.getAttribute("aria-labelledby");
  if (lb) {
    const t = lb
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() || "")
      .filter(Boolean)
      .join(" ");
    if (t) return t;
  }
  return undefined;
}

function buildLabel(tag: string, text?: string, aria?: string): string {
  const hint = aria || text;
  return hint ? `${tag} · "${hint.slice(0, 40)}"` : `<${tag}>`;
}

export function getElementLabel(el: Element): {
  tag: string;
  label: string;
  text?: string;
  aria?: string;
} {
  const tag = el.localName;
  const text = getTextSnippet(el) || undefined;
  const aria = getAccessibleName(el);
  return { tag, text, aria, label: buildLabel(tag, text, aria) };
}

export function captureAnchor(el: Element, clientX: number, clientY: number): ElementAnchor {
  const r = el.getBoundingClientRect();
  const { tag, label, text, aria } = getElementLabel(el);
  return {
    selector: getCssSelector(el),
    tag,
    label,
    text,
    aria,
    xRatio: r.width ? clamp((clientX - r.left) / r.width, 0, 1) : 0.5,
    yRatio: r.height ? clamp((clientY - r.top) / r.height, 0, 1) : 0.5,
  };
}

/* ── resolution (multi-tier fallback) ────────────────────────────────────── */

function notUi(el: Element): boolean {
  return !el.closest(COMMENT_UI);
}

export function resolveAnchor(anchor: ElementAnchor): Element | null {
  // Tier 1: primary selector
  if (anchor.selector) {
    let list: Element[] = [];
    try {
      list = Array.from(document.querySelectorAll(anchor.selector)).filter(notUi);
    } catch {
      /* invalid selector */
    }
    if (list.length === 1) return list[0];
    if (list.length > 1) {
      const best = disambiguate(list, anchor);
      if (best) return best;
    }
  }
  // Tier 2: tag + text snippet
  if (anchor.text) {
    const byTag = Array.from(document.getElementsByTagName(anchor.tag)).filter(notUi);
    const matches = byTag.filter((el) => {
      const t = getTextSnippet(el);
      return t && (t === anchor.text || t.startsWith(anchor.text!) || anchor.text!.startsWith(t));
    });
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) {
      const best = disambiguate(matches, anchor);
      if (best) return best;
    }
  }
  return null;
}

function disambiguate(cands: Element[], a: ElementAnchor): Element | null {
  let best: Element | null = null;
  let bestScore = -Infinity;
  for (const el of cands) {
    let s = 0;
    if (el.localName === a.tag) s += 2;
    const t = getTextSnippet(el);
    if (t && t === a.text) s += 4;
    else if (t && a.text && t.startsWith(a.text)) s += 2;
    if (a.aria && getAccessibleName(el) === a.aria) s += 3;
    if (s > bestScore) {
      bestScore = s;
      best = el;
    }
  }
  return bestScore >= 4 ? best : null;
}

/* ── hit-testing excluding our overlay ───────────────────────────────────── */

export function topElementExcludingUi(x: number, y: number): Element | null {
  const stack = document.elementsFromPoint(x, y);
  for (const el of stack) {
    if (el.closest(COMMENT_UI)) continue;
    if (el === document.documentElement || el === document.body) continue;
    return el;
  }
  return null;
}
