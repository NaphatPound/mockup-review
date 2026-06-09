"use client";

import { useState } from "react";
import { ListChecks, Plus, Trash2, GripVertical } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { useUi } from "@/lib/ui";
import { PROJECTS, PROMOTIONS, QUESTIONNAIRE_DEF } from "@/lib/mock";
import { Segmented } from "@/components/ui";
import { baht } from "@/lib/format";

type Tab = "projects" | "housetypes" | "promotions" | "downplan" | "questionnaire";

const HOUSE_TYPES = [
  { name: "CAMDEN PLUS", usable: 145, land: 40, price: 3_114_200 },
  { name: "บ้านพร้อมสุข", usable: 100, land: 20, price: 2_000_000 },
  { name: "TYPE 1", usable: 30, land: 30, price: 4_090_000 },
  { name: "Family", usable: 165, land: 50, price: 2_500_000 },
];

const DOWN_PLAN = [
  { label: "จอง", amount: 10000 },
  { label: "ทำสัญญา", amount: 20000 },
  { label: "ดาวน์ปกติ งวดละ", amount: 18000 },
];

export default function ListManagerPage() {
  const hydrated = useHydrated();
  const units = useStore((s) => s.units);
  const toast = useUi((s) => s.toast);
  const [tab, setTab] = useState<Tab>("projects");

  const [questions, setQuestions] = useState(QUESTIONNAIRE_DEF);
  const [newQ, setNewQ] = useState("");

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />;

  return (
    <div>
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-gray-800">
          <ListChecks className="text-ploy" /> List Manager · ตั้งค่า
        </h1>
        <p className="text-sm text-gray-500">
          ข้อมูลตั้งต้นที่ใบเสนอราคาและงานขายดึงไปใช้ — โครงการ / แบบบ้าน / โปรโมชั่น / แผนผ่อนดาวน์ / แบบสอบถาม
        </p>
      </div>

      <div className="mb-4">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "projects", label: "โครงการ" },
            { value: "housetypes", label: "แบบบ้าน" },
            { value: "promotions", label: "โปรโมชั่น" },
            { value: "downplan", label: "แผนผ่อนดาวน์" },
            { value: "questionnaire", label: "แบบสอบถาม" },
          ]}
        />
      </div>

      {tab === "projects" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PROJECTS.map((p) => {
            const pu = units.filter((u) => u.projectId === p.id);
            return (
              <div key={p.id} className="card overflow-hidden">
                <div className={`h-20 bg-gradient-to-br ${p.cover}`} />
                <div className="p-4">
                  <div className="font-semibold text-gray-800">{p.name}</div>
                  <div className="text-xs text-gray-400">{p.company}</div>
                  <div className="mt-2 flex justify-between text-sm">
                    <span className="text-gray-500">{p.category}</span>
                    <span className="font-medium text-ploy">{pu.length} ยูนิต</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "housetypes" && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                <th className="px-4 py-3">แบบบ้าน</th>
                <th className="px-4 py-3 text-right">พื้นที่ใช้สอย</th>
                <th className="px-4 py-3 text-right">ที่ดิน</th>
                <th className="px-4 py-3 text-right">ราคาเริ่มต้น</th>
              </tr>
            </thead>
            <tbody>
              {HOUSE_TYPES.map((h) => (
                <tr key={h.name} className="border-b border-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{h.name}</td>
                  <td className="px-4 py-3 text-right text-gray-600">{h.usable} ตร.ม.</td>
                  <td className="px-4 py-3 text-right text-gray-600">{h.land} ตร.ว.</td>
                  <td className="px-4 py-3 text-right font-medium">{baht(h.price, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "promotions" && (
        <div className="card p-5">
          <div className="mb-3 text-sm font-medium text-gray-600">โปรโมชั่นมาตรฐานโครงการ</div>
          <ul className="space-y-2">
            {PROMOTIONS.map((p) => (
              <li key={p} className="flex items-center justify-between rounded-lg border border-gray-100 px-4 py-2.5 text-sm">
                <span className="flex items-center gap-2 text-gray-700">
                  <span className="h-2 w-2 rounded-full bg-ploy" /> {p}
                </span>
                <Trash2 size={15} className="cursor-pointer text-gray-300 hover:text-red-400" />
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "downplan" && (
        <div className="card p-5">
          <div className="mb-3 text-sm font-medium text-gray-600">แผนการผ่อนดาวน์ (มาตรฐาน)</div>
          <table className="w-full text-sm">
            <tbody>
              {DOWN_PLAN.map((d) => (
                <tr key={d.label} className="border-b border-gray-50">
                  <td className="py-2.5 text-gray-700">{d.label}</td>
                  <td className="py-2.5 text-right font-medium">{baht(d.amount)}</td>
                </tr>
              ))}
              <tr>
                <td className="py-2.5 text-gray-500">เงินผ่อน/ต่อเดือน โดยประมาณ ดอกเบี้ย</td>
                <td className="py-2.5 text-right font-medium text-ploy">5.00%</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {tab === "questionnaire" && (
        <div className="card p-5">
          <div className="mb-3 text-sm font-medium text-gray-600">
            แบบสอบถาม — ตั้งคำถาม/คำตอบได้ไม่จำกัด
          </div>
          <div className="space-y-2">
            {questions.map((q, i) => (
              <div key={q.q} className="flex items-start gap-2 rounded-lg border border-gray-100 px-3 py-2.5">
                <GripVertical size={16} className="mt-0.5 text-gray-300" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-gray-800">
                    {i + 1}. {q.q}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {q.options.map((o) => (
                      <span key={o} className="pill bg-gray-100 text-gray-500">{o}</span>
                    ))}
                  </div>
                </div>
                <Trash2
                  size={15}
                  className="cursor-pointer text-gray-300 hover:text-red-400"
                  onClick={() => setQuestions((qs) => qs.filter((x) => x.q !== q.q))}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              className="input"
              placeholder="เพิ่มคำถามใหม่"
              value={newQ}
              onChange={(e) => setNewQ(e.target.value)}
            />
            <button
              className="btn-primary shrink-0"
              onClick={() => {
                if (!newQ.trim()) return;
                setQuestions((qs) => [...qs, { q: newQ.trim(), multi: false, options: ["ใช่", "ไม่ใช่"] }]);
                setNewQ("");
                toast("เพิ่มคำถามแล้ว", "success");
              }}
            >
              <Plus size={15} /> เพิ่ม
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
