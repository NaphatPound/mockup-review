"use client";

import { useMemo, useState } from "react";
import { BarChart3, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { filterByProject, statusCounts } from "@/lib/selectors";
import {
  QUESTIONNAIRE_REPORT,
  SALES_TARGET,
  MONTHS_EN,
  PROJECTS,
} from "@/lib/mock";
import { baht, num, thaiDate, shortDate, millions } from "@/lib/format";
import { GroupedBars, Donut } from "@/components/charts";
import { UNIT_STATUS_META, ACTIVITY_META, type ActivityType, type UnitStatus } from "@/lib/types";

type ReportKey =
  | "summary"
  | "walkcallbook"
  | "presale"
  | "transfer"
  | "unitstatus"
  | "unitlist"
  | "waiting"
  | "transferred"
  | "activity"
  | "questionnaire"
  | "media"
  | "mortgage"
  | "payment"
  | "promotion"
  | "linedaily";

const REPORT_GROUPS: { title: string; items: { key: ReportKey; label: string }[] }[] = [
  { title: "ฝ่ายบริหาร", items: [{ key: "summary", label: "รายงานสรุปโครงการ" }] },
  {
    title: "ฝ่ายขาย",
    items: [
      { key: "walkcallbook", label: "ยอด Walk / Call / Book" },
      { key: "unitlist", label: "รายงานยูนิต" },
      { key: "unitstatus", label: "รายงานสถานะยูนิต" },
      { key: "waiting", label: "ยูนิตขายรอโอน" },
      { key: "transferred", label: "ยูนิตโอนแล้ว" },
      { key: "activity", label: "รายงานกิจกรรม" },
    ],
  },
  {
    title: "เป้าหมายกับความจริง",
    items: [
      { key: "presale", label: "Presale Vs Target" },
      { key: "transfer", label: "Transfer Vs Target" },
    ],
  },
  {
    title: "การตลาด",
    items: [
      { key: "questionnaire", label: "รายงานแบบสอบถาม" },
      { key: "media", label: "รายงานสื่อ" },
    ],
  },
  { title: "สินเชื่อ", items: [{ key: "mortgage", label: "สรุปสถานะยื่นกู้" }] },
  {
    title: "การบัญชี",
    items: [
      { key: "payment", label: "รายงานชำระเงิน" },
      { key: "promotion", label: "รายงานโปรโมชั่น" },
    ],
  },
  { title: "LINE", items: [{ key: "linedaily", label: "LINE Daily Report" }] },
];

export default function ReportsPage() {
  const hydrated = useHydrated();
  const [report, setReport] = useState<ReportKey>("summary");

  const units = useStore((s) => s.units);
  const customers = useStore((s) => s.customers);
  const deals = useStore((s) => s.deals);
  const activities = useStore((s) => s.activities);
  const quotations = useStore((s) => s.quotations);
  const projectId = useStore((s) => s.selectedProjectId);

  const fUnits = useMemo(() => filterByProject(units, projectId), [units, projectId]);
  const fCustomers = useMemo(() => filterByProject(customers, projectId), [customers, projectId]);
  const fDeals = useMemo(
    () => deals.filter((d) => fUnits.some((u) => u.id === d.unitId)),
    [deals, fUnits],
  );

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const scope =
    projectId === "all" ? "ทุกโครงการ" : PROJECTS.find((p) => p.id === projectId)?.name;
  const currentLabel = REPORT_GROUPS.flatMap((g) => g.items).find((i) => i.key === report)?.label;

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <BarChart3 className="text-ploy" />
        <h1 className="text-2xl font-semibold text-gray-800">รายงาน</h1>
        <span className="rounded-full bg-ploy-50 px-2 py-0.5 text-xs font-medium text-ploy-700">
          21 Reports
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        {/* report list */}
        <div className="card h-fit p-3">
          {REPORT_GROUPS.map((g) => (
            <div key={g.title} className="mb-3">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase text-gray-400">
                {g.title}
              </div>
              {g.items.map((it) => (
                <button
                  key={it.key}
                  onClick={() => setReport(it.key)}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                    report === it.key
                      ? "bg-ploy text-white"
                      : "text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {it.label}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* report panel */}
        <div className="lg:col-span-3">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-ploy">{currentLabel}</h2>
                <p className="text-xs text-gray-400">{scope}</p>
              </div>
              <button className="btn-ghost" onClick={() => window.print()}>
                <Printer size={15} /> พิมพ์
              </button>
            </div>

            {report === "summary" && <SummaryReport units={fUnits} deals={fDeals} />}
            {report === "walkcallbook" && (
              <WalkCallBook activities={activities} customers={fCustomers} />
            )}
            {report === "presale" && <TargetReport kind="presale" />}
            {report === "transfer" && <TargetReport kind="transfer" />}
            {report === "unitstatus" && <UnitStatusReport units={fUnits} />}
            {report === "unitlist" && <UnitListReport units={fUnits} customers={customers} />}
            {report === "waiting" && (
              <UnitListReport
                units={fUnits.filter((u) =>
                  ["reserved", "contract", "downpayment", "waiting"].includes(u.status),
                )}
                customers={customers}
              />
            )}
            {report === "transferred" && (
              <UnitListReport
                units={fUnits.filter((u) => u.status === "transferred")}
                customers={customers}
              />
            )}
            {report === "activity" && <ActivityReport activities={activities} customers={fCustomers} />}
            {report === "questionnaire" && <QuestionnaireReport />}
            {report === "media" && <MediaReport customers={fCustomers} />}
            {report === "mortgage" && <MortgageReport units={fUnits} />}
            {report === "payment" && <PaymentReport deals={fDeals} units={fUnits} customers={customers} />}
            {report === "promotion" && <PromotionReport quotations={quotations.filter((q) => fUnits.some((u) => u.id === q.unitId))} />}
            {report === "linedaily" && <LineDailyReport units={fUnits} deals={fDeals} activities={activities} customers={fCustomers} />}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── helpers ──────────────────────────────────────────────────────────── */

function Th({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <th className={`border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-500 ${className}`}>{children}</th>;
}
function Td({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <td className={`border border-gray-100 px-3 py-2 ${className}`}>{children}</td>;
}

function discountOf(unitId: string, deals: { unitId: string; discount: number }[]) {
  return deals.find((d) => d.unitId === unitId)?.discount ?? 0;
}

/* ── reports ──────────────────────────────────────────────────────────── */

function SummaryReport({
  units,
  deals,
}: {
  units: { id: string; price: number; status: UnitStatus }[];
  deals: { unitId: string; discount: number }[];
}) {
  const group = (pred: (s: UnitStatus) => boolean) => {
    const us = units.filter((u) => pred(u.status));
    const gross = us.reduce((a, u) => a + u.price, 0);
    const disc = us.reduce((a, u) => a + discountOf(u.id, deals), 0);
    return { count: us.length, gross, disc, net: gross - disc };
  };
  const cols = [
    { title: "ยอดขายสะสมทั้งหมด", g: group((s) => s !== "available") },
    { title: "ยอดยกเลิก", g: { count: 0, gross: 0, disc: 0, net: 0 } },
    { title: "ขาย ณ ปัจจุบัน", g: group((s) => s !== "available") },
    { title: "ยอดโอน", g: group((s) => s === "transferred") },
    { title: "ขายรอโอน", g: group((s) => ["reserved", "contract", "downpayment", "waiting"].includes(s)) },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {cols.map((c) => (
        <div key={c.title} className="overflow-hidden rounded-xl border border-gray-100">
          <div className="bg-ploy-50 px-3 py-2 text-sm font-semibold text-ploy-800">{c.title}</div>
          <div className="space-y-1 p-3 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">จำนวน</span><b>{c.g.count} ยูนิต</b></div>
            <div className="flex justify-between"><span className="text-gray-500">ราคารวม</span><span>{baht(c.g.gross, false)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">ส่วนลด</span><span>{baht(c.g.disc, false)}</span></div>
            <div className="flex justify-between border-t border-gray-100 pt-1"><span className="text-gray-500">ราคาสุทธิ</span><b className="text-ploy">{baht(c.g.net, false)}</b></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function weekdayIdx(iso: string) {
  return (new Date(iso).getDay() + 6) % 7; // Mon=0..Sun=6
}

function WalkCallBook({
  activities,
  customers,
}: {
  activities: { type: string; date: string; customerId: string; title: string }[];
  customers: { id: string; source: string; createdAt: string; visitCount: number }[];
}) {
  const days = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
  const custIds = new Set(customers.map((c) => c.id));
  const zero = () => [0, 0, 0, 0, 0, 0, 0];
  const rows: Record<string, number[]> = {
    ลงทะเบียน: zero(),
    เข้าชม: zero(),
    โทร: zero(),
    เข้าชมอีกครั้ง: zero(),
    จอง: zero(),
    ทำสัญญา: zero(),
    โอนแล้ว: zero(),
    ยกเลิก: zero(),
  };
  for (const c of customers) {
    if (c.source === "register") rows["ลงทะเบียน"][weekdayIdx(c.createdAt)]++;
  }
  for (const a of activities) {
    if (!custIds.has(a.customerId)) continue;
    const d = weekdayIdx(a.date);
    if (a.type === "walk-in") {
      if (a.title.includes("Re-visit")) rows["เข้าชมอีกครั้ง"][d]++;
      else rows["เข้าชม"][d]++;
    } else if (a.type === "call") rows["โทร"][d]++;
    else if (a.type === "booking") rows["จอง"][d]++;
    else if (a.type === "contract") rows["ทำสัญญา"][d]++;
    else if (a.type === "transfer") rows["โอนแล้ว"][d]++;
  }
  const total = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
  const colorRow: Record<string, string> = {
    จอง: "text-emerald-600",
    ทำสัญญา: "text-amber-600",
    โอนแล้ว: "text-sky-600",
    ยกเลิก: "text-red-500",
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-center text-sm">
        <thead>
          <tr>
            <Th className="text-left">รายการ</Th>
            {days.map((d) => <Th key={d}>{d}</Th>)}
            <Th>รวม</Th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(rows).map(([label, arr]) => (
            <tr key={label}>
              <Td className={`text-left ${colorRow[label] ?? "text-gray-700"}`}>{label}</Td>
              {arr.map((v, i) => <Td key={i} className={colorRow[label] ?? ""}>{v || "0"}</Td>)}
              <Td className="font-semibold">{total(arr)}</Td>
            </tr>
          ))}
          <tr>
            <Td className="text-left font-medium">Book : Walk</Td>
            {days.map((_, i) => {
              const w = rows["เข้าชม"][i];
              const b = rows["จอง"][i];
              return <Td key={i} className="text-xs text-gray-400">{b && w ? `1:${(w / b).toFixed(1)}` : "-"}</Td>;
            })}
            <Td className="text-xs font-medium">
              {total(rows["จอง"]) ? `1:${(total(rows["เข้าชม"]) / total(rows["จอง"])).toFixed(1)}` : "-"}
            </Td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function TargetReport({ kind }: { kind: "presale" | "transfer" }) {
  const data = SALES_TARGET[kind];
  const target = data.target;
  const actual = kind === "presale" ? (data as typeof SALES_TARGET.presale).sold.map((s, i) => s - (data as typeof SALES_TARGET.presale).cancel[i]) : (data as typeof SALES_TARGET.transfer).actual;
  const accT: number[] = [];
  const accA: number[] = [];
  target.reduce((a, b, i) => (accT[i] = a + b), 0);
  actual.reduce((a, b, i) => (accA[i] = a + b), 0);

  const chartData = MONTHS_EN.map((m, i) => ({
    label: m,
    Target: target[i],
    Actual: actual[i],
  }));

  return (
    <div>
      <GroupedBars
        data={chartData}
        series={[
          { key: "Target", name: "Target", color: "#94a3b8" },
          { key: "Actual", name: "Actual", color: "#F1556C" },
        ]}
        height={220}
      />
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-center text-sm">
          <thead>
            <tr>
              <Th className="text-left"></Th>
              {MONTHS_EN.map((m) => <Th key={m}>{m}</Th>)}
              <Th>รวม</Th>
            </tr>
          </thead>
          <tbody>
            <tr><Td className="text-left text-gray-500">TARGET</Td>{target.map((v, i) => <Td key={i}>{v}</Td>)}<Td className="font-semibold">{target.reduce((a, b) => a + b, 0)}</Td></tr>
            <tr><Td className="text-left text-gray-500">ACTUAL</Td>{actual.map((v, i) => <Td key={i}>{v}</Td>)}<Td className="font-semibold">{actual.reduce((a, b) => a + b, 0)}</Td></tr>
            <tr><Td className="text-left text-gray-500">สะสม Target</Td>{accT.map((v, i) => <Td key={i} className="text-gray-400">{v}</Td>)}<Td></Td></tr>
            <tr><Td className="text-left text-gray-500">สะสม Actual</Td>{accA.map((v, i) => <Td key={i} className="text-gray-400">{v}</Td>)}<Td></Td></tr>
            <tr>
              <Td className="text-left font-medium">%</Td>
              {accT.map((t, i) => {
                const pct = t ? Math.round((accA[i] / t) * 100) : 0;
                return <Td key={i} className={pct >= 100 ? "text-emerald-600" : pct >= 60 ? "text-amber-500" : "text-red-500"}>{pct}%</Td>;
              })}
              <Td></Td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UnitStatusReport({ units }: { units: { status: UnitStatus }[] }) {
  const counts = statusCounts(units as never);
  const max = Math.max(1, ...Object.values(counts));
  return (
    <div className="space-y-3">
      {(Object.keys(counts) as UnitStatus[]).map((s) => {
        const m = UNIT_STATUS_META[s];
        return (
          <div key={s} className="flex items-center gap-3">
            <div className="w-24 text-sm text-gray-600">{m.th}</div>
            <div className="h-6 flex-1 overflow-hidden rounded-lg bg-gray-100">
              <div className="flex h-full items-center justify-end rounded-lg px-2 text-xs font-medium text-white" style={{ width: `${(counts[s] / max) * 100}%`, backgroundColor: m.color, minWidth: 28 }}>
                {counts[s]}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function UnitListReport({
  units,
  customers,
}: {
  units: { id: string; code: string; houseType: string; price: number; status: UnitStatus; customerId?: string }[];
  customers: { id: string; name: string }[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr>
            <Th className="text-left">ยูนิต</Th>
            <Th className="text-left">แบบบ้าน</Th>
            <Th className="text-right">ราคาขาย</Th>
            <Th>สถานะ</Th>
            <Th className="text-left">ลูกค้า</Th>
          </tr>
        </thead>
        <tbody>
          {units.map((u) => (
            <tr key={u.id} className="hover:bg-gray-50">
              <Td className="font-medium text-gray-800">{u.code}</Td>
              <Td className="text-gray-600">{u.houseType}</Td>
              <Td className="text-right">{baht(u.price, false)}</Td>
              <Td className="text-center">
                <span className="pill text-white" style={{ backgroundColor: UNIT_STATUS_META[u.status].color }}>
                  {UNIT_STATUS_META[u.status].th}
                </span>
              </Td>
              <Td className="text-gray-600">{customers.find((c) => c.id === u.customerId)?.name ?? "-"}</Td>
            </tr>
          ))}
        </tbody>
      </table>
      {units.length === 0 && <div className="py-10 text-center text-sm text-gray-400">ไม่มีข้อมูล</div>}
    </div>
  );
}

function ActivityReport({
  activities,
  customers,
}: {
  activities: { type: ActivityType; customerId: string }[];
  customers: { id: string }[];
}) {
  const ids = new Set(customers.map((c) => c.id));
  const counts: Record<string, number> = {};
  for (const a of activities) {
    if (!ids.has(a.customerId)) continue;
    counts[a.type] = (counts[a.type] ?? 0) + 1;
  }
  const data = Object.entries(counts).map(([k, v]) => ({
    label: ACTIVITY_META[k as ActivityType]?.th ?? k,
    count: v,
  }));
  return <GroupedBars data={data} series={[{ key: "count", name: "จำนวนกิจกรรม", color: "#F1556C" }]} height={260} />;
}

function QuestionnaireReport() {
  const { rows, total, question } = QUESTIONNAIRE_REPORT;
  const data = rows.map((r) => ({ label: r.label, count: r.count }));
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div>
        <div className="mb-2 text-sm font-medium text-gray-600">คำถาม: {question}</div>
        <GroupedBars data={data} series={[{ key: "count", name: "จำนวน", color: "#7C9CF4" }]} height={280} />
      </div>
      <div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr><Th className="text-left">ตัวเลือกคำตอบ</Th><Th className="text-right">จำนวน</Th><Th className="text-right">ร้อยละ</Th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <Td className="text-gray-700">{r.label}</Td>
                <Td className="text-right">{r.count}</Td>
                <Td className="text-right text-gray-500">{Math.round((r.count / total) * 100)}%</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MediaReport({ customers }: { customers: { sourceMedia: string }[] }) {
  const counts: Record<string, number> = {};
  for (const c of customers) counts[c.sourceMedia] = (counts[c.sourceMedia] ?? 0) + 1;
  const palette = ["#F1556C", "#4FC3F7", "#FFA726", "#26A69A", "#8B5CF6", "#22C55E", "#EC4899", "#06B6D4", "#94a3b8"];
  const data = Object.entries(counts).map(([name, value], i) => ({ name, value, color: palette[i % palette.length] }));
  return (
    <div className="grid items-center gap-5 lg:grid-cols-2">
      <Donut data={data} centerTop="ผู้สนใจ" centerValue={customers.length} centerBottom="ราย" />
      <table className="w-full border-collapse text-sm">
        <thead><tr><Th className="text-left">สื่อ</Th><Th className="text-right">จำนวน</Th></tr></thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.name}>
              <Td><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: d.color }} />{d.name}</Td>
              <Td className="text-right">{d.value}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MortgageReport({ units }: { units: { mortgage?: { banks: { status: string }[] } }[] }) {
  const rankMap: Record<string, number> = { before: 0, submitted: 1, result: 2, selected: 3, cancelled: 0 };
  const stages = ["ก่อนเข้าระบบ", "รอผลธนาคาร", "แจ้งผลการอนุมัติ", "อนุมัติ / เลือกกู้"];
  const counts = [0, 0, 0, 0];
  for (const u of units) {
    if (!u.mortgage) continue;
    const r = Math.max(0, ...u.mortgage.banks.map((b) => rankMap[b.status] ?? 0));
    counts[r]++;
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stages.map((s, i) => (
        <div key={s} className="rounded-xl border border-gray-100 p-4 text-center">
          <div className="text-3xl font-bold text-ploy">{counts[i]}</div>
          <div className="mt-1 text-xs text-gray-500">{s}</div>
        </div>
      ))}
    </div>
  );
}

function PaymentReport({
  deals,
  units,
  customers,
}: {
  deals: { unitId: string; customerId: string; schedule: { id: string; label: string; amount: number; paid: boolean; paidDate?: string; receiptNo?: string; method?: string }[] }[];
  units: { id: string; code: string }[];
  customers: { id: string; name: string }[];
}) {
  const rows = deals.flatMap((d) =>
    d.schedule
      .filter((s) => s.paid)
      .map((s) => ({
        ...s,
        unit: units.find((u) => u.id === d.unitId)?.code ?? "",
        cust: customers.find((c) => c.id === d.customerId)?.name ?? "",
      })),
  );
  const total = rows.reduce((a, b) => a + b.amount, 0);
  const methodTh: Record<string, string> = { cash: "เงินสด", transfer: "โอน", credit: "บัตรเครดิต", cheque: "เช็ค" };
  return (
    <div>
      <div className="mb-3 flex gap-4">
        <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm">
          <span className="text-gray-500">ยอดรับชำระรวม </span>
          <b className="text-emerald-600">{baht(total)}</b>
        </div>
        <div className="rounded-xl bg-ploy-50 px-4 py-2 text-sm">
          <span className="text-gray-500">จำนวนใบเสร็จ </span>
          <b className="text-ploy">{rows.length}</b>
        </div>
      </div>
      <div className="max-h-[55vh] overflow-auto">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead className="sticky top-0">
            <tr><Th>เลขที่ใบเสร็จ</Th><Th className="text-left">รายการ</Th><Th className="text-left">ยูนิต/ลูกค้า</Th><Th>วันที่</Th><Th>วิธี</Th><Th className="text-right">ยอดเงิน</Th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50">
                <Td className="text-center text-xs">{r.receiptNo}</Td>
                <Td className="text-gray-700">{r.label}</Td>
                <Td className="text-gray-600">{r.unit} · {r.cust}</Td>
                <Td className="text-center text-gray-500">{r.paidDate ? shortDate(r.paidDate) : "-"}</Td>
                <Td className="text-center text-gray-500">{r.method ? methodTh[r.method] : "-"}</Td>
                <Td className="text-right font-medium">{baht(r.amount, false)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PromotionReport({ quotations }: { quotations: { promotions: string[] }[] }) {
  const counts: Record<string, number> = {};
  for (const q of quotations) for (const p of q.promotions) counts[p] = (counts[p] ?? 0) + 1;
  const data = Object.entries(counts)
    .map(([label, count]) => ({ label: label.replace("ฟรี ", "").slice(0, 18), count }))
    .sort((a, b) => b.count - a.count);
  return <GroupedBars data={data} series={[{ key: "count", name: "ครั้งที่ใช้", color: "#F1556C" }]} height={300} />;
}

function LineDailyReport({
  units,
  deals,
  activities,
  customers,
}: {
  units: { price: number; status: UnitStatus }[];
  deals: { schedule: { label: string; amount: number; paid: boolean; paidDate?: string; dueDate: string }[] }[];
  activities: { type: string; customerId: string; title: string }[];
  customers: { id: string }[];
}) {
  const counts = statusCounts(units as never);
  const totalValue = units.reduce((a, u) => a + u.price, 0);
  const ids = new Set(customers.map((c) => c.id));
  let walk = 0, call = 0, revisit = 0, book = 0;
  for (const a of activities) {
    if (!ids.has(a.customerId)) continue;
    if (a.type === "walk-in") (a.title.includes("Re-visit") ? revisit++ : walk++);
    else if (a.type === "call") call++;
    else if (a.type === "booking") book++;
  }
  const donut = [
    { name: "โอนแล้ว", value: counts.transferred, color: "#3FBFB0" },
    { name: "ขายแล้ว", value: counts.reserved + counts.contract + counts.downpayment + counts.waiting, color: "#F0C419" },
    { name: "ว่าง", value: counts.available, color: "#C9C9E0" },
  ];

  return (
    <div className="mx-auto max-w-sm overflow-hidden rounded-3xl border-4 border-gray-200 bg-white shadow-soft">
      <div className="bg-ploy px-5 py-3 text-white">
        <div className="text-xs opacity-80">Daily Report</div>
        <div className="font-semibold">ภาพรวมโครงการ</div>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <div className="text-center text-2xl font-bold text-gray-800">฿ {millions(totalValue)}</div>
          <Donut data={donut} centerTop="ทั้งหมด" centerValue={units.length} centerBottom="ยูนิต" />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Mini label="Walk-in" value={walk} />
          <Mini label="Call" value={call} />
          <Mini label="Revisit" value={revisit} />
        </div>
        <div className="rounded-xl bg-gray-50 p-3 text-sm">
          <div className="mb-1 font-medium text-gray-600">รายงานการขาย</div>
          <Line label="จอง" value={book} ok />
          <Line label="โอน" value={counts.transferred} />
          <Line label="ยกเลิก" value={0} />
        </div>
        <div className="rounded-xl bg-ploy-50 p-3 text-center text-sm">
          <div className="text-gray-500">ถึงกำหนดชำระวันนี้</div>
          <div className="text-xl font-bold text-ploy">
            {baht(
              deals
                .flatMap((d) => d.schedule)
                .filter((s) => !s.paid)
                .reduce((a, b) => a + b.amount, 0),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-gray-50 py-2">
      <div className="text-lg font-bold text-gray-800">{value}</div>
      <div className="text-[11px] text-gray-500">{label}</div>
    </div>
  );
}
function Line({ label, value, ok }: { label: string; value: number; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-gray-600">{label}</span>
      <span className={`font-semibold ${ok ? "text-emerald-600" : "text-gray-700"}`}>{value}</span>
    </div>
  );
}
