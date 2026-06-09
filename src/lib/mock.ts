import type {
  Activity,
  Customer,
  Grade,
  Project,
  Quotation,
  Unit,
  UnitDeal,
  UnitStatus,
  PaymentItem,
} from "./types";

// Anchor "today" so due-dates / overdue tasks look realistic.
export const NOW = new Date("2026-06-09T09:00:00");

function addDays(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

// deterministic PRNG so SSR and client render identically
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = [
  "วัชราพร",
  "สมหญิง",
  "พลอย",
  "ธนกร",
  "ปวีณา",
  "อนุชา",
  "กิตติ",
  "ศิริพร",
  "ณัฐวุฒิ",
  "มนัสนันท์",
  "ชลธิชา",
  "ภาณุพงศ์",
  "วิภาวี",
  "ธีรภัทร",
  "อรุณี",
  "สุรชัย",
  "นภาพร",
  "วีรพล",
  "จิราภรณ์",
  "ปิยะ",
];
const LAST = [
  "ทองไวย์",
  "ใจดี",
  "บิลค์วัน",
  "ศรีสุข",
  "พงษ์ไพบูลย์",
  "วัฒนกุล",
  "แสนสุข",
  "รุ่งเรือง",
  "มั่งมี",
  "เจริญพร",
  "ทรัพย์สิน",
  "อยู่เย็น",
];

const HOUSE_TYPES = [
  "CAMDEN PLUS",
  "บ้านพร้อมสุข",
  "TYPE 1",
  "Family",
  "อยู่เย็น",
  "อยู่สุข",
  "อยู่สบาย",
];

const BANKS = [
  "ธอส.",
  "ธนาคารกสิกรไทย",
  "ไทยพาณิชย์",
  "กรุงเทพ",
  "กรุงไทย",
  "กรุงศรีอยุธยา",
];

export const PROMOTIONS = [
  "ฟรี หลังคาออปชั่น 4,000 บาท",
  "ฟรี เสาเข็ม 3 ต้น สำหรับต่อเติม 4,000 บาท",
  "ฟรี ประตูอัตโนมัติ 4,000 บาท",
  "ฟรี Air Carrier 12,000 BTU 1 เครื่อง",
  "ส่วนลด พิเศษ 50,000 บาท",
  "ฟรี ปั๊มน้ำ + ถังเก็บน้ำ 5,000 บาท",
  "ฟรี ค่าส่วนกลาง 1 ปี 5,000 บาท",
];

const MEDIA_SOURCES = [
  "Facebook",
  "Website",
  "Google",
  "Line",
  "ป้าย",
  "แนะนำ",
  "Billboard",
  "SMS",
  "Register",
];

const COVERS = [
  "from-rose-400 to-pink-600",
  "from-sky-400 to-indigo-600",
  "from-emerald-400 to-teal-600",
  "from-amber-400 to-orange-600",
  "from-violet-400 to-fuchsia-600",
  "from-cyan-400 to-blue-600",
  "from-lime-400 to-green-600",
];

export const PROJECTS: Project[] = [
  { id: "p1", name: "BUILK HAPPY HOUSE", company: "บริษัท พลอย ดีเวลลอปเม้นท์ จำกัด", category: "บ้านเดี่ยว", cover: COVERS[0] },
  { id: "p2", name: "BUILK ONE RESIDENCE", company: "บริษัท พลอย ดีเวลลอปเม้นท์ จำกัด", category: "บ้านเดี่ยว", cover: COVERS[1] },
  { id: "p3", name: "BUILK ONE สังสร้าง", company: "บริษัท เปี่ยมสุข พร็อพเพอร์ตี้ จำกัด", category: "ทาวน์เฮาส์", cover: COVERS[2] },
  { id: "p4", name: "THE BUILK VILLAGE", company: "บริษัท แลนด์ แอนด์ รีสอร์ท จำกัด", category: "บ้านแฝด", cover: COVERS[3] },
  { id: "p5", name: "THE SUN VILLE", company: "บริษัท ไอริส กรุ๊ป จำกัด", category: "บ้านเดี่ยว", cover: COVERS[4] },
  { id: "p6", name: "THE VILLAGE", company: "บริษัท อาดารากรุ๊ป จำกัด", category: "คอนโดมิเนียม", cover: COVERS[5] },
  { id: "p7", name: "แสนปิติ", company: "บริษัท ประชาสุข พร็อพเพอร์ตี้ จำกัด", category: "ทาวน์เฮาส์", cover: COVERS[6] },
];

const STATUS_POOL: UnitStatus[] = [
  "available",
  "available",
  "available",
  "available",
  "available",
  "reserved",
  "contract",
  "downpayment",
  "waiting",
  "transferred",
  "transferred",
];

function makeSchedule(
  rng: () => number,
  status: UnitStatus,
  price: number,
  discount: number,
  contractDate: Date,
): PaymentItem[] {
  const booking = 10000;
  const contract = 20000;
  const net = price - discount;
  const downTotal = Math.round(net * 0.05);
  const installCount = 5;
  const each = Math.round(downTotal / installCount);
  const transfer = net - booking - contract - each * installCount;

  const order: UnitStatus[] = [
    "reserved",
    "contract",
    "downpayment",
    "waiting",
    "transferred",
  ];
  const rank = order.indexOf(status);

  const items: PaymentItem[] = [];
  const push = (
    label: string,
    amount: number,
    dueOffset: number,
    paidWhenRank: number,
    receiptSeq: number,
  ) => {
    const paid = rank >= paidWhenRank;
    items.push({
      id: `${label}-${receiptSeq}-${Math.floor(rng() * 1e6)}`,
      label,
      amount,
      dueDate: addDays(contractDate, dueOffset),
      paid,
      paidDate: paid ? addDays(contractDate, dueOffset - 2) : undefined,
      receiptNo: paid ? `R-BK0${receiptSeq}-0000${receiptSeq}` : undefined,
      method: paid ? (["cash", "transfer", "credit"] as const)[Math.floor(rng() * 3)] : undefined,
      kind: "schedule",
    });
  };

  push("เงินจอง (จอง)", booking, -7, 0, 1);
  push("เงินทำสัญญา (สัญญา)", contract, 0, 1, 2);
  for (let i = 1; i <= installCount; i++) {
    const paidRank = status === "downpayment" ? (i <= 3 ? 2 : 99) : 2;
    push(`งวดดาวน์ที่ ${i} (เงินดาวน์งวดที่${i})`, each, 30 * i, paidRank, 2 + i);
  }
  push("เงินโอน (โอน)", transfer, 180, 4, 8);

  // other charge
  items.push({
    id: `other-${Math.floor(rng() * 1e6)}`,
    label: "ค่าใช้จ่ายอื่นๆ (ค่าออกแบบบ้าน)",
    amount: 10000,
    dueDate: addDays(contractDate, 180),
    paid: rank >= 4,
    paidDate: rank >= 4 ? addDays(contractDate, 178) : undefined,
    kind: "other",
  });

  return items;
}

interface SeedResult {
  units: Unit[];
  customers: Customer[];
  activities: Activity[];
  quotations: Quotation[];
  deals: UnitDeal[];
}

function seed(): SeedResult {
  const units: Unit[] = [];
  const customers: Customer[] = [];
  const activities: Activity[] = [];
  const quotations: Quotation[] = [];
  const deals: UnitDeal[] = [];

  let custSeq = 0;
  let actSeq = 0;
  let quoteSeq = 0;

  PROJECTS.forEach((project, pIdx) => {
    const rng = mulberry32(1000 + pIdx * 97);
    const cols = 8;
    const rows = 6;
    const prefix = ["E", "A", "PA03", "D", "B", "C", "T"][pIdx] ?? "U";

    let n = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        n++;
        const status = STATUS_POOL[Math.floor(rng() * STATUS_POOL.length)];
        const houseType = HOUSE_TYPES[Math.floor(rng() * HOUSE_TYPES.length)];
        const basePrice = 2_000_000 + Math.floor(rng() * 18) * 250_000;
        const usable = 100 + Math.floor(rng() * 12) * 5;
        const land = 18 + Math.floor(rng() * 30);
        const code =
          pIdx === 2
            ? `PA03-0${String(n).padStart(2, "0")}-CP`
            : `${prefix}${String(n).padStart(3, "0")}`;

        const unit: Unit = {
          id: `${project.id}-u${n}`,
          code,
          projectId: project.id,
          houseType,
          zone: ["A", "B", "C", "D"][Math.floor(rng() * 4)],
          status,
          price: basePrice,
          usableArea: usable,
          landArea: land,
          row: r,
          col: c,
          construction: Array.from({ length: 9 }, (_, qc) => {
            if (status === "available") return 0;
            const target = ["contract", "downpayment"].includes(status)
              ? 4
              : status === "waiting"
                ? 7
                : status === "transferred"
                  ? 9
                  : 1;
            return qc < target ? 100 : qc === target ? Math.floor(rng() * 90) : 0;
          }),
          constructionStart: addDays(NOW, -200 - Math.floor(rng() * 200)),
          views: Math.floor(rng() * 5),
        };

        // Sold units get a buyer + deal + quotation + activities
        if (status !== "available") {
          custSeq++;
          const cust: Customer = {
            id: `c${custSeq}`,
            name: `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`,
            phone: `09${Math.floor(rng() * 90000000 + 10000000)}`,
            email: undefined,
            source: (["walk-in", "call", "register"] as const)[Math.floor(rng() * 3)],
            sourceMedia: MEDIA_SOURCES[Math.floor(rng() * MEDIA_SOURCES.length)],
            grade: (["A", "B", "C"] as Grade[])[Math.floor(rng() * 3)],
            projectId: project.id,
            visitCount: 1 + Math.floor(rng() * 3),
            isCustomer: true,
            unitId: unit.id,
            createdAt: addDays(NOW, -120 - Math.floor(rng() * 120)),
          };
          customers.push(cust);
          unit.customerId = cust.id;
          unit.bookedAt = addDays(NOW, -90 - Math.floor(rng() * 90));

          const discount = Math.floor(rng() * 4) * 50000;
          const contractDate = new Date(unit.bookedAt);
          const schedule = makeSchedule(rng, status, basePrice, discount, contractDate);
          deals.push({
            unitId: unit.id,
            customerId: cust.id,
            contractValue: basePrice - discount,
            discount,
            schedule,
            contractDate: contractDate.toISOString(),
          });

          quoteSeq++;
          quotations.push({
            id: `q${quoteSeq}`,
            number: `Q-T-${String(quoteSeq).padStart(5, "0")}`,
            unitId: unit.id,
            customerId: cust.id,
            projectId: project.id,
            price: basePrice,
            discount,
            addons: Math.floor(rng() * 3) * 12000,
            booking: 10000,
            contract: 20000,
            installments: 5,
            installmentEach: Math.round((basePrice - discount) * 0.05 / 5),
            promotions: PROMOTIONS.slice(0, 2 + Math.floor(rng() * 3)),
            status: "approved",
            createdAt: unit.bookedAt,
            expireAt: addDays(new Date(unit.bookedAt), 30),
            by: "admin",
          });

          // activity timeline
          const acts: [string, Activity["type"], number][] = [
            ["จองยูนิต " + unit.code, "booking", -88],
            ["ทำสัญญา " + unit.code, "contract", -80],
            ["รับเงินค่างวด ยูนิต " + unit.code, "payment", -40],
            ["โทรติดตามครั้งที่ 1", "call", -20],
          ];
          acts.forEach(([title, type, off]) => {
            actSeq++;
            activities.push({
              id: `a${actSeq}`,
              customerId: cust.id,
              type,
              title,
              detail: type === "call" ? "นัดติดตามอีกครั้งวันพรุ่งนี้" : undefined,
              date: addDays(NOW, off),
              by: "admin",
            });
          });

          // mortgage for some down/waiting/transferred
          if (["downpayment", "waiting", "transferred"].includes(status)) {
            const approved = Math.floor((basePrice - discount) * (0.7 + rng() * 0.3));
            unit.mortgage = {
              borrower: cust.name,
              phone: cust.phone,
              grade: cust.grade,
              banks: BANKS.slice(0, 2 + Math.floor(rng() * 2)).map((bank, bi) => ({
                bank,
                status: (["selected", "result", "submitted", "before"] as const)[
                  Math.min(bi, 3)
                ],
                requestAmount: basePrice - discount,
                approvedAmount: bi === 0 ? approved : 0,
              })),
            };
          }
        }
        units.push(unit);
      }
    }

    // a few pure prospects (ผู้สนใจ) without a unit
    const prospectCount = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < prospectCount; i++) {
      custSeq++;
      const grade = (["A", "B", "C", "D", "F", null] as Grade[])[Math.floor(rng() * 6)];
      const cust: Customer = {
        id: `c${custSeq}`,
        name: `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`,
        phone: `08${Math.floor(rng() * 90000000 + 10000000)}`,
        source: (["walk-in", "call", "register"] as const)[Math.floor(rng() * 3)],
        sourceMedia: MEDIA_SOURCES[Math.floor(rng() * MEDIA_SOURCES.length)],
        grade,
        projectId: project.id,
        visitCount: 1 + Math.floor(rng() * 2),
        isCustomer: false,
        createdAt: addDays(NOW, -Math.floor(rng() * 30)),
      };
      customers.push(cust);
      actSeq++;
      activities.push({
        id: `a${actSeq}`,
        customerId: cust.id,
        type: cust.source === "call" ? "call" : "walk-in",
        title: cust.source === "call" ? "โทรสอบถามโครงการ" : "เข้าชมโครงการ",
        date: cust.createdAt,
        by: "admin",
      });
      // future follow-up task
      if (i % 2 === 0) {
        actSeq++;
        activities.push({
          id: `a${actSeq}`,
          customerId: cust.id,
          type: "call",
          title: "นัดติดตามลูกค้า",
          detail: "โทรนำเสนอโปรโมชั่นใหม่",
          date: cust.createdAt,
          dueDate: addDays(NOW, -3 + i),
          by: "admin",
          done: false,
        });
      }
    }
  });

  // a few standalone pending quotations that are about to expire (for งานเซลล์)
  const expiringSeed = mulberry32(424242);
  const soldUnits = units.filter((u) => u.status !== "available");
  for (let i = 0; i < 6; i++) {
    const u = soldUnits[Math.floor(expiringSeed() * soldUnits.length)];
    if (!u || !u.customerId) continue;
    quoteSeq++;
    quotations.push({
      id: `q${quoteSeq}`,
      number: `Q-T-${String(quoteSeq).padStart(5, "0")}`,
      unitId: u.id,
      customerId: u.customerId,
      projectId: u.projectId,
      price: u.price,
      discount: 0,
      addons: 0,
      booking: 10000,
      contract: 20000,
      installments: 5,
      installmentEach: Math.round(u.price * 0.05 / 5),
      promotions: PROMOTIONS.slice(0, 2),
      status: "pending",
      createdAt: addDays(NOW, -28 + i),
      expireAt: addDays(NOW, -2 + i),
      by: "admin",
    });
  }

  return { units, customers, activities, quotations, deals };
}

export const SEED = seed();

// Aggregated questionnaire result for the marketing report (matches the spec deck).
export const QUESTIONNAIRE_REPORT = {
  question: "รู้จักโครงการจาก",
  total: 61,
  rows: [
    { label: "Facebook", count: 10 },
    { label: "Website", count: 4 },
    { label: "Google", count: 6 },
    { label: "Line", count: 1 },
    { label: "ป้าย", count: 29 },
    { label: "แนะนำ", count: 6 },
    { label: "Billboard", count: 5 },
    { label: "SMS", count: 0 },
    { label: "Register", count: 13 },
    { label: "อื่นๆ", count: 0 },
  ],
};

export const QUESTIONNAIRE_DEF = [
  {
    q: "รู้จักโครงการจาก",
    multi: true,
    options: ["แผ่นพับ", "บิลบอร์ด", "ป้ายหน้าโครงการ", "เว็บไซต์หลัก", "Facebook", "อื่นๆ"],
  },
  {
    q: "งบประมาณในการซื้อ",
    multi: false,
    options: ["ต่ำกว่า 2 ล้าน", "2-3 ล้าน", "3-5 ล้าน", "มากกว่า 5 ล้าน"],
  },
  {
    q: "วัตถุประสงค์ในการซื้อ",
    multi: false,
    options: ["อยู่อาศัยเอง", "ลงทุน/ปล่อยเช่า", "ซื้อให้บุตรหลาน"],
  },
  {
    q: "รูปแบบบ้านที่สนใจ",
    multi: true,
    options: ["บ้านเดี่ยว", "บ้านแฝด", "ทาวน์เฮาส์", "คอนโดมิเนียม"],
  },
];

// Sales / Target figures for reports.
export const SALES_TARGET = {
  presale: {
    target: [7, 7, 7, 7, 7, 8, 4, 4, 4, 4, 4, 4],
    sold: [13, 10, 10, 3, 5, 4, 6, 2, 3, 4, 2, 1],
    cancel: [2, 6, 8, 4, 1, 0, 1, 0, 0, 0, 0, 0],
  },
  transfer: {
    target: [11, 8, 8, 8, 8, 8, 8, 8, 8, 4, 5, 5],
    actual: [10, 11, 12, 3, 5, 4, 3, 2, 4, 3, 2, 1],
  },
};

export const MONTHS_EN = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];
