import type { Comment, CommentPriority } from "./types";
import { PRIORITY_RANK } from "./types";

/* ── shared ordering ─────────────────────────────────────────────────────── */

function sortComments(comments: readonly Comment[]): Comment[] {
  return [...comments].sort((a, b) => {
    if (a.page !== b.page) return a.page < b.page ? -1 : 1;
    if (a.priority !== b.priority) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    return a.seq - b.seq;
  });
}

function groupByPage(comments: readonly Comment[]): Map<string, Comment[]> {
  const groups = new Map<string, Comment[]>();
  for (const c of comments) {
    const bucket = groups.get(c.page);
    if (bucket) bucket.push(c);
    else groups.set(c.page, [c]);
  }
  return groups;
}

function countBy<K extends string>(comments: readonly Comment[], key: (c: Comment) => K): Record<K, number> {
  return comments.reduce(
    (acc, c) => {
      const k = key(c);
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    },
    {} as Record<K, number>,
  );
}

const cid = (c: Comment) => `C${String(c.seq).padStart(3, "0")}`;
const PRIO_CODE: Record<CommentPriority, string> = { high: "P1", medium: "P2", low: "P3" };

/* ── prompt serialization (pipe-delimited, dense, AI-friendly) ───────────── */

export function serializeForPrompt(comments: readonly Comment[]): string {
  const sorted = sortComments(comments);
  const lines = ["FIELDS: id | page | element | selector | role | category | priority | status | ts | text"];
  for (const c of sorted) {
    const safe = (s: string) => (s || "").replace(/\s*\|\s*/g, " / ").replace(/\r?\n/g, " / ").trim();
    lines.push(
      [
        cid(c),
        c.page,
        safe(c.anchor.label),
        c.anchor.selector || "-",
        c.role,
        c.category,
        PRIO_CODE[c.priority],
        c.status,
        c.createdAt.slice(0, 16).replace("T", " "),
        safe(c.text) +
          (c.image ? " [แนบภาพหน้าจอ]" : "") +
          (c.video
            ? ` [วิดีโอบันทึกหน้าจอ${c.video.hasAudio ? "+เสียง" : ""} ${Math.round(c.video.durationMs / 1000)}s]`
            : "") +
          (c.refs && c.refs.length ? ` [อ้างอิง: ${c.refs.map((r) => r.label).join(", ")}]` : ""),
      ].join(" | "),
    );
  }
  return lines.join("\n");
}

/* ── A) Markdown — implementation brief for an AI coding agent ───────────── */

export function buildMarkdown(comments: readonly Comment[]): string {
  const sorted = sortComments(comments);
  const groups = groupByPage(sorted);
  const total = sorted.length;
  const open = sorted.filter((c) => c.status === "open").length;
  const byPriority = countBy(sorted, (c) => c.priority);

  const out: string[] = [];
  out.push("# Review Comments — Implementation Brief");
  out.push("");
  out.push(
    "You are an AI coding agent. Implement each review comment below as a concrete code change in this " +
      "repository. Work page by page; within a page address **high** priority items first. Each item identifies " +
      "the target element via its label and CSS selector on the given route — use these to locate the exact UI. " +
      "Treat every unchecked checkbox as an open task: make the change, verify it, then tick the box. Preserve " +
      "existing behavior and styling unless the comment asks otherwise. Thai UI copy must be kept verbatim.",
  );
  out.push("");
  out.push(
    `**Summary:** ${total} comment${total === 1 ? "" : "s"} · ${open} open · ${total - open} resolved · ` +
      `priority ${byPriority.high ?? 0} high / ${byPriority.medium ?? 0} medium / ${byPriority.low ?? 0} low · ` +
      `${groups.size} page${groups.size === 1 ? "" : "s"}`,
  );
  out.push("");

  if (total === 0) {
    out.push("> No comments to implement.");
    return out.join("\n");
  }

  for (const [page, items] of groups) {
    out.push(`## \`${page}\``);
    out.push("");
    for (const c of items) {
      const box = c.status === "resolved" ? "x" : " ";
      out.push(`- [${box}] **${c.anchor.label}** — \`${c.anchor.selector}\``);
      out.push(`  - **${c.priority.toUpperCase()}** · ${c.category} · ${c.role} · _${c.status}_`);
      if (c.text) for (const t of c.text.split(/\r?\n/)) out.push(`  - > ${t}`);
      if (c.image) out.push("  - 🖼️ แนบภาพหน้าจอ (ดูในไฟล์ HTML summary หรือในแอป)");
      if (c.video)
        out.push(
          `  - 🎥 วิดีโอบันทึกหน้าจอ${c.video.hasAudio ? " + เสียง" : ""} (${Math.round(
            c.video.durationMs / 1000,
          )} วินาที — เปิดในแอป)`,
        );
      if (c.refs && c.refs.length)
        out.push(`  - องค์ประกอบที่อ้างอิง: ${c.refs.map((r) => `\`${r.label}\``).join(", ")}`);
      if (c.analysis) out.push("  - 🤖 มีผลวิเคราะห์ AI บันทึกไว้ (ดูในแอป)");
      out.push(`  - <sub>${c.author} · ${c.createdAt.slice(0, 16).replace("T", " ")} · ${cid(c)}</sub>`);
    }
    out.push("");
  }
  return out.join("\n");
}

/* ── B) Standalone HTML summary page ─────────────────────────────────────── */

const BRAND = "#F1556C";
const PRIORITY_COLORS: Record<CommentPriority, string> = {
  high: "#EF4444",
  medium: "#F59E0B",
  low: "#22C55E",
};
const ROLE_COLORS: Record<string, string> = {
  CEO: "#7C3AED",
  PO: "#F1556C",
  BA: "#0EA5E9",
  SA: "#10B981",
};

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildHtml(comments: readonly Comment[]): string {
  const sorted = sortComments(comments);
  const groups = groupByPage(sorted);
  const total = sorted.length;
  const byStatus = countBy(sorted, (c) => c.status);
  const byPriority = countBy(sorted, (c) => c.priority);
  const byRole = countBy(sorted, (c) => c.role);
  const generatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");

  const card = (label: string, value: number | string, accent?: string) =>
    `<div class="card"><div class="cv"${accent ? ` style="color:${accent}"` : ""}>${esc(value)}</div><div class="cl">${esc(label)}</div></div>`;

  const badge = (text: string, color: string) =>
    `<span class="badge" style="background:${color}1A;color:${color};border:1px solid ${color}55">${esc(text)}</span>`;

  const pages = [...groups.entries()]
    .map(([page, items]) => {
      const rows = items
        .map(
          (c) => `<tr>
        <td><div class="el">${esc(c.anchor.label)}</div><code class="sel">${esc(c.anchor.selector)}</code></td>
        <td>${badge(c.priority, PRIORITY_COLORS[c.priority])}</td>
        <td>${badge(c.role, ROLE_COLORS[c.role] || "#64748B")}</td>
        <td>${esc(c.category)}</td>
        <td><span class="badge badge-${c.status}">${esc(c.status)}</span></td>
        <td><div class="txt">${esc(c.text)}</div>${
          typeof c.image === "string" &&
          /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(c.image)
            ? `<img src="${esc(c.image)}" alt="screenshot" style="display:block;margin-top:8px;max-width:320px;width:100%;border:1px solid #e7e9ee;border-radius:8px"/>`
            : ""
        }${
          c.video
            ? `<div style="margin-top:8px;font-size:12px;color:#6b7280">🎥 วิดีโอบันทึกหน้าจอ${
                c.video.hasAudio ? " + เสียง" : ""
              } (${Math.round(c.video.durationMs / 1000)}s)${
                c.refs && c.refs.length
                  ? ` · อ้างอิง: ${esc(c.refs.map((r) => r.label).join(", "))}`
                  : ""
              }</div>`
            : ""
        }${
          c.analysis
            ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-size:12px;color:#10B981">🤖 ผลวิเคราะห์ AI (บันทึกไว้)</summary><pre style="white-space:pre-wrap;font-size:12px;background:#f6f7f9;border-radius:8px;padding:10px;margin-top:6px">${esc(c.analysis)}</pre></details>`
            : ""
        }<div class="meta">${esc(c.author)} · ${esc(c.createdAt.slice(0, 16).replace("T", " "))} · #${c.seq}</div></td>
      </tr>`,
        )
        .join("");
      return `<section class="grp"><h2 class="pt">${esc(page)} <span class="pc">${items.length}</span></h2>
      <table><thead><tr><th>Element</th><th>Priority</th><th>Role</th><th>Category</th><th>Status</th><th>Comment</th></tr></thead>
      <tbody>${rows}</tbody></table></section>`;
    })
    .join("");

  return `<!doctype html><html lang="th"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>สรุปคอมเมนต์รีวิว · PLOY</title>
<style>
 :root{--brand:${BRAND}}*{box-sizing:border-box}
 html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 body{margin:0;font-family:-apple-system,"Segoe UI",Roboto,"Noto Sans Thai",sans-serif;color:#1f2430;background:#f6f7f9;line-height:1.5}
 .wrap{max-width:1100px;margin:0 auto;padding:32px 24px 64px}
 header.a{background:linear-gradient(135deg,var(--brand),#ff7e8d);color:#fff;border-radius:16px;padding:28px 32px;box-shadow:0 8px 24px rgba(241,85,108,.25)}
 header.a h1{margin:0 0 6px;font-size:24px}header.a p{margin:0;opacity:.9;font-size:14px}
 .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px;margin:22px 0}
 .card{background:#fff;border:1px solid #e7e9ee;border-radius:12px;padding:16px;text-align:center}
 .cv{font-size:26px;font-weight:700;line-height:1}.cl{margin-top:6px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#6b7280}
 .st{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#6b7280;margin:26px 0 10px}
 .grp{background:#fff;border:1px solid #e7e9ee;border-radius:12px;margin:14px 0;overflow:hidden}
 .pt{margin:0;padding:14px 18px;font-size:14px;font-family:ui-monospace,Menlo,monospace;background:#fbfbfc;border-bottom:1px solid #eef0f3;display:flex;align-items:center;gap:10px}
 .pc{background:var(--brand);color:#fff;font-size:11px;font-weight:700;border-radius:999px;padding:2px 9px;font-family:sans-serif}
 table{width:100%;border-collapse:collapse;font-size:13px}
 thead th{text-align:left;padding:10px 14px;font-size:11px;text-transform:uppercase;color:#8a9099;border-bottom:1px solid #eef0f3;background:#fcfcfd}
 tbody td{padding:12px 14px;border-bottom:1px solid #f1f2f5;vertical-align:top}tbody tr:last-child td{border-bottom:none}
 .el{font-weight:600}.sel{display:inline-block;margin-top:4px;font-size:11px;color:#6b7280;background:#f3f4f6;border-radius:5px;padding:1px 6px}
 .txt{white-space:pre-wrap}.meta{margin-top:6px;font-size:11px;color:#9aa0a8}
 .badge{display:inline-block;font-size:11px;font-weight:600;border-radius:999px;padding:2px 10px;text-transform:capitalize;white-space:nowrap}
 .badge-open{background:#FEF0E7;color:#C2410C;border:1px solid #F9C9A8}.badge-resolved{background:#E7F7EF;color:#0E7A52;border:1px solid #A8E2C7}
 footer{margin-top:28px;text-align:center;font-size:12px;color:#9aa0a8}
 @media print{body{background:#fff}.wrap{padding:0;max-width:none}.grp,.card,header.a{box-shadow:none}}
</style></head><body><div class="wrap">
 <header class="a"><h1>สรุปคอมเมนต์รีวิว (Review Comments Summary)</h1>
 <p>${esc(total)} คอมเมนต์ · ${esc(groups.size)} หน้า · PLOY Real Estate CRM</p></header>
 <div class="st">ภาพรวม</div>
 <div class="cards">${card("ทั้งหมด", total)}${card("Open", byStatus.open ?? 0, "#C2410C")}${card("Resolved", byStatus.resolved ?? 0, "#0E7A52")}${card("High", byPriority.high ?? 0, PRIORITY_COLORS.high)}${card("Medium", byPriority.medium ?? 0, PRIORITY_COLORS.medium)}${card("Low", byPriority.low ?? 0, PRIORITY_COLORS.low)}</div>
 <div class="st">ตามบทบาท (By role)</div>
 <div class="cards">${card("CEO", byRole.CEO ?? 0, ROLE_COLORS.CEO)}${card("PO", byRole.PO ?? 0, ROLE_COLORS.PO)}${card("BA", byRole.BA ?? 0, ROLE_COLORS.BA)}${card("SA", byRole.SA ?? 0, ROLE_COLORS.SA)}</div>
 <div class="st">คอมเมนต์รายหน้า (By page)</div>
 ${pages || '<section class="grp"><p style="padding:24px;text-align:center;color:#9aa0a8">ยังไม่มีคอมเมนต์</p></section>'}
 <footer>สร้างเมื่อ ${esc(generatedAt)} · ${esc(total)} คอมเมนต์</footer>
</div></body></html>`;
}

/* ── download helper ─────────────────────────────────────────────────────── */

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
