"use client";

import { CheckCircle2, Info, AlertCircle } from "lucide-react";
import { useUi } from "@/lib/ui";

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[80] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
      {toasts.map((t) => {
        const Icon =
          t.tone === "success" ? CheckCircle2 : t.tone === "error" ? AlertCircle : Info;
        const color =
          t.tone === "success"
            ? "text-emerald-500"
            : t.tone === "error"
              ? "text-red-500"
              : "text-sky-500";
        return (
          <div
            key={t.id}
            onClick={() => dismiss(t.id)}
            className="animate-pop pointer-events-auto flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-soft ring-1 ring-black/5"
          >
            <Icon size={18} className={color} />
            {t.message}
          </div>
        );
      })}
    </div>
  );
}
