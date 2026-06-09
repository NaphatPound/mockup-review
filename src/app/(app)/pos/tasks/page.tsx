"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CircleDollarSign, Phone, FileText, BellRing } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { filterByProject, dueItems } from "@/lib/selectors";
import { PROJECTS } from "@/lib/mock";
import { baht, shortDate, daysFromNow, thaiDate } from "@/lib/format";

type Window = "overdue" | "today" | "week" | "nextweek" | "month" | "all";

const WINDOWS: { value: Window; label: string }[] = [
  { value: "overdue", label: "เกินกำหนดแล้ว" },
  { value: "today", label: "วันนี้" },
  { value: "week", label: "สัปดาห์นี้" },
  { value: "nextweek", label: "สัปดาห์หน้า" },
  { value: "month", label: "เดือนนี้" },
  { value: "all", label: "ทั้งหมด" },
];

function inWindow(iso: string, w: Window): boolean {
  const d = daysFromNow(iso);
  switch (w) {
    case "overdue":
      return d < 0;
    case "today":
      return d === 0;
    case "week":
      return d >= 0 && d <= 7;
    case "nextweek":
      return d >= 8 && d <= 14;
    case "month":
      return d >= 0 && d <= 31;
    case "all":
      return true;
  }
}

export default function TasksPage() {
  const hydrated = useHydrated();
  const deals = useStore((s) => s.deals);
  const units = useStore((s) => s.units);
  const customers = useStore((s) => s.customers);
  const activities = useStore((s) => s.activities);
  const quotations = useStore((s) => s.quotations);
  const projectId = useStore((s) => s.selectedProjectId);

  const [win, setWin] = useState<Window>("overdue");

  const custName = (id: string) => customers.find((c) => c.id === id)?.name ?? "-";
  const unitCode = (id: string) => units.find((u) => u.id === id)?.code ?? id;
  const inScope = (pid: string) => projectId === "all" || pid === projectId;

  const payments = useMemo(() => {
    return dueItems(deals)
      .filter((d) => {
        const u = units.find((x) => x.id === d.dealUnitId);
        return u && inScope(u.projectId);
      })
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals, units, projectId]);

  const followUps = useMemo(
    () =>
      activities
        .filter((a) => a.dueDate && !a.done)
        .filter((a) => {
          const c = customers.find((x) => x.id === a.customerId);
          return c && inScope(c.projectId);
        })
        .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activities, customers, projectId],
  );

  const expiring = useMemo(
    () =>
      quotations
        .filter((q) => q.status === "pending" && inScope(q.projectId))
        .sort((a, b) => new Date(a.expireAt).getTime() - new Date(b.expireAt).getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quotations, projectId],
  );

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const fPayments = payments.filter((p) => inWindow(p.dueDate, win));
  const fFollow = followUps.filter((a) => inWindow(a.dueDate!, win));
  const fExpire = expiring.filter((q) => inWindow(q.expireAt, win));

  const overdueCount = payments.filter((p) => daysFromNow(p.dueDate) < 0).length;
  const rightCount = fFollow.length + fExpire.length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-gray-800">
            <BellRing className="text-ploy" /> งานของเซลล์
          </h1>
          <p className="text-sm text-gray-500">
            แจ้งเตือนการติดตามงวดชำระ กิจกรรม และใบเสนอราคาที่ครบกำหนด
          </p>
        </div>
      </div>

      {/* window filter */}
      <div className="mb-4 flex flex-wrap gap-2">
        {WINDOWS.map((w) => (
          <button
            key={w.value}
            onClick={() => setWin(w.value)}
            className={`relative rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              win === w.value ? "bg-ploy text-white" : "bg-white text-gray-500 ring-1 ring-gray-200"
            }`}
          >
            {w.label}
            {w.value === "overdue" && overdueCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {overdueCount}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* payment follow-ups */}
        <div className="card overflow-hidden">
          <div className="bg-ploy px-4 py-3 text-center font-semibold text-white">
            การติดตามงวดชำระ ({fPayments.length})
          </div>
          <div className="max-h-[60vh] divide-y divide-gray-50 overflow-y-auto">
            {fPayments.map((p, i) => {
              const overdue = daysFromNow(p.dueDate) < 0;
              const u = units.find((x) => x.id === p.dealUnitId);
              return (
                <Link
                  key={`${p.dealUnitId}-${i}`}
                  href={`/pos/units/${p.dealUnitId}`}
                  className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ploy-100 text-ploy-600">
                    <CircleDollarSign size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-gray-800">{p.label}</div>
                    <div className="text-xs text-gray-400">
                      {custName(p.customerId)} · ยูนิต {u?.code} · {baht(p.amount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-xs font-medium ${overdue ? "text-red-500" : "text-gray-500"}`}>
                      {shortDate(p.dueDate)}
                    </div>
                    <div className="text-[11px] text-gray-400">admin</div>
                  </div>
                </Link>
              );
            })}
            {fPayments.length === 0 && (
              <div className="py-12 text-center text-sm text-gray-400">ไม่มีรายการในช่วงนี้</div>
            )}
          </div>
        </div>

        {/* activities + expiring quotations */}
        <div className="card overflow-hidden">
          <div className="bg-[#262b36] px-4 py-3 text-center font-semibold text-white">
            กิจกรรมเซลล์ &amp; ใบเสนอราคาหมดอายุ ({rightCount})
          </div>
          <div className="max-h-[60vh] divide-y divide-gray-50 overflow-y-auto">
            {fFollow.map((a) => {
              const overdue = daysFromNow(a.dueDate!) < 0;
              return (
                <Link
                  key={a.id}
                  href={`/pos/customers/${a.customerId}`}
                  className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-100 text-sky-600">
                    <Phone size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-gray-800">{a.title}</div>
                    <div className="text-xs text-gray-400">{custName(a.customerId)}</div>
                  </div>
                  <div className={`text-xs font-medium ${overdue ? "text-red-500" : "text-gray-500"}`}>
                    {thaiDate(a.dueDate!)}
                  </div>
                </Link>
              );
            })}
            {fExpire.map((q) => {
              const overdue = daysFromNow(q.expireAt) < 0;
              return (
                <Link
                  key={q.id}
                  href={`/pos/units/${q.unitId}`}
                  className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-600">
                    <FileText size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-gray-800">
                      ใบเสนอราคา {q.number} {overdue ? "หมดอายุแล้ว" : "ใกล้หมดอายุ"}
                    </div>
                    <div className="text-xs text-gray-400">
                      {custName(q.customerId)} · ยูนิต {unitCode(q.unitId)}
                    </div>
                  </div>
                  <div className={`text-xs font-medium ${overdue ? "text-red-500" : "text-gray-500"}`}>
                    {shortDate(q.expireAt)}
                  </div>
                </Link>
              );
            })}
            {rightCount === 0 && (
              <div className="py-12 text-center text-sm text-gray-400">ไม่มีรายการในช่วงนี้</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
