"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Activity,
  ActivityType,
  Customer,
  CustomerSource,
  Grade,
  PaymentItem,
  PayMethod,
  Quotation,
  Unit,
  UnitDeal,
  UnitStatus,
} from "./types";
import { SEED } from "./mock";

const STATUS_RANK: Record<UnitStatus, number> = {
  available: 0,
  reserved: 1,
  contract: 2,
  downpayment: 3,
  waiting: 4,
  transferred: 5,
};

function statusFromSchedule(schedule: PaymentItem[]): UnitStatus {
  const paidLabel = (kw: string) =>
    schedule.some((s) => s.label.includes(kw) && s.paid);
  if (paidLabel("โอน")) return "transferred";
  const down = schedule.filter((s) => s.label.includes("ดาวน์"));
  if (down.length && down.every((s) => s.paid)) return "waiting";
  if (down.some((s) => s.paid)) return "downpayment";
  if (paidLabel("สัญญา")) return "contract";
  if (paidLabel("จอง")) return "reserved";
  return "available";
}

let idCounter = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export interface BookInput {
  unitId: string;
  customerId: string;
  discount: number;
}

interface StoreState {
  units: Unit[];
  customers: Customer[];
  activities: Activity[];
  quotations: Quotation[];
  deals: UnitDeal[];
  user: string;
  receiptSeq: number;
  selectedProjectId: string; // "all" or project id

  setSelectedProject: (id: string) => void;

  /** Adds a prospect; returns {id, revisit}. Detects re-visit by phone+project. */
  addProspect: (input: {
    name: string;
    phone: string;
    source: CustomerSource;
    sourceMedia: string;
    projectId: string;
    note?: string;
  }) => { id: string; revisit: boolean };

  setGrade: (customerId: string, grade: Grade, note?: string) => void;
  saveQuestionnaire: (customerId: string, answers: Record<string, string[]>) => void;

  addActivity: (input: {
    customerId: string;
    type: ActivityType;
    title: string;
    detail?: string;
    dueDate?: string;
  }) => void;
  toggleActivityDone: (id: string) => void;

  createQuotation: (input: {
    unitId: string;
    customerId: string;
    discount: number;
    addons: number;
    promotions: string[];
    needApproval: boolean;
  }) => string;
  approveQuotation: (id: string) => void;

  bookUnit: (input: BookInput) => void;
  receivePayment: (input: {
    unitId: string;
    itemIds: string[];
    method: PayMethod;
  }) => string; // returns receipt no
  setUnitStatus: (unitId: string, status: UnitStatus) => void;
  cancelUnit: (unitId: string) => void;

  reset: () => void;
}

function freshState() {
  return {
    units: structuredClone(SEED.units),
    customers: structuredClone(SEED.customers),
    activities: structuredClone(SEED.activities),
    quotations: structuredClone(SEED.quotations),
    deals: structuredClone(SEED.deals),
    receiptSeq: 100,
  };
}

function buildSchedule(net: number, contractDate: Date): PaymentItem[] {
  const booking = 10000;
  const contract = 20000;
  const downTotal = Math.round(net * 0.05);
  const each = Math.round(downTotal / 5);
  const transfer = net - booking - contract - each * 5;
  const due = (d: number) => {
    const x = new Date(contractDate);
    x.setDate(x.getDate() + d);
    return x.toISOString();
  };
  const mk = (label: string, amount: number, d: number, kind: PaymentItem["kind"] = "schedule"): PaymentItem => ({
    id: uid("pi"),
    label,
    amount,
    dueDate: due(d),
    paid: false,
    kind,
  });
  return [
    mk("เงินจอง (จอง)", booking, 0),
    mk("เงินทำสัญญา (สัญญา)", contract, 7),
    mk("งวดดาวน์ที่ 1 (เงินดาวน์งวดที่1)", each, 30),
    mk("งวดดาวน์ที่ 2 (เงินดาวน์งวดที่2)", each, 60),
    mk("งวดดาวน์ที่ 3 (เงินดาวน์งวดที่3)", each, 90),
    mk("งวดดาวน์ที่ 4 (เงินดาวน์งวดที่4)", each, 120),
    mk("งวดดาวน์ที่ 5 (เงินดาวน์งวดที่5)", each, 150),
    mk("เงินโอน (โอน)", transfer, 180),
  ];
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      ...freshState(),
      user: "admin",
      selectedProjectId: "all",

      setSelectedProject: (id) => set({ selectedProjectId: id }),

      addProspect: (input) => {
        const existing = get().customers.find(
          (c) => c.phone === input.phone && c.projectId === input.projectId,
        );
        if (existing) {
          set((s) => ({
            customers: s.customers.map((c) =>
              c.id === existing.id ? { ...c, visitCount: c.visitCount + 1 } : c,
            ),
            activities: [
              {
                id: uid("a"),
                customerId: existing.id,
                type: input.source === "call" ? "call" : "walk-in",
                title: "เข้าชมอีกครั้ง (Re-visit)",
                date: new Date().toISOString(),
                by: get().user,
              },
              ...s.activities,
            ],
          }));
          return { id: existing.id, revisit: true };
        }
        const id = uid("c");
        const cust: Customer = {
          id,
          name: input.name,
          phone: input.phone,
          source: input.source,
          sourceMedia: input.sourceMedia,
          grade: null,
          projectId: input.projectId,
          visitCount: 1,
          isCustomer: false,
          note: input.note,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({
          customers: [cust, ...s.customers],
          activities: [
            {
              id: uid("a"),
              customerId: id,
              type: input.source === "call" ? "call" : "walk-in",
              title:
                input.source === "call"
                  ? "โทรสอบถามโครงการ"
                  : input.source === "register"
                    ? "ลงทะเบียนผ่านเว็บไซต์"
                    : "เข้าชมโครงการ (Walk in)",
              date: new Date().toISOString(),
              by: get().user,
            },
            ...s.activities,
          ],
        }));
        return { id, revisit: false };
      },

      setGrade: (customerId, grade, note) =>
        set((s) => ({
          customers: s.customers.map((c) =>
            c.id === customerId ? { ...c, grade, note: note ?? c.note } : c,
          ),
        })),

      saveQuestionnaire: (customerId, answers) =>
        set((s) => ({
          customers: s.customers.map((c) =>
            c.id === customerId ? { ...c, questionnaire: answers } : c,
          ),
          activities: [
            {
              id: uid("a"),
              customerId,
              type: "questionnaire",
              title: "ทำแบบสอบถาม",
              date: new Date().toISOString(),
              by: get().user,
            },
            ...s.activities,
          ],
        })),

      addActivity: (input) =>
        set((s) => ({
          activities: [
            {
              id: uid("a"),
              customerId: input.customerId,
              type: input.type,
              title: input.title,
              detail: input.detail,
              dueDate: input.dueDate,
              done: input.dueDate ? false : undefined,
              date: new Date().toISOString(),
              by: get().user,
            },
            ...s.activities,
          ],
        })),

      toggleActivityDone: (id) =>
        set((s) => ({
          activities: s.activities.map((a) =>
            a.id === id ? { ...a, done: !a.done } : a,
          ),
        })),

      createQuotation: (input) => {
        const unit = get().units.find((u) => u.id === input.unitId)!;
        const id = uid("q");
        const seq = get().quotations.length + 1;
        const net = unit.price - input.discount;
        const quote: Quotation = {
          id,
          number: `Q-T-${String(seq).padStart(5, "0")}`,
          unitId: input.unitId,
          customerId: input.customerId,
          projectId: unit.projectId,
          price: unit.price,
          discount: input.discount,
          addons: input.addons,
          booking: 10000,
          contract: 20000,
          installments: 5,
          installmentEach: Math.round(net * 0.05 / 5),
          promotions: input.promotions,
          status: input.needApproval ? "pending" : "approved",
          createdAt: new Date().toISOString(),
          expireAt: (() => {
            const d = new Date();
            d.setDate(d.getDate() + 30);
            return d.toISOString();
          })(),
          by: get().user,
        };
        set((s) => ({
          quotations: [quote, ...s.quotations],
          activities: [
            {
              id: uid("a"),
              customerId: input.customerId,
              type: "quotation",
              title: `ออกใบเสนอราคา ${quote.number} ยูนิต ${unit.code}`,
              date: new Date().toISOString(),
              by: get().user,
            },
            ...s.activities,
          ],
        }));
        return id;
      },

      approveQuotation: (id) =>
        set((s) => ({
          quotations: s.quotations.map((q) =>
            q.id === id ? { ...q, status: "approved" } : q,
          ),
        })),

      bookUnit: ({ unitId, customerId, discount }) => {
        const unit = get().units.find((u) => u.id === unitId)!;
        const net = unit.price - discount;
        const contractDate = new Date();
        const deal: UnitDeal = {
          unitId,
          customerId,
          contractValue: net,
          discount,
          schedule: buildSchedule(net, contractDate),
          contractDate: contractDate.toISOString(),
        };
        set((s) => ({
          units: s.units.map((u) =>
            u.id === unitId
              ? { ...u, status: "reserved", customerId, bookedAt: contractDate.toISOString() }
              : u,
          ),
          customers: s.customers.map((c) =>
            c.id === customerId ? { ...c, isCustomer: true, unitId } : c,
          ),
          deals: [...s.deals.filter((d) => d.unitId !== unitId), deal],
          activities: [
            {
              id: uid("a"),
              customerId,
              type: "booking",
              title: `จองยูนิต ${unit.code} โครงการ`,
              date: contractDate.toISOString(),
              by: get().user,
            },
            ...s.activities,
          ],
        }));
      },

      receivePayment: ({ unitId, itemIds, method }) => {
        const seq = get().receiptSeq + 1;
        const receiptNo = `R-BC-${String(seq).padStart(5, "0")}`;
        const now = new Date().toISOString();
        let unitCustomer = "";
        set((s) => {
          const deals = s.deals.map((d) => {
            if (d.unitId !== unitId) return d;
            unitCustomer = d.customerId;
            return {
              ...d,
              schedule: d.schedule.map((it) =>
                itemIds.includes(it.id)
                  ? { ...it, paid: true, paidDate: now, receiptNo, method }
                  : it,
              ),
            };
          });
          const deal = deals.find((d) => d.unitId === unitId);
          const newStatus = deal ? statusFromSchedule(deal.schedule) : "available";
          return {
            deals,
            receiptSeq: seq,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return STATUS_RANK[newStatus] > STATUS_RANK[u.status]
                ? { ...u, status: newStatus }
                : u;
            }),
            activities: [
              {
                id: uid("a"),
                customerId: unitCustomer,
                type: "payment" as ActivityType,
                title: `รับชำระเงิน ใบเสร็จ ${receiptNo}`,
                date: now,
                by: s.user,
              },
              ...s.activities,
            ],
          };
        });
        return receiptNo;
      },

      setUnitStatus: (unitId, status) =>
        set((s) => ({
          units: s.units.map((u) => (u.id === unitId ? { ...u, status } : u)),
        })),

      cancelUnit: (unitId) =>
        set((s) => ({
          units: s.units.map((u) =>
            u.id === unitId
              ? { ...u, status: "available", customerId: undefined, bookedAt: undefined }
              : u,
          ),
          deals: s.deals.filter((d) => d.unitId !== unitId),
        })),

      reset: () => set({ ...freshState(), selectedProjectId: "all" }),
    }),
    {
      name: "ploy-crm-store",
      version: 4,
      skipHydration: true,
      migrate: () => ({ ...freshState(), user: "admin", selectedProjectId: "all" }) as never,
    },
  ),
);
