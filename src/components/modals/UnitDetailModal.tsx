"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import {
  Home,
  FileText,
  Printer,
  Heart,
  ChevronLeft,
  ShieldCheck,
  Check,
  KeyRound,
  Wallet,
  ArrowRight,
} from "lucide-react";
import { Modal } from "../Modal";
import { useUi } from "@/lib/ui";
import { useStore } from "@/lib/store";
import { PROJECTS, PROMOTIONS } from "@/lib/mock";
import { baht, num } from "@/lib/format";
import type { PayMethod } from "@/lib/types";
import { StatusBadge } from "../ui";

type View = "detail" | "quote" | "approve" | "book" | "pay" | "receipt";

const METHODS: { value: PayMethod; label: string }[] = [
  { value: "cash", label: "เงินสด" },
  { value: "transfer", label: "โอน" },
  { value: "credit", label: "บัตรเครดิต" },
  { value: "cheque", label: "เช็ค" },
];

function pmt(principal: number, annualRate: number, years: number) {
  const r = annualRate / 12;
  const n = years * 12;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

export function UnitDetailModal() {
  const unitId = useUi((s) => s.unitModal);
  const close = useUi((s) => s.closeUnit);
  const toast = useUi((s) => s.toast);

  const units = useStore((s) => s.units);
  const customers = useStore((s) => s.customers);
  const deals = useStore((s) => s.deals);
  const quotations = useStore((s) => s.quotations);
  const createQuotation = useStore((s) => s.createQuotation);
  const approveQuotation = useStore((s) => s.approveQuotation);
  const bookUnit = useStore((s) => s.bookUnit);
  const receivePayment = useStore((s) => s.receivePayment);
  const addProspect = useStore((s) => s.addProspect);

  const unit = units.find((u) => u.id === unitId);
  const project = unit ? PROJECTS.find((p) => p.id === unit.projectId) : undefined;
  const deal = deals.find((d) => d.unitId === unitId);
  const owner = customers.find((c) => c.id === unit?.customerId);

  const [view, setView] = useState<View>("detail");
  const [discount, setDiscount] = useState(0);
  const [addons, setAddons] = useState(0);
  const [promos, setPromos] = useState<string[]>(PROMOTIONS.slice(0, 3));
  const [needApproval, setNeedApproval] = useState(false);
  const [custId, setCustId] = useState("");
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [method, setMethod] = useState<PayMethod>("cash");
  const [checked, setChecked] = useState<string[]>([]);
  const [otp, setOtp] = useState("");
  const [otpStep, setOtpStep] = useState<"approver" | "code">("approver");
  const [pendingQuoteId, setPendingQuoteId] = useState<string | null>(null);
  const [receiptNo, setReceiptNo] = useState("");

  // reset internal state whenever the modal target changes
  useEffect(() => {
    setView("detail");
    setDiscount(0);
    setAddons(0);
    setPromos(PROMOTIONS.slice(0, 3));
    setNeedApproval(false);
    setCustId("");
    setQuickName("");
    setQuickPhone("");
    setMethod("cash");
    setChecked([]);
    setOtp("");
    setOtpStep("approver");
    setPendingQuoteId(null);
    setReceiptNo("");
  }, [unitId]);

  const prospects = useMemo(
    () => customers.filter((c) => c.projectId === unit?.projectId),
    [customers, unit?.projectId],
  );

  if (!unit || !project) return null;

  const net = unit.price - discount;
  const booking = 10000;
  const contract = 20000;
  const downTotal = Math.round(net * 0.05);
  const downEach = Math.round(downTotal / 5);
  const transferAmount = net - booking - contract - downEach * 5;
  const unitQuotes = quotations.filter((q) => q.unitId === unit.id);

  const resolveCustomer = (): string | null => {
    if (custId) return custId;
    if (quickName.trim() && quickPhone.trim()) {
      const { id } = addProspect({
        name: quickName.trim(),
        phone: quickPhone.trim(),
        source: "walk-in",
        sourceMedia: "Walk in",
        projectId: unit.projectId,
      });
      setCustId(id);
      return id;
    }
    return null;
  };

  const doCreateQuote = () => {
    const cid = resolveCustomer();
    if (!cid) {
      toast("กรุณาเลือกหรือเพิ่มลูกค้า", "error");
      return;
    }
    const id = createQuotation({
      unitId: unit.id,
      customerId: cid,
      discount,
      addons,
      promotions: promos,
      needApproval,
    });
    if (needApproval) {
      setPendingQuoteId(id);
      setOtpStep("approver");
      setView("approve");
    } else {
      toast("ออกใบเสนอราคาเรียบร้อย", "success");
      setView("detail");
    }
  };

  const doApprove = () => {
    if (pendingQuoteId) approveQuotation(pendingQuoteId);
    toast("อนุมัติใบเสนอราคาด้วย OTP สำเร็จ ✓", "success");
    setView("detail");
  };

  const doBook = () => {
    const cid = resolveCustomer();
    if (!cid) {
      toast("กรุณาเลือกหรือเพิ่มลูกค้า", "error");
      return;
    }
    bookUnit({ unitId: unit.id, customerId: cid, discount });
    toast(`จองยูนิต ${unit.code} แล้ว — รับเงินจอง`, "success");
    // jump straight to receive booking payment
    setChecked([]);
    setView("pay");
  };

  const currentDeal = deals.find((d) => d.unitId === unit.id);
  const unpaid = currentDeal?.schedule.filter((s) => !s.paid) ?? [];
  const payTotal = unpaid
    .filter((s) => checked.includes(s.id))
    .reduce((a, b) => a + b.amount, 0);

  const doPay = () => {
    if (checked.length === 0) {
      toast("เลือกรายการที่จะรับเงิน", "error");
      return;
    }
    const r = receivePayment({ unitId: unit.id, itemIds: checked, method });
    setReceiptNo(r);
    setView("receipt");
  };

  const header =
    view === "detail"
      ? `ยูนิต: ${unit.code}`
      : view === "quote"
        ? `ใบเสนอราคา · ${unit.code}`
        : view === "approve"
          ? "การอนุมัติใบเสนอราคา"
          : view === "book"
            ? `จองยูนิต ${unit.code}`
            : view === "pay"
              ? `รับเงิน · ยูนิต ${unit.code}`
              : "ใบเสร็จรับเงิน (ชั่วคราว)";

  return (
    <Modal open={!!unitId} onClose={close} title={header} subtitle={view === "detail" ? project.name : undefined} size="lg">
      {/* DETAIL ------------------------------------------------------------ */}
      {view === "detail" && (
        <div>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <StatusBadge status={unit.status} />
                <span className="text-gray-400">ผัง {unit.zone}</span>
              </div>
              <Row label="พื้นที่ใช้สอย" value={`${unit.usableArea.toFixed(2)} ตร.ม.`} />
              <Row label="ที่ดิน" value={`${unit.landArea.toFixed(2)} ตร.ว.`} />
              <Row label="แบบบ้าน" value={unit.houseType} />
              <Row label="ราคาขาย" value={baht(unit.price)} strong />
              {owner && <Row label="ลูกค้า" value={owner.name} />}
            </div>
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm">
              <div className="mb-2 font-medium text-gray-700">แผนการชำระ (มาตรฐาน)</div>
              <Row label="จอง" value={baht(booking, false)} />
              <Row label="ทำสัญญา" value={baht(contract, false)} />
              <Row label="เงินดาวน์ 5 งวด งวดละ" value={baht(downEach, false)} />
              <Row label="รวมเงินดาวน์" value={baht(downTotal, false)} />
              <div className="my-2 border-t border-gray-200" />
              <Row label="โอนกรรมสิทธิ์" value={baht(transferAmount, false)} strong />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 px-5">
            <div className="grid h-36 place-items-center rounded-xl bg-gradient-to-br from-ploy-100 to-ploy-300 text-ploy-700">
              <Home size={40} />
            </div>
            <div className="grid h-36 place-items-center rounded-xl border border-dashed border-gray-300 bg-gray-50 text-gray-400">
              แปลนบ้าน (Floor plan)
            </div>
          </div>

          {unitQuotes.length > 0 && (
            <div className="px-5 pt-4 text-sm">
              <div className="mb-1 font-medium text-gray-700">ใบเสนอราคา ({unitQuotes.length})</div>
              <div className="space-y-1">
                {unitQuotes.slice(0, 3).map((q) => (
                  <div key={q.id} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-1.5">
                    <span>{q.number}</span>
                    <span
                      className={`pill ${
                        q.status === "approved"
                          ? "bg-emerald-100 text-emerald-700"
                          : q.status === "pending"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      {q.status === "approved" ? "อนุมัติแล้ว" : q.status === "pending" ? "รออนุมัติ" : "ร่าง"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-gray-100 p-4 sm:grid-cols-4">
            <button className="btn-ghost flex-col py-3" onClick={() => toast("บันทึกความสนใจแล้ว", "success")}>
              <Heart size={18} className="text-ploy" />
              สนใจ
            </button>
            <button className="btn-ghost flex-col py-3" onClick={() => setView("quote")}>
              <FileText size={18} className="text-ploy" />
              เสนอราคา
            </button>
            {unit.status === "available" ? (
              <button className="btn-primary flex-col py-3" onClick={() => setView("book")}>
                <KeyRound size={18} />
                จอง
              </button>
            ) : (
              <button className="btn-primary flex-col py-3" onClick={() => { setChecked([]); setView("pay"); }}>
                <Wallet size={18} />
                รับเงิน
              </button>
            )}
            <Link
              href={`/pos/units/${unit.id}`}
              onClick={close}
              className="btn-ghost flex-col py-3"
            >
              <ArrowRight size={18} className="text-ploy" />
              ดูยูนิต
            </Link>
          </div>
        </div>
      )}

      {/* QUOTE ------------------------------------------------------------- */}
      {view === "quote" && (
        <div className="space-y-4 p-5">
          <BackBtn onClick={() => setView("detail")} />
          <CustomerPicker
            prospects={prospects}
            custId={custId}
            setCustId={setCustId}
            quickName={quickName}
            setQuickName={setQuickName}
            quickPhone={quickPhone}
            setQuickPhone={setQuickPhone}
          />

          <div className="rounded-xl border border-gray-100 p-4 text-sm">
            <Row label="ราคาขาย" value={baht(unit.price)} />
            <div className="flex items-center justify-between py-1.5">
              <span className="text-gray-500">ส่วนลด</span>
              <input
                type="number"
                className="input w-40 text-right"
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, +e.target.value))}
              />
            </div>
            <Row label="ราคาสุทธิ" value={baht(net)} strong />
            <div className="flex items-center justify-between py-1.5">
              <span className="text-gray-500">ราคาต่อเติม</span>
              <input
                type="number"
                className="input w-40 text-right"
                value={addons}
                onChange={(e) => setAddons(Math.max(0, +e.target.value))}
              />
            </div>
          </div>

          <div className="rounded-xl border border-gray-100 p-4 text-sm">
            <div className="mb-2 font-medium text-gray-700">เงินดาวน์</div>
            <Row label="จอง" value={baht(booking, false)} />
            <Row label="ทำสัญญา" value={baht(contract, false)} />
            <Row label="ดาวน์ปกติ 5 งวด งวดละ" value={baht(downEach, false)} />
            <div className="my-2 border-t" />
            <div className="mb-1 font-medium text-gray-700">โอนกรรมสิทธิ์ {baht(transferAmount)}</div>
            <div className="text-xs text-gray-500">ผ่อนชำระโดยประมาณ ดอกเบี้ย 5%</div>
            <Row label="20 ปี ผ่อนเดือนละ" value={baht(Math.round(pmt(transferAmount, 0.05, 20)), false)} />
            <Row label="25 ปี ผ่อนเดือนละ" value={baht(Math.round(pmt(transferAmount, 0.05, 25)), false)} />
            <Row label="30 ปี ผ่อนเดือนละ" value={baht(Math.round(pmt(transferAmount, 0.05, 30)), false)} />
          </div>

          <div>
            <div className="mb-2 text-sm font-medium text-gray-700">โปรโมชั่น</div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {PROMOTIONS.map((p) => {
                const on = promos.includes(p);
                return (
                  <button
                    key={p}
                    onClick={() =>
                      setPromos((cur) => (on ? cur.filter((x) => x !== p) : [...cur, p]))
                    }
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs ${
                      on ? "border-ploy bg-ploy-50 text-ploy-700" : "border-gray-200 text-gray-500"
                    }`}
                  >
                    <span
                      className={`grid h-4 w-4 place-items-center rounded ${
                        on ? "bg-ploy text-white" : "border border-gray-300"
                      }`}
                    >
                      {on && <Check size={11} />}
                    </span>
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={needApproval}
              onChange={(e) => setNeedApproval(e.target.checked)}
            />
            ต้องการขออนุมัติส่วนลด/โปรโมชั่น (ส่ง OTP)
          </label>

          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setView("detail")}>ยกเลิก</button>
            <button className="btn-primary" onClick={doCreateQuote}>
              {needApproval ? "ขออนุมัติ" : "ออกใบเสนอราคา"}
            </button>
          </div>
        </div>
      )}

      {/* APPROVE (OTP) ----------------------------------------------------- */}
      {view === "approve" && (
        <div className="space-y-4 p-5">
          {otpStep === "approver" ? (
            <>
              <div className="rounded-xl bg-ploy-50 p-4 text-sm text-ploy-800">
                <ShieldCheck className="mb-1 text-ploy" />
                เลือกผู้อนุมัติใบเสนอราคา ระบบจะส่งรหัส OTP ไปยังเบอร์มือถือของผู้อนุมัติ
              </div>
              {[
                { n: "admin", p: "0639063284" },
                { n: "nongfluke", p: "0891740965" },
                { n: "janeja", p: "0633931144" },
                { n: "วัฒนา", p: "0902480087" },
              ].map((a) => (
                <button
                  key={a.n}
                  onClick={() => setOtpStep("code")}
                  className="flex w-full items-center gap-3 rounded-xl border border-gray-200 px-4 py-3 text-left hover:border-ploy hover:bg-ploy-50"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-ploy-100 text-sm font-semibold text-ploy-700">
                    {a.n.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="text-sm font-medium text-gray-700">{a.n}</div>
                    <div className="text-xs text-gray-400">{a.p}</div>
                  </div>
                </button>
              ))}
            </>
          ) : (
            <div className="mx-auto max-w-sm space-y-3 text-center">
              <KeyRound className="mx-auto text-ploy" size={32} />
              <div className="text-sm text-gray-500">
                รหัส OTP ส่งไปที่: xxx-xxx-8103
                <br />
                หากคุณยังไม่ได้รับ OTP กรุณากด Request
              </div>
              <input
                className="input text-center text-2xl tracking-[0.5em]"
                placeholder="• • • • • •"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              />
              <button
                className="btn-primary w-full"
                disabled={otp.length < 4}
                onClick={doApprove}
              >
                อนุมัติ
              </button>
              <button className="text-xs text-gray-400 underline" onClick={() => setOtp("402618")}>
                จำลองรับรหัส OTP
              </button>
            </div>
          )}
        </div>
      )}

      {/* BOOK -------------------------------------------------------------- */}
      {view === "book" && (
        <div className="space-y-4 p-5">
          <BackBtn onClick={() => setView("detail")} />
          <CustomerPicker
            prospects={prospects}
            custId={custId}
            setCustId={setCustId}
            quickName={quickName}
            setQuickName={setQuickName}
            quickPhone={quickPhone}
            setQuickPhone={setQuickPhone}
          />
          <div className="rounded-xl border border-gray-100 p-4 text-sm">
            <Row label="ราคาขาย" value={baht(unit.price)} />
            <div className="flex items-center justify-between py-1.5">
              <span className="text-gray-500">ส่วนลด</span>
              <input
                type="number"
                className="input w-40 text-right"
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, +e.target.value))}
              />
            </div>
            <Row label="ราคาสุทธิ (มูลค่าสัญญา)" value={baht(net)} strong />
            <Row label="เงินจอง" value={baht(booking)} />
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setView("detail")}>ยกเลิก</button>
            <button className="btn-primary" onClick={doBook}>
              ยืนยันการจอง
            </button>
          </div>
        </div>
      )}

      {/* PAY --------------------------------------------------------------- */}
      {view === "pay" && (
        <div className="space-y-4 p-5">
          <div className="overflow-hidden rounded-xl border border-gray-100">
            <div className="bg-ploy-50 px-4 py-2 text-sm font-medium text-ploy-800">
              รายการที่ต้องการรับเงิน
            </div>
            <div className="divide-y divide-gray-100">
              {unpaid.length === 0 && (
                <div className="px-4 py-6 text-center text-sm text-gray-400">
                  ชำระครบทุกงวดแล้ว 🎉
                </div>
              )}
              {unpaid.map((it) => {
                const on = checked.includes(it.id);
                return (
                  <button
                    key={it.id}
                    onClick={() =>
                      setChecked((c) => (on ? c.filter((x) => x !== it.id) : [...c, it.id]))
                    }
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-gray-50"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`grid h-4 w-4 place-items-center rounded ${
                          on ? "bg-ploy text-white" : "border border-gray-300"
                        }`}
                      >
                        {on && <Check size={11} />}
                      </span>
                      {it.label}
                    </span>
                    <span className="font-medium">{baht(it.amount, false)}</span>
                  </button>
                );
              })}
            </div>
            {unpaid.length > 0 && (
              <div className="flex items-center justify-between bg-gray-50 px-4 py-2 text-sm font-semibold">
                <span>รวม</span>
                <span className="text-ploy">{baht(payTotal)}</span>
              </div>
            )}
          </div>

          {unpaid.length > 0 && (
            <>
              <div>
                <label className="label">เลือกวิธีชำระเงิน</label>
                <div className="flex flex-wrap gap-2">
                  {METHODS.map((m) => (
                    <button
                      key={m.value}
                      onClick={() => setMethod(m.value)}
                      className={`rounded-lg border px-3 py-1.5 text-sm ${
                        method === m.value
                          ? "border-ploy bg-ploy-50 text-ploy-700"
                          : "border-gray-200 text-gray-500"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button className="btn-ghost" onClick={() => setView("detail")}>ปิด</button>
                <button className="btn-primary" onClick={doPay}>
                  บันทึกรับเงิน {payTotal > 0 && `(${num(payTotal)})`}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* RECEIPT ----------------------------------------------------------- */}
      {view === "receipt" && (
        <div className="space-y-4 p-5">
          <div className="rounded-xl border border-gray-200 p-5 text-sm" id="receipt-print">
            <div className="flex items-start justify-between border-b border-gray-200 pb-3">
              <div>
                <div className="flex items-center gap-2 font-semibold text-gray-800">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-ploy text-white">P</span>
                  {project.company}
                </div>
                <div className="mt-1 text-xs text-gray-500">โทร 02-626-2052 · เลขผู้เสียภาษี 0105548064982</div>
              </div>
              <div className="text-right">
                <div className="font-semibold text-ploy">ใบเสร็จรับเงิน</div>
                <div className="text-xs text-gray-500">เลขที่ {receiptNo}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 py-3 text-xs text-gray-600">
              <div>ลูกค้า: {owner?.name ?? "-"}</div>
              <div className="text-right">ยูนิต {unit.code} · {project.name}</div>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-y border-gray-200 text-gray-500">
                  <th className="py-1.5">รายการ</th>
                  <th className="py-1.5 text-right">จำนวนเงิน (บาท)</th>
                </tr>
              </thead>
              <tbody>
                {currentDeal?.schedule
                  .filter((s) => s.receiptNo === receiptNo)
                  .map((s) => (
                    <tr key={s.id} className="border-b border-gray-100">
                      <td className="py-1.5">{s.label}</td>
                      <td className="py-1.5 text-right">{baht(s.amount, false)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-semibold">
              <span>รวมทั้งสิ้น</span>
              <span>
                {baht(
                  currentDeal?.schedule
                    .filter((s) => s.receiptNo === receiptNo)
                    .reduce((a, b) => a + b.amount, 0) ?? 0,
                )}
              </span>
            </div>
            <div className="mt-3 text-xs text-gray-500">
              วิธีชำระ: {METHODS.find((m) => m.value === method)?.label} · วันที่รับเงิน {new Date().toLocaleDateString("th-TH")}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => window.print()}>
              <Printer size={16} /> พิมพ์
            </button>
            <button className="btn-primary" onClick={() => setView("detail")}>
              เสร็จสิ้น
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-gray-500">{label}</span>
      <span className={strong ? "font-semibold text-gray-800" : "text-gray-700"}>{value}</span>
    </div>
  );
}

function BackBtn({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1 text-sm text-gray-500 hover:text-ploy">
      <ChevronLeft size={16} /> กลับ
    </button>
  );
}

function CustomerPicker({
  prospects,
  custId,
  setCustId,
  quickName,
  setQuickName,
  quickPhone,
  setQuickPhone,
}: {
  prospects: { id: string; name: string; phone: string }[];
  custId: string;
  setCustId: (v: string) => void;
  quickName: string;
  setQuickName: (v: string) => void;
  quickPhone: string;
  setQuickPhone: (v: string) => void;
}) {
  return (
    <div className="rounded-xl border border-gray-100 p-4">
      <label className="label">เลือกลูกค้า / ผู้สนใจ</label>
      <select className="input mb-2" value={custId} onChange={(e) => setCustId(e.target.value)}>
        <option value="">— เลือกจากรายชื่อ —</option>
        {prospects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {p.phone}
          </option>
        ))}
      </select>
      {!custId && (
        <div className="grid grid-cols-2 gap-2">
          <input
            className="input"
            placeholder="หรือเพิ่มชื่อใหม่"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
          />
          <input
            className="input"
            placeholder="เบอร์โทร"
            value={quickPhone}
            onChange={(e) => setQuickPhone(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
