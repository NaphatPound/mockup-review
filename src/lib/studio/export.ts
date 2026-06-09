import type { StudioComment, StudioVersion } from "./store";

const PRIO: Record<string, string> = { high: "สูง", medium: "กลาง", low: "ต่ำ" };

/** Filesystem-safe name (keeps Thai chars). */
export function safeName(s: string): string {
  return (s || "version").replace(/[^\w฀-๿.-]+/g, "_").slice(0, 40) || "version";
}

export function versionFileName(name: string, index: number): string {
  return `versions/${String(index + 1).padStart(2, "0")}-${safeName(name)}.html`;
}

/** REVIEW.md — a brief an AI coding agent can read to apply the edits to real code. */
export function buildBrief(comments: StudioComment[], versions: StudioVersion[]): string {
  const now = new Date().toISOString().slice(0, 16).replace("T", " ");
  const open = comments.filter((c) => c.status === "open");
  const out: string[] = [];

  out.push("# Mockup Studio — Implementation Brief");
  out.push("");
  out.push(`สร้างเมื่อ ${now}`);
  out.push("");
  out.push(
    "> **สำหรับ AI / Dev:** ชุดไฟล์นี้คือ HTML mockup ที่ผ่านการแก้ไข พร้อมคอมเมนต์รีวิวที่เป็นที่มาของการแก้. " +
      "ใช้ HTML เป็น “ดีไซน์เป้าหมาย” แล้วนำการเปลี่ยนแปลงตามคอมเมนต์ด้านล่างไปปรับใน codebase จริง " +
      "(แต่ละคอมเมนต์อ้างอิง element ด้วย CSS selector). แนะนำให้ diff `current.html` กับต้นฉบับเพื่อดึง CSS/markup ที่เปลี่ยนจริง.",
  );
  out.push("");

  out.push("## ไฟล์ในชุดนี้");
  out.push("- `current.html` — mockup ล่าสุด (สิ่งที่แสดงตอนส่งออก)");
  if (versions.length) out.push("- `versions/NN-<ชื่อ>.html` — เวอร์ชันที่บันทึกไว้ (ไล่ดูพัฒนาการได้)");
  out.push("- `REVIEW.md` — ไฟล์นี้");
  out.push("");

  out.push(`## เวอร์ชัน (${versions.length})`);
  if (versions.length === 0) {
    out.push("_ยังไม่มีเวอร์ชันที่บันทึก — มีเฉพาะ current.html_");
  } else {
    out.push("| # | ชื่อ | ไฟล์ | ขนาด | บันทึกเมื่อ |");
    out.push("|---|------|------|------|-----------|");
    versions.forEach((v, i) => {
      out.push(
        `| ${i + 1} | ${v.name} | \`${versionFileName(v.name, i)}\` | ${(v.html.length / 1024).toFixed(0)} KB | ${v.createdAt
          .slice(0, 16)
          .replace("T", " ")} |`,
      );
    });
  }
  out.push("");

  out.push(`## คอมเมนต์รีวิว (${comments.length} · เปิด ${open.length})`);
  if (comments.length === 0) {
    out.push("_ไม่มีคอมเมนต์_");
  } else {
    for (const c of comments) {
      const box = c.status === "resolved" ? "x" : " ";
      out.push(`- [${box}] **${c.label}** — \`${c.selector || "-"}\``);
      for (const line of (c.text || "").split(/\r?\n/)) out.push(`  - ${line}`);
      out.push(`  - _${c.category} · ความสำคัญ ${PRIO[c.priority] ?? c.priority} · ${c.status}_`);
    }
  }
  out.push("");

  out.push("## วิธีใช้ (สำหรับ AI agent)");
  out.push("1. เปิด `current.html` เพื่อดูดีไซน์ที่ต้องการ");
  out.push("2. สำหรับแต่ละคอมเมนต์ที่ยังเปิดอยู่ ให้หา element จาก selector/label แล้วนำการเปลี่ยนแปลงไปใส่ใน component จริง");
  out.push("3. ถ้ามีต้นฉบับ ให้ diff `current.html` กับต้นฉบับเพื่อดึง CSS/HTML ที่เปลี่ยนแบบเป๊ะ ๆ");
  out.push("4. คอมเมนต์ที่ติ๊ก [x] คือปิดงานแล้ว (อาจทำในม็อคอัปแล้ว) — ตรวจว่าใน code จริงทำครบหรือยัง");
  out.push("");

  return out.join("\n");
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
