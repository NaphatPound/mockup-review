// ────────────────────────────────────────────────────────────────────────────
// Domain types for the PLOY real-estate CRM clone (frontend mock).
// ────────────────────────────────────────────────────────────────────────────

export type UnitStatus =
  | "available" // ว่าง
  | "reserved" // จอง
  | "contract" // ทำสัญญา
  | "downpayment" // ผ่อนดาวน์
  | "waiting" // รอโอน
  | "transferred"; // โอนแล้ว

export type CustomerSource = "walk-in" | "call" | "register";

export type Grade = "A" | "B" | "C" | "D" | "F" | null;

export type ActivityType =
  | "call"
  | "meeting"
  | "sms"
  | "email"
  | "walk-in"
  | "questionnaire"
  | "transfer"
  | "booking"
  | "contract"
  | "quotation"
  | "payment"
  | "note";

export type PayMethod = "cash" | "transfer" | "credit" | "cheque";

export interface Project {
  id: string;
  name: string;
  company: string;
  category: string; // ประเภทโครงการ
  cover: string; // gradient class for the hero
}

export interface Unit {
  id: string;
  code: string;
  projectId: string;
  houseType: string; // แบบบ้าน
  zone: string; // ผัง
  status: UnitStatus;
  price: number; // ราคาขาย
  usableArea: number; // พื้นที่ใช้สอย (ตร.ม.)
  landArea: number; // ที่ดิน (ตร.ว.)
  row: number; // site-plan grid row
  col: number; // site-plan grid col
  customerId?: string;
  bookedAt?: string;
  // construction progress: percent complete per QC stage (QC1..QC9)
  construction: number[];
  constructionStart: string;
  // mortgage tracking
  mortgage?: MortgageInfo;
  views: number; // hot unit metric
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  source: CustomerSource;
  sourceMedia: string; // รู้จักโครงการจาก
  grade: Grade;
  projectId: string;
  visitCount: number;
  isCustomer: boolean; // converted to buyer
  unitId?: string;
  createdAt: string;
  note?: string;
  questionnaire?: Record<string, string[]>;
}

export interface Activity {
  id: string;
  customerId: string;
  type: ActivityType;
  title: string;
  detail?: string;
  date: string; // ISO date-time
  by: string;
  dueDate?: string;
  done?: boolean;
}

export interface DownPlanRow {
  label: string;
  amount: number;
}

export interface Quotation {
  id: string;
  number: string;
  unitId: string;
  customerId: string;
  projectId: string;
  price: number;
  discount: number;
  addons: number;
  booking: number;
  contract: number;
  installments: number; // จำนวนงวด
  installmentEach: number;
  promotions: string[];
  status: "draft" | "pending" | "approved";
  createdAt: string;
  expireAt: string;
  by: string;
}

export interface PaymentItem {
  id: string;
  label: string;
  dueDate: string;
  amount: number;
  paid: boolean;
  paidDate?: string;
  receiptNo?: string;
  method?: PayMethod;
  kind: "schedule" | "other";
}

export interface UnitDeal {
  unitId: string;
  customerId: string;
  contractValue: number;
  discount: number;
  schedule: PaymentItem[];
  contractDate: string;
}

export interface MortgageBank {
  bank: string;
  status: "before" | "submitted" | "result" | "selected" | "cancelled";
  requestAmount: number;
  approvedAmount: number;
}

export interface MortgageInfo {
  borrower: string;
  phone: string;
  grade: Grade;
  banks: MortgageBank[];
}

export const UNIT_STATUS_META: Record<
  UnitStatus,
  { th: string; color: string; key: UnitStatus }
> = {
  available: { th: "ว่าง", color: "#64748B", key: "available" },
  reserved: { th: "จอง", color: "#22C55E", key: "reserved" },
  contract: { th: "ทำสัญญา", color: "#F59E0B", key: "contract" },
  downpayment: { th: "ผ่อนดาวน์", color: "#EC4899", key: "downpayment" },
  waiting: { th: "รอโอน", color: "#8B5CF6", key: "waiting" },
  transferred: { th: "โอนแล้ว", color: "#3B82F6", key: "transferred" },
};

export const ACTIVITY_META: Record<
  ActivityType,
  { th: string; color: string }
> = {
  call: { th: "โทร", color: "#3B82F6" },
  meeting: { th: "นัดพบ", color: "#8B5CF6" },
  sms: { th: "SMS", color: "#06B6D4" },
  email: { th: "Email", color: "#F59E0B" },
  "walk-in": { th: "Walk in", color: "#22C55E" },
  questionnaire: { th: "สอบถามข้อมูล", color: "#EC4899" },
  transfer: { th: "โอนกรรมสิทธิ์", color: "#3B82F6" },
  booking: { th: "จองยูนิต", color: "#22C55E" },
  contract: { th: "ทำสัญญา", color: "#F59E0B" },
  quotation: { th: "ใบเสนอราคา", color: "#F1556C" },
  payment: { th: "รับชำระเงิน", color: "#10B981" },
  note: { th: "บันทึก", color: "#F59E0B" },
};
