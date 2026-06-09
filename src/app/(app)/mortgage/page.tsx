"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Landmark, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { filterByProject } from "@/lib/selectors";
import { PROJECTS } from "@/lib/mock";
import { baht } from "@/lib/format";
import type { MortgageBank } from "@/lib/types";

const STAGES = ["ก่อนเข้าระบบ", "รอผลธนาคาร", "แจ้งผลการอนุมัติ", "อนุมัติ / เลือกกู้"];
const RANK: Record<MortgageBank["status"], number> = {
  before: 0,
  submitted: 1,
  result: 2,
  selected: 3,
  cancelled: 0,
};

export default function MortgagePage() {
  const hydrated = useHydrated();
  const units = useStore((s) => s.units);
  const customers = useStore((s) => s.customers);
  const projectId = useStore((s) => s.selectedProjectId);

  const withMortgage = useMemo(
    () => filterByProject(units, projectId).filter((u) => u.mortgage),
    [units, projectId],
  );

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const overall = (u: (typeof withMortgage)[number]) =>
    Math.max(0, ...u.mortgage!.banks.map((b) => RANK[b.status]));

  const counts = [0, 1, 2, 3].map(
    (r) => withMortgage.filter((u) => overall(u) === r).length,
  );

  return (
    <div>
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-gray-800">
          <Landmark className="text-ploy" /> Mortgage · ติดตามสถานะการยื่นกู้
        </h1>
        <p className="text-sm text-gray-500">ติดตามสถานะการยื่นขอสินเชื่อของลูกค้าแต่ละยูนิต</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAGES.map((s, i) => (
          <div key={s} className="card p-4 text-center">
            <div className="text-2xl font-bold text-ploy">{counts[i]}</div>
            <div className="text-xs text-gray-500">{s}</div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {withMortgage.map((u) => {
          const cust = customers.find((c) => c.id === u.customerId);
          const project = PROJECTS.find((p) => p.id === u.projectId);
          const stage = overall(u);
          const approved = u.mortgage!.banks.find((b) => b.approvedAmount > 0);
          return (
            <Link key={u.id} href={`/pos/units/${u.id}`} className="card block p-5 transition hover:shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-gray-800">
                    ยูนิต {u.code}{" "}
                    <span className="text-sm font-normal text-gray-400">· {project?.name}</span>
                  </div>
                  <div className="text-sm text-gray-500">
                    ผู้กู้: {u.mortgage!.borrower} · {u.mortgage!.phone}
                  </div>
                </div>
                <div className="text-right text-sm">
                  <div className="text-gray-500">วงเงินขอกู้: {baht(u.mortgage!.banks[0].requestAmount)}</div>
                  <div className="font-semibold text-emerald-600">
                    อนุมัติ: {approved ? baht(approved.approvedAmount) : "รอผล"}
                  </div>
                </div>
              </div>

              {/* pipeline */}
              <div className="mt-4 flex items-center">
                {STAGES.map((s, i) => {
                  const done = i <= stage;
                  return (
                    <div key={s} className="flex flex-1 items-center last:flex-none">
                      <div className="flex flex-col items-center">
                        <div
                          className={`h-3 w-3 rounded-full ${done ? "bg-ploy" : "bg-gray-200"}`}
                        />
                        <span className={`mt-1 text-[10px] ${done ? "text-ploy" : "text-gray-400"}`}>
                          {s}
                        </span>
                      </div>
                      {i < STAGES.length - 1 && (
                        <div className={`mx-1 h-0.5 flex-1 ${i < stage ? "bg-ploy" : "bg-gray-200"}`} />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* banks */}
              <div className="mt-4 flex flex-wrap gap-2">
                {u.mortgage!.banks.map((b, i) => (
                  <span
                    key={i}
                    className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-1.5 text-xs text-gray-600"
                  >
                    {b.bank} ·{" "}
                    <span className="font-medium text-gray-800">
                      {["ก่อนเข้าระบบ", "รอผล", "แจ้งผล", "เลือกกู้"][RANK[b.status]]}
                    </span>
                  </span>
                ))}
              </div>
            </Link>
          );
        })}
        {withMortgage.length === 0 && (
          <div className="card py-16 text-center text-gray-400">ยังไม่มีรายการยื่นกู้ในโครงการนี้</div>
        )}
      </div>
    </div>
  );
}
