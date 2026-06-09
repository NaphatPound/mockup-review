// ────────────────────────────────────────────────────────────────────────────
// Comment-mode (design review) domain types.
// A lightweight, in-browser annotation tool: reviewers pin comments to DOM
// elements, triage them, and export / AI-summarize them for the dev team.
// ────────────────────────────────────────────────────────────────────────────

export type ReviewRole = "CEO" | "PO" | "BA" | "SA";

export type CommentStatus = "open" | "resolved";

export type CommentPriority = "low" | "medium" | "high";

export type CommentCategory = "bug" | "feature" | "ux" | "copy" | "design" | "question";

/** An element referenced (clicked/highlighted) during a screen recording. */
export interface ElementRef {
  label: string;
  selector: string;
  page: string;
  t: number; // ms offset into the recording
}

/** Recorded-video metadata; the blob itself lives in IndexedDB keyed by `id`. */
export interface VideoMeta {
  id: string;
  durationMs: number;
  mime: string;
  hasAudio: boolean;
}

/** A timestamped chunk of the spoken transcript (live STT). */
export interface TranscriptSeg {
  t: number; // ms offset into the recording
  text: string;
}

/** Redundant anchors captured at click-time so a pin can be re-resolved later. */
export interface ElementAnchor {
  selector: string; // re-resolvable CSS selector path
  tag: string; // lowercased tagName
  label: string; // human label (tag + text/aria snippet)
  text?: string; // trimmed textContent snippet (<=60 chars)
  aria?: string; // aria-label / alt / placeholder hint
  xRatio: number; // click X as ratio within element rect (0..1)
  yRatio: number; // click Y as ratio within element rect (0..1)
}

export interface Comment {
  id: string;
  seq: number; // human-facing number (#1, #2…)
  page: string; // pathname the comment was made on
  anchor: ElementAnchor;
  role: ReviewRole;
  author: string;
  category: CommentCategory;
  priority: CommentPriority;
  status: CommentStatus;
  text: string;
  image?: string; // annotated screenshot (PNG data URL) for screenshot comments
  video?: VideoMeta; // screen recording (+ mic); blob stored in IndexedDB
  refs?: ElementRef[]; // elements referenced during the recording
  transcript?: string; // full spoken transcript (live STT)
  transcriptSegments?: TranscriptSeg[]; // timestamped transcript chunks
  analysis?: string; // saved AI analysis (markdown) of the voice/video
  analysisAt?: string; // ISO timestamp of the saved analysis
  createdAt: string; // ISO
  updatedAt?: string;
}

export const ROLE_META: Record<ReviewRole, { label: string; color: string; desc: string }> = {
  CEO: { label: "CEO", color: "#7C3AED", desc: "ผู้บริหาร" },
  PO: { label: "PO", color: "#F1556C", desc: "Product Owner" },
  BA: { label: "BA", color: "#0EA5E9", desc: "Business Analyst" },
  SA: { label: "SA", color: "#10B981", desc: "System Analyst" },
};

export const CATEGORY_META: Record<CommentCategory, { label: string; color: string }> = {
  bug: { label: "Bug", color: "#EF4444" },
  feature: { label: "Feature", color: "#3B82F6" },
  ux: { label: "UX", color: "#8B5CF6" },
  copy: { label: "Copy/ข้อความ", color: "#F59E0B" },
  design: { label: "Design", color: "#EC4899" },
  question: { label: "คำถาม", color: "#64748B" },
};

export const PRIORITY_META: Record<CommentPriority, { label: string; color: string }> = {
  high: { label: "สูง", color: "#EF4444" },
  medium: { label: "กลาง", color: "#F59E0B" },
  low: { label: "ต่ำ", color: "#22C55E" },
};

export const PRIORITY_RANK: Record<CommentPriority, number> = { high: 0, medium: 1, low: 2 };

// Fallbacks so stale/hand-edited persisted data can never crash rendering.
export const ROLE_FALLBACK = { label: "?", color: "#94A3B8", desc: "" };
export const CATEGORY_FALLBACK = { label: "?", color: "#94A3B8" };
export const PRIORITY_FALLBACK = { label: "?", color: "#94A3B8" };
