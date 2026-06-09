"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HardHat, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { filterByProject } from "@/lib/selectors";
import { thaiDate } from "@/lib/format";
import type { Unit } from "@/lib/types";

const QC = Array.from({ length: 9 }, (_, i) => `Q.C.${i + 1}`);

function overall(u: Unit) {
  return Math.round(u.construction.reduce((a, b) => a + b, 0) / 9);
}

type Phase = "all" | "notstarted" | "building" | "done";

export default function ConstructionPage() {
  const hydrated = useHydrated();
  const units = useStore((s) => s.units);
  const projectId = useStore((s) => s.selectedProjectId);
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState<Phase>("all");

  const fUnits = useMemo(() => filterByProject(units, projectId), [units, projectId]);

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const notStarted = fUnits.filter((u) => overall(u) === 0).length;
  const done = fUnits.filter((u) => overall(u) === 100).length;
  const building = fUnits.length - notStarted - done;
  const inspect = fUnits.filter((u) => overall(u) === 100 && u.status === "transferred").length;

  const tiles = [
    { label: "ทั้งหมด", value: fUnits.length, phase: "all" as Phase, color: "text-gray-800" },
    { label: "ยังไม่เริ่มก่อสร้าง", value: notStarted, phase: "notstarted" as Phase, color: "text-gray-500" },
    { label: "กำลังก่อสร้าง", value: building, phase: "building" as Phase, color: "text-ploy" },
    { label: "ก่อสร้างเสร็จ", value: done, phase: "done" as Phase, color: "text-emerald-600" },
    { label: "ตรวจรับบ้าน", value: inspect, phase: "all" as Phase, color: "text-sky-600" },
  ];

  const rows = fUnits
    .filter((u) => {
      const o = overall(u);
      if (phase === "notstarted") return o === 0;
      if (phase === "building") return o > 0 && o < 100;
      if (phase === "done") return o === 100;
      return true;
    })
    .filter((u) => query.trim() === "" || u.code.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => overall(b) - overall(a));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-gray-800">
            <HardHat className="text-ploy" /> Construction Progress
          </h1>
          <p className="text-sm text-gray-500">รายงานความคืบหน้างานก่อสร้าง (Q.C. 1–9)</p>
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

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map((t) => (
          <button
            key={t.label}
            onClick={() => setPhase(t.phase)}
            className={`card p-4 text-center transition ${
              phase === t.phase ? "ring-2 ring-ploy" : ""
            }`}
          >
            <div className={`text-2xl font-bold ${t.color}`}>{t.value}</div>
            <div className="text-xs text-gray-500">{t.label}</div>
          </button>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
              <th className="sticky left-0 bg-white px-4 py-3">ยูนิต</th>
              {QC.map((q) => (
                <th key={q} className="px-2 py-3 text-center">{q}</th>
              ))}
              <th className="px-3 py-3 text-center">รวม</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="sticky left-0 bg-white px-4 py-3">
                  <Link href={`/pos/units/${u.id}`} className="block">
                    <div className="font-medium text-gray-800">{u.code}</div>
                    <div className="text-[11px] text-gray-400">เริ่ม {thaiDate(u.constructionStart)}</div>
                  </Link>
                </td>
                {u.construction.map((pct, i) => (
                  <td key={i} className="px-2 py-3">
                    <div className="mx-auto h-1.5 w-12 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full ${pct === 100 ? "bg-emerald-500" : "bg-ploy"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 text-center text-[10px] text-gray-400">{pct}%</div>
                  </td>
                ))}
                <td className="px-3 py-3 text-center">
                  <span
                    className={`text-sm font-bold ${
                      overall(u) === 100 ? "text-emerald-600" : overall(u) === 0 ? "text-gray-400" : "text-ploy"
                    }`}
                  >
                    {overall(u)}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="py-12 text-center text-sm text-gray-400">ไม่พบยูนิต</div>
        )}
      </div>
    </div>
  );
}
