"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Plus, RotateCw, Phone, Footprints, Globe } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { useUi } from "@/lib/ui";
import { filterByProject } from "@/lib/selectors";
import { PROJECTS } from "@/lib/mock";
import { thaiDate } from "@/lib/format";
import { GradeBadge, Segmented } from "@/components/ui";
import type { CustomerSource } from "@/lib/types";

const SOURCE_META: Record<CustomerSource, { icon: typeof Phone; label: string }> = {
  "walk-in": { icon: Footprints, label: "Walk in" },
  call: { icon: Phone, label: "Call" },
  register: { icon: Globe, label: "Register" },
};

type Tab = "all" | "prospect" | "customer";

export default function CustomersPage() {
  const hydrated = useHydrated();
  const customers = useStore((s) => s.customers);
  const units = useStore((s) => s.units);
  const projectId = useStore((s) => s.selectedProjectId);
  const openAddCustomer = useUi((s) => s.openAddCustomer);

  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "customer" || t === "prospect") setTab(t);
  }, []);

  const list = useMemo(() => {
    let l = filterByProject(customers, projectId);
    if (tab === "prospect") l = l.filter((c) => !c.isCustomer);
    if (tab === "customer") l = l.filter((c) => c.isCustomer);
    if (query.trim())
      l = l.filter(
        (c) =>
          c.name.toLowerCase().includes(query.toLowerCase()) ||
          c.phone.includes(query),
      );
    return [...l].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [customers, projectId, tab, query]);

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const fAll = filterByProject(customers, projectId);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800">ผู้สนใจ &amp; ลูกค้า</h1>
          <p className="text-sm text-gray-500">
            ทั้งหมด {fAll.length} ราย · ผู้สนใจ {fAll.filter((c) => !c.isCustomer).length} · ลูกค้า{" "}
            {fAll.filter((c) => c.isCustomer).length}
          </p>
        </div>
        <button className="btn-primary" onClick={openAddCustomer}>
          <Plus size={16} /> เพิ่มผู้สนใจ
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "ทั้งหมด" },
            { value: "prospect", label: "ผู้สนใจ" },
            { value: "customer", label: "ลูกค้า" },
          ]}
        />
        <div className="relative">
          <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            className="input w-64 pl-9"
            placeholder="ค้นหาชื่อ / เบอร์โทร"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="hidden grid-cols-12 gap-2 border-b border-gray-100 px-4 py-2.5 text-xs font-medium text-gray-400 md:grid">
          <div className="col-span-3">ชื่อ-นามสกุล</div>
          <div className="col-span-2">เบอร์โทร</div>
          <div className="col-span-2">ที่มา</div>
          <div className="col-span-2">โครงการ</div>
          <div className="col-span-1 text-center">เกรด</div>
          <div className="col-span-2 text-right">วันที่</div>
        </div>
        <div className="divide-y divide-gray-50">
          {list.map((c) => {
            const Src = SOURCE_META[c.source].icon;
            const project = PROJECTS.find((p) => p.id === c.projectId);
            const unit = units.find((u) => u.id === c.unitId);
            return (
              <Link
                key={c.id}
                href={`/pos/customers/${c.id}`}
                className="grid grid-cols-2 items-center gap-2 px-4 py-3 text-sm hover:bg-gray-50 md:grid-cols-12"
              >
                <div className="col-span-2 md:col-span-3">
                  <div className="flex items-center gap-2 font-medium text-gray-800">
                    {c.name}
                    {c.visitCount > 1 && (
                      <span className="pill bg-amber-100 text-amber-700">
                        <RotateCw size={11} /> Re-visit ×{c.visitCount}
                      </span>
                    )}
                  </div>
                  {unit && <div className="text-xs text-gray-400">ยูนิต {unit.code}</div>}
                </div>
                <div className="col-span-2 text-gray-600 md:col-span-2">{c.phone}</div>
                <div className="col-span-1 hidden items-center gap-1.5 text-gray-500 md:flex">
                  <Src size={14} className="text-gray-400" />
                  <span className="text-xs">{c.sourceMedia}</span>
                </div>
                <div className="col-span-1 hidden truncate text-xs text-gray-500 md:block md:col-span-2">
                  {project?.name}
                </div>
                <div className="col-span-1 flex justify-center md:col-span-1">
                  <GradeBadge grade={c.grade} />
                </div>
                <div className="col-span-1 hidden text-right text-xs text-gray-400 md:block md:col-span-2">
                  {thaiDate(c.createdAt)}
                </div>
              </Link>
            );
          })}
          {list.length === 0 && (
            <div className="py-12 text-center text-sm text-gray-400">ไม่พบรายชื่อ</div>
          )}
        </div>
      </div>
    </div>
  );
}
