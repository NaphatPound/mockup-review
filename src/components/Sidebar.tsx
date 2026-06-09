"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Map,
  BellRing,
  Landmark,
  HardHat,
  BarChart3,
  ListChecks,
  X,
} from "lucide-react";
import { useUi } from "@/lib/ui";
import { Logo } from "./Logo";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Users;
}

const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Point of Sale",
    items: [
      { href: "/pos/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/pos/customers", label: "ผู้สนใจ & ลูกค้า", icon: Users },
      { href: "/pos/siteplan", label: "ผังยูนิต", icon: Map },
      { href: "/pos/tasks", label: "งานเซลล์", icon: BellRing },
    ],
  },
  {
    title: "ติดตามงาน",
    items: [
      { href: "/mortgage", label: "สินเชื่อ (Mortgage)", icon: Landmark },
      { href: "/construction", label: "ก่อสร้าง (Construction)", icon: HardHat },
    ],
  },
  {
    title: "รายงาน & ตั้งค่า",
    items: [
      { href: "/reports", label: "รายงาน (21)", icon: BarChart3 },
      { href: "/list-manager", label: "List Manager", icon: ListChecks },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const open = useUi((s) => s.sidebarOpen);
  const setSidebar = useUi((s) => s.setSidebar);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const nav = (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto px-3 py-5">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            {g.title}
          </div>
          <div className="space-y-1">
            {g.items.map((it) => {
              const active = isActive(it.href);
              const Icon = it.icon;
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setSidebar(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-ploy text-white shadow-sm"
                      : "text-gray-600 hover:bg-ploy-50 hover:text-ploy-700"
                  }`}
                >
                  <Icon size={18} className={active ? "text-white" : "text-gray-400"} />
                  {it.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
      <div className="mt-auto px-3 pt-4 text-[11px] leading-relaxed text-gray-400">
        PLOY — Real Estate CRM
        <br />
        Frontend mock · ข้อมูลตัวอย่าง
      </div>
    </nav>
  );

  return (
    <>
      {/* desktop */}
      <aside className="hidden w-64 shrink-0 border-r border-gray-200 bg-white lg:block">
        {nav}
      </aside>

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="animate-fade absolute inset-0 bg-black/40"
            onClick={() => setSidebar(false)}
          />
          <aside className="animate-pop absolute left-0 top-0 h-full w-72 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
              <Logo />
              <button
                onClick={() => setSidebar(false)}
                className="grid h-9 w-9 place-items-center rounded-lg text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}
    </>
  );
}
