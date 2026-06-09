"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Phone,
  ListChecks,
  FileText,
  ClipboardList,
  Receipt,
  Home,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { useUi } from "@/lib/ui";
import { PROJECTS, QUESTIONNAIRE_DEF } from "@/lib/mock";
import { thaiDate } from "@/lib/format";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { Modal } from "@/components/Modal";
import type { ActivityType, Grade } from "@/lib/types";

const GRADES: Exclude<Grade, null>[] = ["A", "B", "C", "D", "F"];
const GRADE_COLORS: Record<string, string> = {
  A: "#ED3D58",
  B: "#F1556C",
  C: "#F69CAE",
  D: "#7F1A30",
  F: "#1f2933",
};

const ACT_OPTIONS: { value: ActivityType; label: string; group: string }[] = [
  { value: "call", label: "โทร", group: "เซลล์ทำกับลูกค้า" },
  { value: "meeting", label: "นัดพบ", group: "เซลล์ทำกับลูกค้า" },
  { value: "sms", label: "SMS", group: "เซลล์ทำกับลูกค้า" },
  { value: "email", label: "Email", group: "เซลล์ทำกับลูกค้า" },
  { value: "walk-in", label: "Walk in", group: "ลูกค้าทำกับโครงการ" },
  { value: "questionnaire", label: "สอบถามข้อมูล", group: "ลูกค้าทำกับโครงการ" },
  { value: "transfer", label: "โอน", group: "ลูกค้าทำกับโครงการ" },
];

type Tab = "activity" | "doc" | "questionnaire";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const hydrated = useHydrated();
  const customers = useStore((s) => s.customers);
  const activities = useStore((s) => s.activities);
  const quotations = useStore((s) => s.quotations);
  const units = useStore((s) => s.units);
  const deals = useStore((s) => s.deals);
  const setGrade = useStore((s) => s.setGrade);
  const addActivity = useStore((s) => s.addActivity);
  const saveQuestionnaire = useStore((s) => s.saveQuestionnaire);
  const toast = useUi((s) => s.toast);

  const [tab, setTab] = useState<Tab>("activity");
  const [showAdd, setShowAdd] = useState(false);
  const [note, setNote] = useState("");

  // add-activity form
  const [actType, setActType] = useState<ActivityType>("call");
  const [actTitle, setActTitle] = useState("");
  const [actDetail, setActDetail] = useState("");
  const [actDue, setActDue] = useState("");

  // questionnaire form
  const [answers, setAnswers] = useState<Record<string, string[]>>({});

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  const customer = customers.find((c) => c.id === params.id);
  if (!customer) return <div className="py-20 text-center text-gray-400">ไม่พบลูกค้า</div>;

  const project = PROJECTS.find((p) => p.id === customer.projectId);
  const custActs = activities.filter((a) => a.customerId === customer.id);
  const unit = units.find((u) => u.id === customer.unitId);
  const deal = deals.find((d) => d.unitId === customer.unitId);
  const custQuotes = quotations.filter((q) => q.customerId === customer.id);

  const submitActivity = () => {
    if (!actTitle.trim()) return toast("กรุณากรอกชื่อกิจกรรม", "error");
    addActivity({
      customerId: customer.id,
      type: actType,
      title: actTitle.trim(),
      detail: actDetail.trim() || undefined,
      dueDate: actDue ? new Date(actDue).toISOString() : undefined,
    });
    toast("เพิ่มกิจกรรมแล้ว", "success");
    setShowAdd(false);
    setActTitle("");
    setActDetail("");
    setActDue("");
  };

  const toggleAns = (q: string, opt: string, multi: boolean) =>
    setAnswers((cur) => {
      const prev = cur[q] ?? [];
      if (multi)
        return { ...cur, [q]: prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt] };
      return { ...cur, [q]: [opt] };
    });

  const submitQuestionnaire = () => {
    saveQuestionnaire(customer.id, answers);
    toast("บันทึกแบบสอบถามแล้ว", "success");
  };

  return (
    <div>
      <button
        onClick={() => router.back()}
        className="mb-3 flex items-center gap-1 text-sm text-gray-500 hover:text-ploy"
      >
        <ArrowLeft size={16} /> กลับ
      </button>

      {/* header */}
      <div className="rounded-2xl bg-gradient-to-r from-ploy to-ploy-600 p-5 text-white shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs text-white/70">ชื่อลูกค้า</div>
            <div className="text-xl font-bold">{customer.name}</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm text-white/90">
              <Phone size={14} /> {customer.phone}
            </div>
          </div>
          <div className="text-right text-sm text-white/90">
            <div>โครงการ: {project?.name}</div>
            <div>ที่มา: {customer.sourceMedia}</div>
            <div>เข้าชม {customer.visitCount} ครั้ง</div>
            {unit && <div className="font-medium">ยูนิต {unit.code}</div>}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {/* tabs */}
          <div className="mb-3 flex flex-wrap gap-1 rounded-xl bg-white p-1 shadow-card">
            {[
              { key: "activity", label: "ประวัติกิจกรรม", icon: ListChecks },
              { key: "doc", label: "เอกสาร", icon: FileText },
              { key: "questionnaire", label: "แบบสอบถาม", icon: ClipboardList },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key as Tab)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    tab === t.key ? "bg-ploy text-white" : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  <Icon size={15} /> {t.label}
                </button>
              );
            })}
          </div>

          {tab === "activity" && (
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-semibold text-gray-700">รายการกิจกรรม</h3>
                <button className="btn-primary !py-1.5" onClick={() => setShowAdd(true)}>
                  <Plus size={15} /> เพิ่มกิจกรรม
                </button>
              </div>
              <ActivityTimeline activities={custActs} />
            </div>
          )}

          {tab === "doc" && (
            <div className="card space-y-2 p-5">
              {custQuotes.map((q) => (
                <div key={q.id} className="flex items-center justify-between rounded-lg border border-gray-100 px-4 py-2.5 text-sm">
                  <span className="flex items-center gap-2">
                    <FileText size={16} className="text-ploy" /> ใบเสนอราคา {q.number}
                  </span>
                  <span className="text-xs text-gray-400">{thaiDate(q.createdAt)}</span>
                </div>
              ))}
              {deal?.schedule
                .filter((s) => s.paid)
                .map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border border-gray-100 px-4 py-2.5 text-sm">
                    <span className="flex items-center gap-2">
                      <Receipt size={16} className="text-emerald-500" /> ใบเสร็จ {s.receiptNo} · {s.label}
                    </span>
                    <span className="text-xs text-gray-400">{s.paidDate && thaiDate(s.paidDate)}</span>
                  </div>
                ))}
              {custQuotes.length === 0 && !deal && (
                <div className="py-10 text-center text-sm text-gray-400">ยังไม่มีเอกสาร</div>
              )}
            </div>
          )}

          {tab === "questionnaire" && (
            <div className="card p-5">
              {customer.questionnaire ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
                    ทำแบบสอบถามแล้ว ✓
                  </div>
                  {Object.entries(customer.questionnaire).map(([q, ans]) => (
                    <div key={q} className="text-sm">
                      <div className="font-medium text-gray-700">{q}</div>
                      <div className="text-gray-500">{ans.join(", ") || "-"}</div>
                    </div>
                  ))}
                  <button className="btn-ghost" onClick={() => saveQuestionnaire(customer.id, {})}>
                    ทำแบบสอบถามใหม่
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {QUESTIONNAIRE_DEF.map((item, idx) => (
                    <div key={item.q}>
                      <div className="mb-2 text-sm font-medium text-gray-700">
                        {idx + 1}. {item.q}
                        {item.multi && <span className="ml-1 text-xs text-gray-400">(เลือกได้หลายข้อ)</span>}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.options.map((opt) => {
                          const on = (answers[item.q] ?? []).includes(opt);
                          return (
                            <button
                              key={opt}
                              onClick={() => toggleAns(item.q, opt, item.multi)}
                              className={`rounded-lg border px-3 py-1.5 text-sm ${
                                on
                                  ? "border-ploy bg-ploy-50 text-ploy-700"
                                  : "border-gray-200 text-gray-500 hover:border-gray-300"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <button className="btn-primary" onClick={submitQuestionnaire}>
                    บันทึกแบบสอบถาม
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* right: rating grade + quick info */}
        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="mb-3 text-center text-sm font-semibold text-gray-700">Rating Grade</h3>
            <div className="mb-3 flex justify-center gap-2">
              {GRADES.map((g) => (
                <button
                  key={g}
                  onClick={() => setGrade(customer.id, g, note || undefined)}
                  className={`grid h-10 w-10 place-items-center rounded-full text-sm font-bold text-white transition ${
                    customer.grade === g ? "scale-110 ring-2 ring-offset-2" : "opacity-70 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: GRADE_COLORS[g] }}
                >
                  {g}
                </button>
              ))}
            </div>
            <textarea
              className="input min-h-[80px] resize-none"
              placeholder="บันทึกรายละเอียด / เหตุผลในการให้เกรด"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button
              className="btn-ghost mt-2 w-full"
              onClick={() => {
                setGrade(customer.id, customer.grade, note || undefined);
                toast("บันทึกเกรด/บันทึกแล้ว", "success");
              }}
            >
              บันทึก
            </button>
          </div>

          {unit && (
            <div className="card p-5 text-sm">
              <h3 className="mb-2 font-semibold text-gray-700">ยูนิตที่ซื้อ</h3>
              <button
                onClick={() => router.push(`/pos/units/${unit.id}`)}
                className="flex w-full items-center justify-between rounded-lg bg-gray-50 px-3 py-2 hover:bg-gray-100"
              >
                <span className="flex items-center gap-2 text-gray-700">
                  <Home size={15} className="text-ploy" /> {unit.code}
                </span>
                <span className="text-xs text-ploy">ดูยูนิต →</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* add activity modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="เพิ่มกิจกรรม"
        subtitle="กำหนดวันที่จะทำกิจกรรม เพื่อแจ้งเตือนในงานเซลล์"
      >
        <div className="space-y-4 p-5">
          <div>
            <label className="label">ชื่อกิจกรรม *</label>
            <input
              className="input"
              value={actTitle}
              onChange={(e) => setActTitle(e.target.value)}
              placeholder="เช่น สุขสันต์วันเกิด, นัดเยี่ยมชมโครงการ"
            />
          </div>
          <div>
            <label className="label">ประเภทกิจกรรม</label>
            <div className="grid grid-cols-4 gap-2">
              {ACT_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setActType(o.value)}
                  className={`rounded-lg border px-2 py-2 text-xs font-medium ${
                    actType === o.value
                      ? "border-ploy bg-ploy-50 text-ploy-700"
                      : "border-gray-200 text-gray-500"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">วันกำหนด (แจ้งเตือน)</label>
              <input
                type="date"
                className="input"
                value={actDue}
                onChange={(e) => setActDue(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label">บันทึกรายละเอียด</label>
            <textarea
              className="input min-h-[80px] resize-none"
              value={actDetail}
              onChange={(e) => setActDetail(e.target.value)}
              placeholder="รายละเอียดที่จะแสดงในประวัติลูกค้า"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">
          <button className="btn-ghost" onClick={() => setShowAdd(false)}>
            ยกเลิก
          </button>
          <button className="btn-primary" onClick={submitActivity}>
            บันทึก
          </button>
        </div>
      </Modal>
    </div>
  );
}
