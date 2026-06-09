"use client";

import type { Grade, UnitStatus } from "@/lib/types";
import { UNIT_STATUS_META } from "@/lib/types";

export function StatusBadge({ status }: { status: UnitStatus }) {
  const m = UNIT_STATUS_META[status];
  return (
    <span
      className="pill text-white"
      style={{ backgroundColor: m.color }}
    >
      {m.th}
    </span>
  );
}

export function StatusDot({ status }: { status: UnitStatus }) {
  return (
    <span
      className="inline-block h-2.5 w-2.5 rounded-full"
      style={{ backgroundColor: UNIT_STATUS_META[status].color }}
    />
  );
}

const GRADE_COLORS: Record<string, string> = {
  A: "#ED3D58",
  B: "#F1556C",
  C: "#F69CAE",
  D: "#7F1A30",
  F: "#1f2933",
};

export function GradeBadge({ grade }: { grade: Grade }) {
  if (!grade)
    return (
      <span className="pill bg-gray-100 text-gray-400">ยังไม่ประเมิน</span>
    );
  return (
    <span
      className="grid h-7 w-7 place-items-center rounded-full text-xs font-bold text-white"
      style={{ backgroundColor: GRADE_COLORS[grade] }}
    >
      {grade}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-gray-800 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  color = "text-gray-800",
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  color?: string;
}) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-2xl font-bold leading-tight ${color}`}>{value}</div>
      {sub && <div className="text-[11px] text-gray-400">{sub}</div>}
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-gray-200 py-12 text-sm text-gray-400">
      {text}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            value === o.value
              ? "bg-white text-ploy shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
