"use client";

import {
  Phone,
  Users,
  MessageSquare,
  Mail,
  Footprints,
  ClipboardList,
  RefreshCw,
  KeyRound,
  FileSignature,
  FileText,
  Wallet,
  StickyNote,
} from "lucide-react";
import type { Activity, ActivityType } from "@/lib/types";
import { ACTIVITY_META } from "@/lib/types";
import { thaiDate, dateTime } from "@/lib/format";

const ICONS: Record<ActivityType, typeof Phone> = {
  call: Phone,
  meeting: Users,
  sms: MessageSquare,
  email: Mail,
  "walk-in": Footprints,
  questionnaire: ClipboardList,
  transfer: RefreshCw,
  booking: KeyRound,
  contract: FileSignature,
  quotation: FileText,
  payment: Wallet,
  note: StickyNote,
};

export function ActivityTimeline({ activities }: { activities: Activity[] }) {
  const sorted = [...activities].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  if (sorted.length === 0)
    return (
      <div className="py-10 text-center text-sm text-gray-400">
        ยังไม่มีกิจกรรม
      </div>
    );

  return (
    <ol className="relative space-y-5 pl-2">
      <span className="absolute left-[19px] top-2 bottom-2 w-px bg-gray-200" />
      {sorted.map((a) => {
        const meta = ACTIVITY_META[a.type];
        const Icon = ICONS[a.type];
        const future = a.dueDate && new Date(a.dueDate) > new Date();
        return (
          <li key={a.id} className="relative flex gap-3">
            <span
              className="z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full text-white ring-4 ring-white"
              style={{ backgroundColor: meta.color }}
            >
              <Icon size={16} />
            </span>
            <div className="min-w-0 flex-1 rounded-xl bg-gray-50 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-500">
                  {thaiDate(a.date)}
                </span>
                <span
                  className="pill text-white"
                  style={{ backgroundColor: meta.color }}
                >
                  {meta.th}
                </span>
                {a.dueDate && (
                  <span
                    className={`pill ${
                      future ? "bg-sky-100 text-sky-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    นัด: {thaiDate(a.dueDate)}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-sm font-medium text-gray-800">{a.title}</div>
              {a.detail && <div className="text-sm text-gray-500">{a.detail}</div>}
              <div className="mt-0.5 text-[11px] text-gray-400">
                บันทึกโดย {a.by} · {dateTime(a.date)}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
