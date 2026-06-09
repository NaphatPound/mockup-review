import type { Activity, Customer, Unit, UnitDeal, UnitStatus } from "./types";

export function filterByProject<T extends { projectId: string }>(
  items: T[],
  projectId: string,
): T[] {
  return projectId === "all"
    ? items
    : items.filter((i) => i.projectId === projectId);
}

export function statusCounts(units: Unit[]): Record<UnitStatus, number> {
  const base: Record<UnitStatus, number> = {
    available: 0,
    reserved: 0,
    contract: 0,
    downpayment: 0,
    waiting: 0,
    transferred: 0,
  };
  for (const u of units) base[u.status]++;
  return base;
}

/** Returns aggregate project value split by sold-state, in baht. */
export function projectValue(units: Unit[]) {
  let transferred = 0;
  let waitingTransfer = 0;
  let available = 0;
  for (const u of units) {
    if (u.status === "transferred") transferred += u.price;
    else if (u.status === "available") available += u.price;
    else waitingTransfer += u.price;
  }
  return { transferred, waitingTransfer, available };
}

export interface Movement {
  walk: number;
  call: number;
  register: number;
  revisit: number;
  booked: number;
  cancel: number;
}

export function movement(
  activities: Activity[],
  customers: Customer[],
  projectId: string,
): Movement {
  const custIds = new Set(
    customers
      .filter((c) => projectId === "all" || c.projectId === projectId)
      .map((c) => c.id),
  );
  const acts = activities.filter((a) => custIds.has(a.customerId));
  const m: Movement = { walk: 0, call: 0, register: 0, revisit: 0, booked: 0, cancel: 0 };
  for (const a of acts) {
    if (a.type === "walk-in") {
      if (a.title.includes("Re-visit")) m.revisit++;
      else m.walk++;
    } else if (a.type === "call") m.call++;
    else if (a.type === "booking") m.booked++;
  }
  for (const c of customers) {
    if ((projectId === "all" || c.projectId === projectId) && c.source === "register") {
      m.register++;
    }
  }
  return m;
}

/** Outstanding (unpaid, due) schedule items across deals → for งานเซลล์ tasks. */
export interface DueItem {
  dealUnitId: string;
  customerId: string;
  label: string;
  amount: number;
  dueDate: string;
}

export function dueItems(deals: UnitDeal[]): DueItem[] {
  const out: DueItem[] = [];
  for (const d of deals) {
    for (const it of d.schedule) {
      if (!it.paid) {
        out.push({
          dealUnitId: d.unitId,
          customerId: d.customerId,
          label: it.label,
          amount: it.amount,
          dueDate: it.dueDate,
        });
      }
    }
  }
  return out;
}

export function dealProgress(deal?: UnitDeal): { paid: number; total: number; pct: number } {
  if (!deal) return { paid: 0, total: 0, pct: 0 };
  let paid = 0;
  let total = 0;
  for (const it of deal.schedule) {
    total += it.amount;
    if (it.paid) paid += it.amount;
  }
  return { paid, total, pct: total ? Math.round((paid / total) * 100) : 0 };
}
