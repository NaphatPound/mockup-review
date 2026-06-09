"use client";

import { useState, useRef, useEffect } from "react";
import { Menu, Plus, MapPin, ChevronDown, RotateCcw, Bell, Check } from "lucide-react";
import { Logo } from "./Logo";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { PROJECTS } from "@/lib/mock";
import { useHydrated } from "@/lib/hooks";

export function TopHeader() {
  const hydrated = useHydrated();
  const selected = useStore((s) => s.selectedProjectId);
  const setSelected = useStore((s) => s.setSelectedProject);
  const reset = useStore((s) => s.reset);
  const user = useStore((s) => s.user);
  const openAddCustomer = useUi((s) => s.openAddCustomer);
  const setSidebar = useUi((s) => s.setSidebar);
  const toast = useUi((s) => s.toast);

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const current =
    selected === "all"
      ? "ทุกโครงการ"
      : (PROJECTS.find((p) => p.id === selected)?.name ?? "เลือกผัง");

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 bg-[#262b36] px-3 text-white shadow-md sm:px-5">
      <button
        onClick={() => setSidebar(true)}
        className="grid h-9 w-9 place-items-center rounded-lg text-gray-300 hover:bg-white/10 lg:hidden"
        aria-label="เมนู"
      >
        <Menu size={20} />
      </button>

      <Logo light />
      <span className="hidden text-sm text-gray-400 sm:inline">| POS</span>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={openAddCustomer}
          className="grid h-9 w-9 place-items-center rounded-full bg-ploy text-white shadow hover:bg-ploy-600"
          title="เพิ่มผู้สนใจ"
        >
          <Plus size={18} />
        </button>

        <div className="relative" ref={ref}>
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15"
          >
            <MapPin size={15} className="text-ploy-200" />
            <span className="max-w-[160px] truncate">{hydrated ? current : "—"}</span>
            <ChevronDown size={14} />
          </button>
          {open && (
            <div className="animate-pop absolute right-0 mt-2 w-64 overflow-hidden rounded-xl bg-white py-1 text-gray-700 shadow-soft">
              <button
                onClick={() => {
                  setSelected("all");
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between px-4 py-2 text-sm hover:bg-gray-50"
              >
                ทุกโครงการ
                {selected === "all" && <Check size={15} className="text-ploy" />}
              </button>
              <div className="my-1 border-t border-gray-100" />
              {PROJECTS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setSelected(p.id);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-gray-50"
                >
                  <span className="truncate">{p.name}</span>
                  {selected === p.id && <Check size={15} className="text-ploy" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          className="hidden h-9 w-9 place-items-center rounded-lg text-gray-300 hover:bg-white/10 sm:grid"
          title="การแจ้งเตือน"
        >
          <Bell size={18} />
        </button>

        <button
          onClick={() => {
            reset();
            toast("รีเซ็ตข้อมูลตัวอย่างแล้ว", "info");
          }}
          className="hidden h-9 w-9 place-items-center rounded-lg text-gray-300 hover:bg-white/10 sm:grid"
          title="รีเซ็ตข้อมูล mock"
        >
          <RotateCcw size={17} />
        </button>

        <div className="flex items-center gap-2 pl-1">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-ploy-300 to-ploy-600 text-sm font-semibold uppercase text-white">
            {user.slice(0, 2)}
          </div>
          <div className="hidden leading-tight sm:block">
            <div className="text-sm font-medium">{user}</div>
            <div className="text-[11px] text-gray-400">พลอย ดีเวลลอปเม้นท์</div>
          </div>
        </div>
      </div>
    </header>
  );
}
