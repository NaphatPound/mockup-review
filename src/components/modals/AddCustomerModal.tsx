"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Footprints, Phone, Globe } from "lucide-react";
import { Modal } from "../Modal";
import { useUi } from "@/lib/ui";
import { useStore } from "@/lib/store";
import { PROJECTS } from "@/lib/mock";
import type { CustomerSource } from "@/lib/types";

const SOURCES: { value: CustomerSource; label: string; icon: typeof Phone }[] = [
  { value: "walk-in", label: "Walk in", icon: Footprints },
  { value: "call", label: "Call", icon: Phone },
  { value: "register", label: "Register", icon: Globe },
];

const MEDIA = [
  "Facebook",
  "Website",
  "Google",
  "Line",
  "ป้ายหน้าโครงการ",
  "แนะนำ",
  "Billboard",
  "SMS",
  "อื่นๆ",
];

export function AddCustomerModal() {
  const open = useUi((s) => s.addCustomerOpen);
  const close = useUi((s) => s.closeAddCustomer);
  const toast = useUi((s) => s.toast);
  const addProspect = useStore((s) => s.addProspect);
  const selectedProject = useStore((s) => s.selectedProjectId);
  const router = useRouter();

  const [source, setSource] = useState<CustomerSource>("walk-in");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [media, setMedia] = useState(MEDIA[0]);
  const [projectId, setProjectId] = useState(
    selectedProject !== "all" ? selectedProject : PROJECTS[0].id,
  );

  const reset = () => {
    setName("");
    setPhone("");
    setSource("walk-in");
    setMedia(MEDIA[0]);
  };

  const submit = () => {
    if (!name.trim() || !phone.trim()) {
      toast("กรุณากรอกชื่อและเบอร์โทร", "error");
      return;
    }
    const { id, revisit } = addProspect({
      name: name.trim(),
      phone: phone.trim(),
      source,
      sourceMedia: media,
      projectId,
    });
    toast(
      revisit
        ? `พบในระบบแล้ว — บันทึกเป็น Re-visit ✓`
        : `เพิ่มผู้สนใจ "${name}" แล้ว`,
      revisit ? "info" : "success",
    );
    reset();
    close();
    router.push(`/pos/customers/${id}`);
  };

  return (
    <Modal open={open} onClose={close} title="เพิ่มรายชื่อผู้สนใจ" subtitle="บันทึกข้อมูลผู้สนใจ — Walk in / Call / Register" size="md">
      <div className="space-y-4 p-5">
        <div>
          <label className="label">ประเภท</label>
          <div className="grid grid-cols-3 gap-2">
            {SOURCES.map((s) => {
              const Icon = s.icon;
              const active = source === s.value;
              return (
                <button
                  key={s.value}
                  onClick={() => setSource(s.value)}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 py-3 text-sm font-medium transition ${
                    active
                      ? "border-ploy bg-ploy-50 text-ploy-700"
                      : "border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                >
                  <Icon size={20} />
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">ชื่อ-นามสกุล *</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น คุณพลอย ใจดี"
            />
          </div>
          <div>
            <label className="label">เบอร์โทร *</label>
            <input
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxx"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">รู้จักโครงการจาก</label>
            <select className="input" value={media} onChange={(e) => setMedia(e.target.value)}>
              {MEDIA.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">โครงการ</label>
            <select
              className="input"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {PROJECTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
          * ระบบจะกรองชื่อและเบอร์โทร หากเคยอยู่ในระบบ รายชื่อนั้นจะกลายเป็น <b>Re-visit</b> โดยอัตโนมัติ
        </p>
      </div>

      <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">
        <button className="btn-ghost" onClick={close}>
          ยกเลิก
        </button>
        <button className="btn-primary" onClick={submit}>
          บันทึก
        </button>
      </div>
    </Modal>
  );
}
