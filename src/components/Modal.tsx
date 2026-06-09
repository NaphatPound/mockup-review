"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = "md",
  headerTone = "ploy",
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  headerTone?: "ploy" | "dark" | "plain";
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", h);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", h);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-3xl",
    xl: "max-w-5xl",
  };

  const headerCls =
    headerTone === "ploy"
      ? "bg-ploy text-white"
      : headerTone === "dark"
        ? "bg-[#262b36] text-white"
        : "bg-white text-gray-800 border-b border-gray-100";

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-3 sm:p-6">
      <div className="animate-fade fixed inset-0 bg-black/50" onClick={onClose} />
      <div
        className={`animate-pop relative my-2 w-full ${widths[size]} overflow-hidden rounded-2xl bg-white shadow-soft`}
      >
        <div className={`flex items-center justify-between px-5 py-3.5 ${headerCls}`}>
          <div>
            <h3 className="text-base font-semibold leading-tight">{title}</h3>
            {subtitle && <p className="text-xs opacity-80">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg hover:bg-black/10"
          >
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
