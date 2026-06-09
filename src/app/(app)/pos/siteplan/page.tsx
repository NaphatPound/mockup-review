"use client";

import { useMemo, useState } from "react";
import { Search, Plus, Flame, Tag, MapPin } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { useUi } from "@/lib/ui";
import { filterByProject, statusCounts } from "@/lib/selectors";
import { PROJECTS } from "@/lib/mock";
import { UNIT_STATUS_META, type Unit, type UnitStatus } from "@/lib/types";
import { baht } from "@/lib/format";

const STATUS_ORDER: UnitStatus[] = [
  "available",
  "reserved",
  "contract",
  "downpayment",
  "waiting",
  "transferred",
];

const PROMOS = ["ฟรี หลังคาโซนรับประทานอาหาร", "ฟรี แอร์ 18000BTU", "ส่วนลดพิเศษ 50,000 บาท"];

export default function SitePlanPage() {
  const hydrated = useHydrated();
  const units = useStore((s) => s.units);
  const customers = useStore((s) => s.customers);
  const projectId = useStore((s) => s.selectedProjectId);
  const openUnit = useUi((s) => s.openUnit);
  const openAddCustomer = useUi((s) => s.openAddCustomer);

  const [active, setActive] = useState<Set<UnitStatus>>(new Set(STATUS_ORDER));
  const [query, setQuery] = useState("");

  const fUnits = useMemo(
    () => filterByProject(units, projectId),
    [units, projectId],
  );
  const counts = statusCounts(fUnits);

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const toggle = (s: UnitStatus) =>
    setActive((cur) => {
      const next = new Set(cur);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });

  const projectsToShow =
    projectId === "all" ? PROJECTS : PROJECTS.filter((p) => p.id === projectId);

  const matches = (u: Unit) =>
    query.trim() === "" || u.code.toLowerCase().includes(query.toLowerCase());

  const prospects = customers.filter(
    (c) => !c.isCustomer && (projectId === "all" || c.projectId === projectId),
  );
  const hot = [...fUnits].sort((a, b) => b.views - a.views).slice(0, 3);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800">ผังแสดงสถานะยูนิต</h1>
          <p className="text-sm text-gray-500">Real-time · คลิกที่ยูนิตเพื่อดูรายละเอียด / เสนอราคา / จอง</p>
        </div>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            className="input w-56 pl-9"
            placeholder="ค้นหายูนิต"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {/* status filter chips */}
      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_ORDER.map((s) => {
          const m = UNIT_STATUS_META[s];
          const on = active.has(s);
          return (
            <button
              key={s}
              onClick={() => toggle(s)}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                on ? "text-white" : "bg-white text-gray-400 ring-1 ring-gray-200"
              }`}
              style={on ? { backgroundColor: m.color } : undefined}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: on ? "#fff" : m.color }}
              />
              {m.th} ({counts[s]})
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-3">
          {projectsToShow.map((p) => {
            const pUnits = units.filter((u) => u.projectId === p.id);
            const rows = Math.max(...pUnits.map((u) => u.row)) + 1;
            return (
              <div key={p.id} className="card p-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className={`h-7 w-7 rounded-lg bg-gradient-to-br ${p.cover}`} />
                  <h2 className="font-semibold text-gray-700">{p.name}</h2>
                  <span className="text-xs text-gray-400">({pUnits.length} ยูนิต)</span>
                </div>
                <div className="space-y-2">
                  {Array.from({ length: rows }).map((_, r) => (
                    <div key={r} className="flex flex-wrap gap-2">
                      {pUnits
                        .filter((u) => u.row === r)
                        .sort((a, b) => a.col - b.col)
                        .map((u) => {
                          const m = UNIT_STATUS_META[u.status];
                          const dim = !active.has(u.status) || !matches(u);
                          return (
                            <button
                              key={u.id}
                              onClick={() => openUnit(u.id)}
                              title={`${u.code} · ${m.th} · ${baht(u.price)}`}
                              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white shadow-sm ring-2 ring-white transition hover:scale-110 ${
                                dim ? "opacity-20" : ""
                              }`}
                              style={{ backgroundColor: m.color }}
                            >
                              {u.code.replace(/[^0-9]/g, "").slice(-3) || u.code.slice(-2)}
                            </button>
                          );
                        })}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* right rail */}
        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-700">
                <MapPin size={15} className="text-ploy" /> ผู้สนใจที่ยังไม่มียูนิต
              </h3>
              <button
                onClick={openAddCustomer}
                className="flex items-center gap-1 text-xs font-medium text-ploy hover:underline"
              >
                <Plus size={13} /> เพิ่มลูกค้าใหม่
              </button>
            </div>
            <div className="space-y-1">
              {prospects.slice(0, 6).map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-gray-50">
                  <span className="truncate text-gray-700">{c.name}</span>
                  <span className="text-xs text-gray-400">{c.phone.slice(-4)}</span>
                </div>
              ))}
              {prospects.length === 0 && (
                <div className="py-4 text-center text-xs text-gray-400">ไม่มีผู้สนใจค้างอยู่</div>
              )}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-700">
              <Flame size={15} className="text-ploy" /> ยูนิต Hot สุด
            </h3>
            <div className="space-y-1">
              {hot.map((u) => (
                <button
                  key={u.id}
                  onClick={() => openUnit(u.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-gray-50"
                >
                  <span className="text-gray-700">{u.code}</span>
                  <span className="text-xs text-gray-400">{u.views || 1} ครั้ง</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-700">
              <Tag size={15} className="text-ploy" /> โปรโมชัน
            </h3>
            <ul className="space-y-1 text-sm text-gray-600">
              {PROMOS.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="text-ploy">•</span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
