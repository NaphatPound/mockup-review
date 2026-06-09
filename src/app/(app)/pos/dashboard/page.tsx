"use client";

import Link from "next/link";
import {
  Footprints,
  Phone,
  Globe,
  RotateCw,
  CheckCircle2,
  XCircle,
  Users,
  Home,
  Map,
  BellRing,
  Flame,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { PROJECTS, NOW } from "@/lib/mock";
import {
  filterByProject,
  statusCounts,
  projectValue,
  movement,
} from "@/lib/selectors";
import { Donut, GroupedBars, MiniLegend } from "@/components/charts";
import { useUi } from "@/lib/ui";
import { millions, num } from "@/lib/format";
import { UNIT_STATUS_META } from "@/lib/types";

const MOVE_TILES = [
  { key: "walk", label: "เข้าชม", icon: Footprints, color: "#3B82F6" },
  { key: "call", label: "โทร", icon: Phone, color: "#22C55E" },
  { key: "register", label: "ลงทะเบียน", icon: Globe, color: "#06B6D4" },
  { key: "revisit", label: "เข้าชมอีกครั้ง", icon: RotateCw, color: "#F59E0B" },
  { key: "booked", label: "จอง", icon: CheckCircle2, color: "#10B981" },
  { key: "cancel", label: "ยกเลิก", icon: XCircle, color: "#EF4444" },
] as const;

const QUICK_TABS = [
  { href: "/pos/customers", label: "ผู้สนใจ", icon: Flame },
  { href: "/pos/customers?tab=customer", label: "ลูกค้า", icon: Users },
  { href: "/pos/siteplan", label: "ยูนิต", icon: Map },
  { href: "/pos/tasks", label: "งานเซลล์", icon: BellRing },
];

function weeklyInterest(
  activities: { type: string; date: string; customerId: string; title: string }[],
  custIds: Set<string>,
) {
  const out: Record<string, number | string>[] = [];
  for (let w = 5; w >= 0; w--) {
    const end = new Date(NOW);
    end.setDate(end.getDate() - w * 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    let walk = 0,
      interest = 0,
      booked = 0;
    for (const a of activities) {
      if (!custIds.has(a.customerId)) continue;
      const d = new Date(a.date);
      if (d < start || d > end) continue;
      if (a.type === "walk-in") walk++;
      else if (a.type === "call" || a.type === "questionnaire") interest++;
      else if (a.type === "booking") booked++;
    }
    out.push({
      label: `${start.getDate()}/${start.getMonth() + 1}`,
      Walk: walk,
      Interest: interest,
      Booked: booked,
    });
  }
  return out;
}

export default function DashboardPage() {
  const hydrated = useHydrated();
  const units = useStore((s) => s.units);
  const customers = useStore((s) => s.customers);
  const activities = useStore((s) => s.activities);
  const projectId = useStore((s) => s.selectedProjectId);
  const setProject = useStore((s) => s.setSelectedProject);
  const openUnit = useUi((s) => s.openUnit);

  if (!hydrated) return <DashboardSkeleton />;

  const fUnits = filterByProject(units, projectId);
  const counts = statusCounts(fUnits);
  const value = projectValue(fUnits);
  const move = movement(activities, customers, projectId);

  const sold = counts.reserved + counts.contract + counts.downpayment + counts.waiting;
  const donutData = [
    { name: "โอนแล้ว", value: counts.transferred, color: "#3FBFB0" },
    { name: "ขายแล้ว", value: sold, color: "#F0C419" },
    { name: "ว่าง", value: counts.available, color: "#C9C9E0" },
  ];

  const custIds = new Set(
    customers
      .filter((c) => projectId === "all" || c.projectId === projectId)
      .map((c) => c.id),
  );
  const interestData = weeklyInterest(activities, custIds);

  const hotUnits = [...fUnits]
    .filter((u) => u.status === "available")
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  const scopeName =
    projectId === "all"
      ? "ทุกโครงการ"
      : (PROJECTS.find((p) => p.id === projectId)?.name ?? "");

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800">DashBoard</h1>
          <p className="text-sm text-gray-500">ภาพรวมแบบเรียลไทม์ · {scopeName}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-gray-600">
            ทุกบริษัท
          </span>
          <span className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-gray-600">
            {scopeName}
          </span>
          <span className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-gray-600">
            ทุกเซลส์
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* unit summary */}
        <div className="card p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold text-gray-700">สรุปยูนิต</h2>
            <MiniLegend items={donutData} />
          </div>
          <Donut
            data={donutData}
            centerTop="ทั้งหมด"
            centerValue={num(fUnits.length)}
            centerBottom="ยูนิต"
          />
          <div className="mt-4 border-t border-gray-100 pt-4">
            <div className="mb-2 text-center text-sm font-medium text-ploy">มูลค่าโครงการ</div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <ValueStat label="โอนแล้ว" value={value.transferred} color="text-emerald-500" />
              <ValueStat label="ขายรอโอน" value={value.waitingTransfer} color="text-amber-500" />
              <ValueStat label="ว่าง" value={value.available} color="text-gray-500" />
            </div>
          </div>
        </div>

        {/* movement + chart */}
        <div className="space-y-4 lg:col-span-2">
          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-gray-700">ยอดเคลื่อนไหวในโครงการ</h2>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {MOVE_TILES.map((t) => {
                const Icon = t.icon;
                const v = (move as unknown as Record<string, number>)[t.key] ?? 0;
                return (
                  <div
                    key={t.key}
                    className="flex flex-col items-center gap-1 rounded-xl bg-gray-50 py-3"
                  >
                    <Icon size={20} style={{ color: t.color }} />
                    <div className="text-xl font-bold text-gray-800">{v}</div>
                    <div className="text-[11px] text-gray-500">{t.label}</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {QUICK_TABS.map((t) => {
                const Icon = t.icon;
                return (
                  <Link
                    key={t.label}
                    href={t.href}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-ploy-50 py-2 text-sm font-medium text-ploy-700 hover:bg-ploy-100"
                  >
                    <Icon size={15} />
                    {t.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-gray-700">กราฟผู้สนใจ (6 สัปดาห์ล่าสุด)</h2>
            <GroupedBars
              data={interestData}
              series={[
                { key: "Walk", name: "Walk", color: "#4FC3F7" },
                { key: "Interest", name: "Interest", color: "#FFA726" },
                { key: "Booked", name: "Booked", color: "#26A69A" },
              ]}
            />
          </div>
        </div>
      </div>

      {/* projects + hot units */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-gray-700">เลือกผัง / โครงการ</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              onClick={() => setProject("all")}
              className={`rounded-xl border px-4 py-3 text-left text-sm transition ${
                projectId === "all"
                  ? "border-ploy bg-ploy-50"
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="font-medium text-gray-700">ทุกโครงการ</div>
              <div className="text-xs text-gray-400">{units.length} ยูนิตทั้งหมด</div>
            </button>
            {PROJECTS.map((p) => {
              const pu = units.filter((u) => u.projectId === p.id);
              const avail = pu.filter((u) => u.status === "available").length;
              return (
                <button
                  key={p.id}
                  onClick={() => setProject(p.id)}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                    projectId === p.id
                      ? "border-ploy bg-ploy-50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <span className={`h-9 w-9 shrink-0 rounded-lg bg-gradient-to-br ${p.cover}`} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-gray-700">{p.name}</span>
                    <span className="text-xs text-gray-400">
                      {pu.length} ยูนิต · ว่าง {avail}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-gray-700">
            <Flame size={18} className="text-ploy" /> ยูนิต Hot สุด
          </h2>
          <p className="mb-3 text-xs text-gray-400">ยูนิตที่มีคนขอเสนอราคามากที่สุด</p>
          <div className="space-y-1.5">
            {hotUnits.map((u, i) => (
              <button
                key={u.id}
                onClick={() => openUnit(u.id)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-gray-50"
              >
                <span className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-ploy-100 text-xs font-semibold text-ploy-700">
                    {i + 1}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Home size={14} className="text-gray-400" />
                    {u.code}
                  </span>
                </span>
                <span className="text-xs text-gray-400">{u.views || 1} ครั้ง</span>
              </button>
            ))}
            {hotUnits.length === 0 && (
              <div className="py-6 text-center text-sm text-gray-400">ไม่มีข้อมูล</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ValueStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="text-[11px] text-gray-400">{label}</div>
      <div className={`text-lg font-bold ${color}`}>{millions(value)}</div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="mb-5 h-8 w-40 rounded bg-gray-200" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-96 rounded-2xl bg-gray-200" />
        <div className="h-96 rounded-2xl bg-gray-200 lg:col-span-2" />
      </div>
    </div>
  );
}
