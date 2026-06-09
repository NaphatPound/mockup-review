import { NextResponse } from "next/server";
import type { Comment } from "@/lib/comments/types";
import { serializeForPrompt } from "@/lib/comments/export";
import {
  SUMMARIZE_SYSTEM,
  SUMMARIZE_USER,
  SPEC_SYSTEM,
  SPEC_USER,
  REPORT_SYSTEM,
  REPORT_USER,
  ANALYZE_SYSTEM,
  ANALYZE_USER,
  AUTOFIX_SYSTEM,
  AUTOFIX_USER,
} from "@/lib/comments/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

const HOST = process.env.OLLAMA_HOST || "https://ollama.com";
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || "gemma4:31b-cloud";

interface Body {
  action: "summarize" | "spec" | "report" | "analyze" | "autofix";
  comments: Comment[];
  model?: string;
  html?: string; // for autofix
}

/** Strip markdown fences / prose so we keep just the HTML document. */
function cleanHtml(s: string): string {
  let t = s.trim();
  const fence = t.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const i = t.search(/<!doctype html|<html[\s>]/i);
  if (i > 0) t = t.slice(i);
  return t.trim();
}

/** Remove heavy <style>/<script>/comments so only the DOM structure is sent. */
function stripForPrompt(html: string): string {
  return (html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\n{2,}/g, "\n");
}

/** Pull a JSON edit-array out of the model response, tolerating fences/prose. */
function extractEdits(text: string): unknown[] | null {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const start = t.indexOf("[");
  const end = t.lastIndexOf("]");
  if (start >= 0 && end > start) {
    try {
      const arr = JSON.parse(t.slice(start, end + 1));
      if (Array.isArray(arr)) return arr;
    } catch {
      /* not valid json */
    }
  }
  return null;
}

function buildAutofixUser(html: string, comments: { selector?: string; label?: string; text: string }[]): string {
  const list =
    comments
      .map((c, i) => `${i + 1}. [${c.selector || "?"}] "${c.label || ""}" — ${c.text}`)
      .join("\n") || "(none)";
  return AUTOFIX_USER.replace("{{COMMENTS}}", list).replace("{{HTML}}", stripForPrompt(html));
}

const PROMPTS = {
  summarize: { system: SUMMARIZE_SYSTEM, user: SUMMARIZE_USER },
  spec: { system: SPEC_SYSTEM, user: SPEC_USER },
  report: { system: REPORT_SYSTEM, user: REPORT_USER },
} as const;

const fmtT = (ms: number) =>
  `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

function buildAnalyzeContent(c: Comment): string {
  const refs = (c.refs ?? []).map((r) => `- [${fmtT(r.t)}] ${r.label}`).join("\n") || "(ไม่มี)";
  // timestamped transcript so the AI can cite [mm:ss]
  const transcript =
    c.transcriptSegments && c.transcriptSegments.length
      ? c.transcriptSegments.map((s) => `[${fmtT(s.t)}] ${s.text}`).join("\n")
      : c.transcript || "(ไม่มีการถอดเสียง)";
  const dur = c.video ? ` (ความยาว ${fmtT(c.video.durationMs)})` : "";
  return [
    `หน้า: ${c.page}${dur}`,
    `ข้อความคอมเมนต์: ${c.text || "(ไม่มี)"}`,
    `องค์ประกอบที่อ้างอิงระหว่างบันทึก (พร้อมเวลา):\n${refs}`,
    `\nถอดเสียงคำพูดทั้งหมด (แต่ละบรรทัดขึ้นต้นด้วยเวลา [นาที:วินาที]):\n${transcript}`,
  ].join("\n");
}

export async function POST(req: Request) {
  const key = process.env.OLLAMA_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า OLLAMA_API_KEY ในไฟล์ .env.local (server)" },
      { status: 500 },
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { action, comments, model } = body;
  if (!Array.isArray(comments) || comments.length === 0) {
    return NextResponse.json({ error: "ยังไม่มีคอมเมนต์ให้ AI ประมวลผล" }, { status: 400 });
  }
  if (action !== "analyze" && action !== "autofix" && !PROMPTS[action]) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  let system: string;
  let user: string;
  if (action === "autofix") {
    system = AUTOFIX_SYSTEM;
    user = buildAutofixUser(
      body.html ?? "",
      comments as unknown as { selector?: string; label?: string; text: string }[],
    );
  } else if (action === "analyze") {
    system = ANALYZE_SYSTEM;
    user = ANALYZE_USER.replace("{{CONTENT}}", buildAnalyzeContent(comments[0]));
  } else {
    const serialized = serializeForPrompt(comments);
    system = PROMPTS[action].system;
    user = PROMPTS[action].user.replace("{{COMMENTS}}", serialized);
  }
  const useModel = (model || DEFAULT_MODEL).trim();

  let upstream: Response;
  try {
    upstream = await fetch(`${HOST}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: useModel,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        stream: false,
        options: { temperature: 0.3 },
      }),
    });
  } catch (e) {
    return NextResponse.json(
      { error: `เชื่อมต่อ Ollama ไม่สำเร็จ: ${(e as Error).message}` },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    let msg = `Ollama error ${upstream.status}`;
    try {
      const j = await upstream.json();
      if (j?.error) msg = j.error;
    } catch {
      /* non-json error */
    }
    const hint =
      upstream.status === 401
        ? " (API key ไม่ถูกต้องหรือถูกเพิกถอน)"
        : upstream.status === 404
          ? ` (ไม่พบโมเดล "${useModel}" — เปลี่ยน OLLAMA_MODEL หรือเลือกโมเดลอื่น)`
          : upstream.status === 429
            ? " (เกินโควต้าการใช้งาน — รอสักครู่แล้วลองใหม่)"
            : "";
    return NextResponse.json({ error: msg + hint, model: useModel }, { status: upstream.status });
  }

  let data: { message?: { content?: string } };
  try {
    data = await upstream.json();
  } catch {
    return NextResponse.json({ error: "อ่านคำตอบจาก Ollama ไม่สำเร็จ" }, { status: 502 });
  }

  const text = data.message?.content?.trim() || "";
  if (!text) {
    return NextResponse.json({ error: "โมเดลตอบกลับว่าง" }, { status: 502 });
  }

  if (action === "autofix") {
    const edits = extractEdits(text);
    if (edits) return NextResponse.json({ edits, model: useModel });
    // fallback: model returned a full HTML document instead of edit-ops
    const html = cleanHtml(text);
    if (html && html.includes("<")) return NextResponse.json({ html, model: useModel });
    return NextResponse.json({ error: "โมเดลไม่ได้ส่งผลแก้ไขที่ใช้ได้ ลองใหม่หรือเปลี่ยนโมเดล" }, { status: 502 });
  }

  return NextResponse.json({ text, model: useModel });
}
