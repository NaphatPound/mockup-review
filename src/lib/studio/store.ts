"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useUi } from "../ui";
import type { CommentCategory, CommentPriority, CommentStatus } from "../comments/types";
import { SAMPLE_HTML } from "./inject";

export interface StudioComment {
  id: string;
  seq: number;
  selector: string;
  label: string;
  text: string;
  category: CommentCategory;
  priority: CommentPriority;
  status: CommentStatus;
  createdAt: string;
}

export interface StudioVersion {
  id: string;
  name: string;
  html: string;
  createdAt: string;
}

interface StudioState {
  html: string; // current mockup HTML (raw, no injected script)
  comments: StudioComment[];
  seq: number;
  model: string;
  commentMode: boolean;
  history: string[]; // undo stack (session only)
  versions: StudioVersion[]; // named saved snapshots

  saveVersion: (name?: string, html?: string) => void;
  loadVersion: (id: string) => void;
  deleteVersion: (id: string) => void;
  renameVersion: (id: string, name: string) => void;

  setHtml: (html: string, snapshot?: boolean) => void;
  setModel: (m: string) => void;
  toggleMode: () => void;
  addComment: (c: { selector: string; label: string; text: string; category: CommentCategory; priority: CommentPriority }) => void;
  updateComment: (id: string, patch: Partial<StudioComment>) => void;
  removeComment: (id: string) => void;
  toggleResolved: (id: string) => void;
  clearComments: () => void;
  undo: () => void;
  resetAll: () => void;
}

const uid = () => `m${Math.random().toString(36).slice(2, 9)}`;

const safeStorage = createJSONStorage(() => ({
  getItem: (k: string) => {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem(k) : null;
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(k, v);
    } catch {
      try {
        useUi.getState().toast("พื้นที่จัดเก็บเต็ม — โปรเจกต์อาจไม่ถูกบันทึกถาวร", "error");
      } catch {
        /* ignore */
      }
    }
  },
  removeItem: (k: string) => {
    try {
      if (typeof localStorage !== "undefined") localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
}));

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => ({
      html: SAMPLE_HTML,
      comments: [],
      seq: 0,
      model: "gpt-oss:120b-cloud",
      commentMode: false,
      history: [],
      versions: [],

      saveVersion: (name, html) =>
        set((s) => {
          const v: StudioVersion = {
            id: uid(),
            name: (name || "").trim() || `เวอร์ชัน ${s.versions.length + 1}`,
            html: html ?? s.html, // allow saving the previewed (not-yet-applied) HTML
            createdAt: new Date().toISOString(),
          };
          return { versions: [...s.versions, v] };
        }),
      loadVersion: (id) =>
        set((s) => {
          const v = s.versions.find((x) => x.id === id);
          if (!v) return s;
          return { html: v.html, history: [...s.history, s.html].slice(-30) };
        }),
      deleteVersion: (id) => set((s) => ({ versions: s.versions.filter((v) => v.id !== id) })),
      renameVersion: (id, name) =>
        set((s) => ({
          versions: s.versions.map((v) => (v.id === id ? { ...v, name: name.trim() || v.name } : v)),
        })),

      setHtml: (html, snapshot = false) =>
        set((s) => ({
          html,
          history: snapshot ? [...s.history, s.html].slice(-30) : s.history,
        })),
      setModel: (model) => set({ model }),
      toggleMode: () => set((s) => ({ commentMode: !s.commentMode })),

      addComment: (c) =>
        set((s) => {
          const seq = s.seq + 1;
          return {
            seq,
            comments: [
              ...s.comments,
              {
                id: uid(),
                seq,
                selector: c.selector,
                label: c.label,
                text: c.text.trim(),
                category: c.category,
                priority: c.priority,
                status: "open" as CommentStatus,
                createdAt: new Date().toISOString(),
              },
            ],
          };
        }),
      updateComment: (id, patch) =>
        set((s) => ({ comments: s.comments.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      removeComment: (id) => set((s) => ({ comments: s.comments.filter((c) => c.id !== id) })),
      toggleResolved: (id) =>
        set((s) => ({
          comments: s.comments.map((c) =>
            c.id === id ? { ...c, status: c.status === "open" ? "resolved" : "open" } : c,
          ),
        })),
      clearComments: () => set({ comments: [] }),

      undo: () =>
        set((s) => {
          if (s.history.length === 0) return s;
          const history = s.history.slice();
          const prev = history.pop()!;
          return { html: prev, history };
        }),

      resetAll: () => set({ html: SAMPLE_HTML, comments: [], seq: 0, history: [], commentMode: false }),
    }),
    {
      name: "ploy-studio",
      version: 1,
      skipHydration: true,
      storage: safeStorage,
      partialize: (s) => ({
        html: s.html,
        comments: s.comments,
        seq: s.seq,
        model: s.model,
        versions: s.versions,
      }),
    },
  ),
);

export function useStudioReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const r = useStudio.persist.rehydrate();
    Promise.resolve(r).then(() => setReady(true));
  }, []);
  return ready;
}
