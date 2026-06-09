"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useUi } from "../ui";
import type {
  Comment,
  CommentCategory,
  CommentPriority,
  CommentStatus,
  ElementAnchor,
  ElementRef,
  ReviewRole,
  TranscriptSeg,
} from "./types";
import { putBlob, deleteBlob } from "./blobstore";

export interface PendingRec {
  url: string;
  blob: Blob;
  durationMs: number;
  mime: string;
  hasAudio: boolean;
  refs: ElementRef[];
  page: string;
  transcript: string;
  transcriptSegments: TranscriptSeg[];
}

export interface Draft {
  anchor: ElementAnchor;
  x: number; // viewport coords of the click (for composer placement)
  y: number;
}

interface CommentsState {
  enabled: boolean; // comment mode on/off
  panelOpen: boolean;
  role: ReviewRole;
  author: string;
  comments: Comment[];
  draft: Draft | null;
  focusId: string | null; // comment to highlight/scroll to
  seq: number;
  captureImage: string | null; // transient: screenshot pending annotation
  hideUi: boolean; // transient: hide overlay while taking a real screenshot
  recordRequested: boolean; // toolbar → controller signal to start recording
  recording: boolean; // a screen recording is in progress
  pendingRec: PendingRec | null; // finished recording awaiting save

  setEnabled: (v: boolean) => void;
  toggleEnabled: () => void;
  setPanelOpen: (v: boolean) => void;
  setRole: (r: ReviewRole) => void;
  setAuthor: (a: string) => void;

  beginDraft: (draft: Draft) => void;
  cancelDraft: () => void;
  addComment: (input: {
    page: string;
    text: string;
    category: CommentCategory;
    priority: CommentPriority;
  }) => void;

  openCapture: (image: string) => void;
  closeCapture: () => void;
  setHideUi: (v: boolean) => void;
  addScreenshotComment: (input: {
    page: string;
    image: string;
    text: string;
    category: CommentCategory;
    priority: CommentPriority;
  }) => void;

  requestRecord: () => void;
  clearRecordRequest: () => void;
  setRecording: (v: boolean) => void;
  setPendingRec: (p: PendingRec | null) => void;
  addRecordingComment: (input: {
    text: string;
    category: CommentCategory;
    priority: CommentPriority;
  }) => Promise<void>;

  updateComment: (id: string, patch: Partial<Comment>) => void;
  setStatus: (id: string, status: CommentStatus) => void;
  toggleStatus: (id: string) => void;
  removeComment: (id: string) => void;
  clearAll: () => void;
  focus: (id: string | null) => void;
}

const uid = () => `cmt_${Math.random().toString(36).slice(2, 10)}`;

// localStorage wrapper that survives quota overflow (large screenshot data URLs)
// instead of throwing out of a React handler and silently dropping the write.
const safeLocalStorage = {
  getItem: (k: string): string | null => {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem(k) : null;
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string): void => {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(k, v);
    } catch (e) {
      const ex = e as DOMException;
      const quota =
        ex &&
        (ex.name === "QuotaExceededError" ||
          ex.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
          ex.code === 22 ||
          ex.code === 1014);
      if (quota) {
        try {
          useUi
            .getState()
            .toast("พื้นที่จัดเก็บเต็ม — ภาพหน้าจอบางส่วนจะไม่ถูกบันทึกถาวร (ลองลบคอมเมนต์เก่า)", "error");
        } catch {
          /* ignore */
        }
      } else {
        throw e;
      }
    }
  },
  removeItem: (k: string): void => {
    try {
      if (typeof localStorage !== "undefined") localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

export const useComments = create<CommentsState>()(
  persist(
    (set, get) => ({
      enabled: false,
      panelOpen: false,
      role: "PO",
      author: "",
      comments: [],
      draft: null,
      focusId: null,
      seq: 0,
      captureImage: null,
      hideUi: false,
      recordRequested: false,
      recording: false,
      pendingRec: null,

      setEnabled: (v) => set({ enabled: v, draft: v ? get().draft : null }),
      toggleEnabled: () => set((s) => ({ enabled: !s.enabled, draft: null })),
      setPanelOpen: (v) => set({ panelOpen: v }),
      setRole: (role) => set({ role }),
      setAuthor: (author) => set({ author }),

      beginDraft: (draft) => set({ draft }),
      cancelDraft: () => set({ draft: null }),

      addComment: ({ page, text, category, priority }) => {
        const draft = get().draft;
        if (!draft) return;
        const seq = get().seq + 1;
        const comment: Comment = {
          id: uid(),
          seq,
          page,
          anchor: draft.anchor,
          role: get().role,
          author: get().author || get().role,
          category,
          priority,
          status: "open",
          text: text.trim(),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ comments: [...s.comments, comment], draft: null, seq }));
      },

      openCapture: (image) => set({ captureImage: image }),
      closeCapture: () => set({ captureImage: null }),
      setHideUi: (v) => set({ hideUi: v }),

      addScreenshotComment: ({ page, image, text, category, priority }) => {
        const seq = get().seq + 1;
        const comment: Comment = {
          id: uid(),
          seq,
          page,
          anchor: {
            selector: "",
            tag: "body",
            label: "ภาพหน้าจอ (Screenshot)",
            xRatio: 0,
            yRatio: 0,
          },
          role: get().role,
          author: get().author || get().role,
          category,
          priority,
          status: "open",
          text: text.trim(),
          image,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ comments: [...s.comments, comment], seq, captureImage: null }));
      },

      requestRecord: () => set({ recordRequested: true }),
      clearRecordRequest: () => set({ recordRequested: false }),
      setRecording: (v) => set({ recording: v }),
      setPendingRec: (p) => set({ pendingRec: p }),

      addRecordingComment: async ({ text, category, priority }) => {
        const pending = get().pendingRec;
        if (!pending) return;
        const id = uid();
        const videoId = `vid_${id}`;
        await putBlob(videoId, pending.blob);
        const seq = get().seq + 1;
        const firstRef = pending.refs[0];
        const comment: Comment = {
          id,
          seq,
          page: pending.page,
          anchor: {
            selector: "",
            tag: "body",
            label: firstRef
              ? `บันทึกหน้าจอ · ${firstRef.label}`
              : "บันทึกหน้าจอ (Screen recording)",
            xRatio: 0,
            yRatio: 0,
          },
          role: get().role,
          author: get().author || get().role,
          category,
          priority,
          status: "open",
          text: text.trim(),
          video: {
            id: videoId,
            durationMs: pending.durationMs,
            mime: pending.mime,
            hasAudio: pending.hasAudio,
          },
          refs: pending.refs,
          transcript: pending.transcript || undefined,
          transcriptSegments: pending.transcriptSegments.length
            ? pending.transcriptSegments
            : undefined,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ comments: [...s.comments, comment], seq, pendingRec: null }));
      },

      updateComment: (id, patch) =>
        set((s) => ({
          comments: s.comments.map((c) =>
            c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c,
          ),
        })),

      setStatus: (id, status) =>
        set((s) => ({
          comments: s.comments.map((c) => (c.id === id ? { ...c, status } : c)),
        })),

      toggleStatus: (id) =>
        set((s) => ({
          comments: s.comments.map((c) =>
            c.id === id ? { ...c, status: c.status === "open" ? "resolved" : "open" } : c,
          ),
        })),

      removeComment: (id) =>
        set((s) => {
          const c = s.comments.find((x) => x.id === id);
          if (c?.video) void deleteBlob(c.video.id);
          return { comments: s.comments.filter((x) => x.id !== id) };
        }),

      clearAll: () =>
        set((s) => {
          for (const c of s.comments) if (c.video) void deleteBlob(c.video.id);
          return { comments: [], draft: null, focusId: null };
        }),
      focus: (id) => set({ focusId: id }),
    }),
    {
      name: "ploy-comments",
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => ({
        comments: s.comments,
        role: s.role,
        author: s.author,
        seq: s.seq,
      }),
    },
  ),
);

/** Rehydrates the comments store on the client; gates overlay rendering. */
export function useCommentsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const r = useComments.persist.rehydrate();
    Promise.resolve(r).then(() => setReady(true));
  }, []);
  return ready;
}
