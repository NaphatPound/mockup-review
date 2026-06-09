"use client";

import { create } from "zustand";

interface Toast {
  id: number;
  message: string;
  tone: "success" | "info" | "error";
}

interface UiState {
  unitModal: string | null;
  addCustomerOpen: boolean;
  sidebarOpen: boolean;
  toasts: Toast[];

  openUnit: (id: string) => void;
  closeUnit: () => void;
  openAddCustomer: () => void;
  closeAddCustomer: () => void;
  setSidebar: (open: boolean) => void;
  toast: (message: string, tone?: Toast["tone"]) => void;
  dismissToast: (id: number) => void;
}

let toastId = 0;

export const useUi = create<UiState>((set) => ({
  unitModal: null,
  addCustomerOpen: false,
  sidebarOpen: false,
  toasts: [],

  openUnit: (id) => set({ unitModal: id }),
  closeUnit: () => set({ unitModal: null }),
  openAddCustomer: () => set({ addCustomerOpen: true }),
  closeAddCustomer: () => set({ addCustomerOpen: false }),
  setSidebar: (open) => set({ sidebarOpen: open }),
  toast: (message, tone = "success") => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { id, message, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
