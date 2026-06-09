"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Wallet,
  CreditCard,
  HardHat,
  Landmark,
  FileText,
  Receipt,
  ListChecks,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { useUi } from "@/lib/ui";
import { PROJECTS } from "@/lib/mock";
import { baht, thaiDate, shortDate, daysFromNow } from "@/lib/format";
import { UNIT_STATUS_META, type PayMethod, type UnitStatus } from "@/lib/types";
import { ActivityTimeline } from "@/components/ActivityTimeline";

const STEPS: { key: UnitStatus | "down"; label: string }[] = [
  { key: "available", label: "ว่าง" },
  { key: "reserved", label: "จอง" },
  { key: "contract", label: "สัญญา" },
  { key: "down", label: "ดาวน์" },
  { key: "transferred", label: "โอน" },
];

const RANK: Record<UnitStatus, number> = {
  available: 0,
  reserved: 1,
  contract: 2,
  downpayment: 3,
  waiting: 3,
  transferred: 4,
};

const METHODS: { value: PayMethod; label: string }[] = [
  { value: "cash", label: "เงินสด" },
  { value: "transfer", label: "โอน" },
  { value: "credit", label: "บัตรเครดิต" },
  { value: "cheque", label: "เช็ค" },
];

type Tab = "pay" | "activity" | "doc" | "mortgage" | "construction";

export default function UnitPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const hydrated = useHydrated();
  const units = useStore((s) => s.units);
  const deals = useStore((s) => s.deals);
  const customers = useStore((s) => s.customers);
  const activities = useStore((s) => s.activities);
  const quotations = useStore((s) => s.quotations);
  const receivePayment = useStore((s) => s.receivePayment);
  const toast = useUi((s) => s.toast);

  const [tab, setTab] = useState<Tab>("pay");
  const [checked, setChecked] = useState<string[]>([]);
  const [method, setMethod] = useState<PayMethod>("transfer");

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const unit = units.find((u) => u.id === params.id);
  if (!unit) return <div className="py-20 text-center text-gray-400">ไม่พบยูนิต</div>;

  const project = PROJECTS.find((p) => p.id === unit.projectId)!;
  const deal = deals.find((d) => d.unitId === unit.id);
  const customer = customers.find((c) => c.id === unit.customerId);
  const custActivities = activities.filter((a) => a.customerId === unit.customerId);

  const schedule = deal?.schedule.filter((s) => s.kind === "schedule") ?? [];
  const others = deal?.schedule.filter((s) => s.kind === "other") ?? [];
  const paid = schedule.filter((s) => s.paid);
  const unpaid = schedule.filter((s) => !s.paid);

  const paidSum = paid.reduce((a, b) => a + b.amount, 0);
  const overdueSum = unpaid
    .filter((s) => daysFromNow(s.dueDate) < 0)
    .reduce((a, b) => a + b.amount, 0);
  const waitingSum = unpaid
    .filter((s) => daysFromNow(s.dueDate) >= 0)
    .reduce((a, b) => a + b.amount, 0);
  const otherUnpaid = others.filter((s) => !s.paid).reduce((a, b) => a + b.amount, 0);

  const rank = RANK[unit.status];
  const payTotal = unpaid
    .filter((s) => checked.includes(s.id))
    .reduce((a, b) => a + b.amount, 0);

  const doPay = () => {
    if (checked.length === 0) return toast("เลือกรายการที่จะรับเงิน", "error");
    const r = receivePayment({ unitId: unit.id, itemIds: checked, method });
    setChecked([]);
    toast(`รับเงินสำเร็จ · ออกใบเสร็จ ${r}`, "success");
  };

  const TABS: { key: Tab; label: string; icon: typeof Wallet }[] = [
    { key: "pay", label: "ประวัติการชำระ", icon: Wallet },
    { key: "activity", label: "ประวัติกิจกรรม", icon: ListChecks },
    { key: "doc", label: "เอกสาร", icon: FileText },
    { key: "mortgage", label: "สินเชื่อบ้าน", icon: Landmark },
    { key: "construction", label: "ก่อสร้าง", icon: HardHat },
  ];

  return (
    <div>
      <button
        onClick={() => router.back()}
        className="mb-3 flex items-center gap-1 text-sm text-gray-500 hover:text-ploy"
      >
        <ArrowLeft size={16} /> กลับ
      </button>

      {/* hero */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-ploy to-ploy-600 p-5 text-white shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xl font-bold">ยูนิต {unit.code}</div>
            <div className="mt-1 text-sm text-white/80">
              โครงการ {project.name} · ผัง {unit.zone} · พื้นที่ {unit.usableArea} ตร.ม. · ที่ดิน {unit.landArea} ตร.ว.
            </div>
          </div>
          <div className="text-right text-sm">
            <div>ราคาขาย : {baht(unit.price)}</div>
            <div>ส่วนลด : {baht(deal?.discount ?? 0)}</div>
            <div className="text-base font-bold">มูลค่าสัญญา : {baht(deal?.contractValue ?? unit.price)}</div>
          </div>
        </div>

        {/* status pipeline */}
        <div className="mt-5 flex items-center">
          {STEPS.map((s, i) => {
            const done = i <= rank;
            return (
              <div key={s.key} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center">
                  <div
                    className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${
                      done ? "bg-white text-ploy" : "bg-white/25 text-white"
                    }`}
                  >
                    {done ? <Check size={15} /> : i + 1}
                  </div>
                  <span className="mt-1 text-[11px]">{s.label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`mx-1 h-1 flex-1 rounded ${i < rank ? "bg-white" : "bg-white/25"}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {/* tabs */}
          <div className="mb-3 flex flex-wrap gap-1 rounded-xl bg-white p-1 shadow-card">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    tab === t.key ? "bg-ploy text-white" : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  <Icon size={15} /> {t.label}
                </button>
              );
            })}
          </div>

          {tab === "pay" && (
            <div className="space-y-4">
              {!deal && (
                <div className="card p-8 text-center text-sm text-gray-400">
                  ยูนิตนี้ยังว่าง — ยังไม่มีรายการชำระเงิน
                </div>
              )}

              {paid.length > 0 && (
                <div className="card overflow-hidden">
                  <div className="bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
                    ชำระแล้ว ({paid.length} รายการ)
                  </div>
                  <PayTable rows={paid} showReceipt />
                </div>
              )}

              {unpaid.length > 0 && (
                <div className="card overflow-hidden">
                  <div className="flex items-center justify-between bg-ploy-50 px-4 py-2 text-sm font-medium text-ploy-800">
                    <span>รายการที่ยังไม่ชำระ ({unpaid.length} รายการ)</span>
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                        <th className="w-10 px-4 py-2"></th>
                        <th className="px-2 py-2">รายการ</th>
                        <th className="px-2 py-2">วันที่กำหนดจ่าย</th>
                        <th className="px-4 py-2 text-right">ยอดเงิน</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unpaid.map((s) => {
                        const overdue = daysFromNow(s.dueDate) < 0;
                        const on = checked.includes(s.id);
                        return (
                          <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50">
                            <td className="px-4 py-2.5">
                              <button
                                onClick={() =>
                                  setChecked((c) =>
                                    on ? c.filter((x) => x !== s.id) : [...c, s.id],
                                  )
                                }
                                className={`grid h-4 w-4 place-items-center rounded ${
                                  on ? "bg-ploy text-white" : "border border-gray-300"
                                }`}
                              >
                                {on && <Check size={11} />}
                              </button>
                            </td>
                            <td className="px-2 py-2.5 text-gray-700">{s.label}</td>
                            <td className={`px-2 py-2.5 ${overdue ? "font-medium text-red-500" : "text-gray-500"}`}>
                              {shortDate(s.dueDate)}
                              {overdue && " (เกินกำหนด)"}
                            </td>
                            <td className="px-4 py-2.5 text-right font-medium">{baht(s.amount, false)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">วิธีชำระ:</span>
                      {METHODS.map((m) => (
                        <button
                          key={m.value}
                          onClick={() => setMethod(m.value)}
                          className={`rounded-md border px-2 py-1 text-xs ${
                            method === m.value
                              ? "border-ploy bg-ploy-50 text-ploy-700"
                              : "border-gray-200 text-gray-500"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <button className="btn-primary" onClick={doPay}>
                      <Receipt size={16} /> รับเงิน {payTotal > 0 && baht(payTotal)}
                    </button>
                  </div>
                </div>
              )}

              {others.length > 0 && (
                <div className="card overflow-hidden">
                  <div className="bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700">
                    รายการค่าใช้จ่ายอื่นๆ
                  </div>
                  <PayTable rows={others} showReceipt />
                </div>
              )}
            </div>
          )}

          {tab === "activity" && (
            <div className="card p-5">
              <ActivityTimeline activities={custActivities} />
            </div>
          )}

          {tab === "doc" && (
            <div className="card p-5">
              <div className="space-y-2 text-sm">
                {quotations
                  .filter((q) => q.unitId === unit.id)
                  .map((q) => (
                    <div key={q.id} className="flex items-center justify-between rounded-lg border border-gray-100 px-4 py-2.5">
                      <span className="flex items-center gap-2">
                        <FileText size={16} className="text-ploy" /> ใบเสนอราคา {q.number}
                      </span>
                      <span className="text-xs text-gray-400">{thaiDate(q.createdAt)}</span>
                    </div>
                  ))}
                {paid.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border border-gray-100 px-4 py-2.5">
                    <span className="flex items-center gap-2">
                      <Receipt size={16} className="text-emerald-500" /> ใบเสร็จ {s.receiptNo}
                    </span>
                    <span className="text-xs text-gray-400">{s.paidDate && thaiDate(s.paidDate)}</span>
                  </div>
                ))}
                {quotations.filter((q) => q.unitId === unit.id).length === 0 && paid.length === 0 && (
                  <div className="py-8 text-center text-gray-400">ยังไม่มีเอกสาร</div>
                )}
              </div>
            </div>
          )}

          {tab === "mortgage" && (
            <div className="card p-5">
              {unit.mortgage ? (
                <div className="space-y-3">
                  <div className="text-sm text-gray-500">
                    ผู้กู้: <b className="text-gray-700">{unit.mortgage.borrower}</b> · {unit.mortgage.phone}
                  </div>
                  {unit.mortgage.banks.map((b, i) => (
                    <div key={i} className="rounded-xl border border-gray-100 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-700">{b.bank}</span>
                        <BankStatus status={b.status} />
                      </div>
                      <div className="mt-1 grid grid-cols-2 gap-2 text-xs text-gray-500">
                        <span>วงเงินขอกู้: {baht(b.requestAmount)}</span>
                        <span>วงเงินอนุมัติ: {b.approvedAmount ? baht(b.approvedAmount) : "-"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-gray-400">ยูนิตนี้ยังไม่มีข้อมูลการยื่นกู้</div>
              )}
            </div>
          )}

          {tab === "construction" && (
            <div className="card p-5">
              <div className="mb-3 text-sm text-gray-500">
                เริ่มก่อสร้าง {thaiDate(unit.constructionStart)}
              </div>
              <div className="space-y-2.5">
                {unit.construction.map((pct, i) => (
                  <div key={i}>
                    <div className="mb-0.5 flex justify-between text-xs text-gray-500">
                      <span>Q.C. {i + 1}</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-ploy transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* right sidebar */}
        <div className="space-y-4">
          <div className="card p-4">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">ข้อมูลลูกค้าปัจจุบัน</h3>
            {customer ? (
              <div className="space-y-1 text-sm">
                <div className="font-medium text-gray-800">{customer.name}</div>
                <div className="text-gray-500">เบอร์ติดต่อ: {customer.phone}</div>
                {deal && <div className="text-gray-500">วันที่สัญญา: {thaiDate(deal.contractDate)}</div>}
                <button
                  onClick={() => router.push(`/pos/customers/${customer.id}`)}
                  className="mt-1 text-xs font-medium text-ploy hover:underline"
                >
                  ไปหน้ารายละเอียดลูกค้า →
                </button>
              </div>
            ) : (
              <div className="text-sm text-gray-400">ยังไม่มีลูกค้า</div>
            )}
          </div>

          {deal && (
            <>
              <div className="card p-4">
                <h3 className="mb-2 text-sm font-semibold text-gray-700">
                  สรุปการชำระตามมูลค่าสัญญา
                </h3>
                <SummaryRow label="ยอดชำระ" value={baht(paidSum)} color="text-emerald-600" />
                <SummaryRow label="ยอดค้างชำระ (เกินกำหนด)" value={baht(overdueSum)} color="text-red-500" />
                <SummaryRow label="ยอดรอชำระ" value={baht(waitingSum)} color="text-gray-700" />
              </div>
              <div className="card p-4">
                <h3 className="mb-2 text-sm font-semibold text-gray-700">สรุปการชำระอื่นๆ</h3>
                <SummaryRow label="ยอดรอชำระ" value={baht(otherUnpaid)} color="text-gray-700" />
              </div>
            </>
          )}

          <div className="card flex items-center gap-2 p-4 text-sm">
            <CreditCard size={16} className="text-ploy" />
            <span className="text-gray-500">สถานะปัจจุบัน:</span>
            <span
              className="pill text-white"
              style={{ backgroundColor: UNIT_STATUS_META[unit.status].color }}
            >
              {UNIT_STATUS_META[unit.status].th}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PayTable({
  rows,
  showReceipt,
}: {
  rows: { id: string; label: string; amount: number; dueDate: string; paidDate?: string; receiptNo?: string }[];
  showReceipt?: boolean;
}) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
          <th className="px-4 py-2">รายการ</th>
          <th className="px-2 py-2">วันที่รับเงิน</th>
          {showReceipt && <th className="px-2 py-2">เลขที่ใบเสร็จ</th>}
          <th className="px-4 py-2 text-right">ยอดเงิน</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.id} className="border-b border-gray-50">
            <td className="px-4 py-2.5 text-gray-700">{s.label}</td>
            <td className="px-2 py-2.5 text-gray-500">
              {s.paidDate ? shortDate(s.paidDate) : "-"}
            </td>
            {showReceipt && <td className="px-2 py-2.5 text-gray-500">{s.receiptNo ?? "-"}</td>}
            <td className="px-4 py-2.5 text-right font-medium">{baht(s.amount, false)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SummaryRow({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className={`font-semibold ${color}`}>{value}</span>
    </div>
  );
}

function BankStatus({ status }: { status: "before" | "submitted" | "result" | "selected" | "cancelled" }) {
  const map = {
    before: { t: "ก่อนเข้าระบบ", c: "bg-gray-100 text-gray-600" },
    submitted: { t: "รอผลธนาคาร", c: "bg-sky-100 text-sky-700" },
    result: { t: "แจ้งผลการอนุมัติ", c: "bg-amber-100 text-amber-700" },
    selected: { t: "อนุมัติจริง / เลือกกู้", c: "bg-emerald-100 text-emerald-700" },
    cancelled: { t: "ยกเลิก", c: "bg-red-100 text-red-600" },
  }[status];
  return <span className={`pill ${map.c}`}>{map.t}</span>;
}
