"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  X,
  Search,
  Trash2,
  Check,
  RotateCcw,
  CornerDownRight,
  FileDown,
  FileCode2,
  Sparkles,
  FileText,
  Copy,
  Loader2,
  Eraser,
  Eye,
  ExternalLink,
  ClipboardList,
  Play,
  Mic,
  Save,
} from "lucide-react";
import { useComments } from "@/lib/comments/store";
import { useUi } from "@/lib/ui";
import {
  CATEGORY_META,
  CATEGORY_FALLBACK,
  PRIORITY_META,
  PRIORITY_FALLBACK,
  PRIORITY_RANK,
  ROLE_META,
  ROLE_FALLBACK,
  type Comment,
  type CommentPriority,
  type CommentStatus,
  type ReviewRole,
} from "@/lib/comments/types";
import { buildHtml, buildMarkdown, downloadFile } from "@/lib/comments/export";
import { renderMarkdownDoc } from "@/lib/comments/markdown";
import { getBlob } from "@/lib/comments/blobstore";
import { resolveAnchor } from "@/lib/comments/selector";
import { thaiDate } from "@/lib/format";

const MODELS = [
  "gemma4:31b-cloud",
  "gpt-oss:120b-cloud",
  "gpt-oss:20b-cloud",
  "qwen3-coder:480b-cloud",
  "deepseek-v3.1:671b-cloud",
];

const stamp = () => new Date().toISOString().slice(0, 10);
const fmtDur = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const aiFileBase = (k: "summarize" | "spec" | "report" | "analyze") =>
  k === "spec"
    ? "implementation-plan"
    : k === "report"
      ? "task-report"
      : k === "analyze"
        ? "review-analysis"
        : "review-summary";

export function CommentPanel() {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useUi((s) => s.toast);

  const open = useComments((s) => s.panelOpen);
  const setPanelOpen = useComments((s) => s.setPanelOpen);
  const comments = useComments((s) => s.comments);
  const author = useComments((s) => s.author);
  const setAuthor = useComments((s) => s.setAuthor);
  const toggleStatus = useComments((s) => s.toggleStatus);
  const updateComment = useComments((s) => s.updateComment);
  const removeComment = useComments((s) => s.removeComment);
  const clearAll = useComments((s) => s.clearAll);
  const focusId = useComments((s) => s.focusId);
  const focus = useComments((s) => s.focus);

  const [scope, setScope] = useState<"all" | "current">("all");
  const [status, setStatus] = useState<CommentStatus | "all">("all");
  const [roleF, setRoleF] = useState<ReviewRole | "all">("all");
  const [query, setQuery] = useState("");
  const [model, setModel] = useState(MODELS[0]);

  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [aiError, setAiError] = useState("");
  type AiKind = "summarize" | "spec" | "report" | "analyze";
  const [aiResult, setAiResult] = useState<{
    title: string;
    text: string;
    kind: AiKind;
    commentId?: string;
  } | null>(null);
  const [aiView, setAiView] = useState<"md" | "html">("html");
  const aiResultRef = useRef(aiResult);
  aiResultRef.current = aiResult;
  const [htmlPreview, setHtmlPreview] = useState<string | null>(null);
  const htmlPreviewRef = useRef(htmlPreview);
  htmlPreviewRef.current = htmlPreview;
  const [mdPreview, setMdPreview] = useState<string | null>(null);
  const mdPreviewRef = useRef(mdPreview);
  mdPreviewRef.current = mdPreview;
  const [lightbox, setLightbox] = useState<string | null>(null);
  const lightboxRef = useRef(lightbox);
  lightboxRef.current = lightbox;
  const [videoCmt, setVideoCmt] = useState<Comment | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoMissing, setVideoMissing] = useState(false);
  const videoCmtRef = useRef(videoCmt);
  videoCmtRef.current = videoCmt;
  const videoElRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    setVideoUrl(null);
    setVideoMissing(false);
    if (videoCmt?.video) {
      getBlob(videoCmt.video.id)
        .then((blob) => {
          if (cancelled) return;
          if (!blob) {
            setVideoMissing(true);
            return;
          }
          url = URL.createObjectURL(blob);
          setVideoUrl(url);
        })
        .catch(() => {
          if (!cancelled) setVideoMissing(true);
        });
    }
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [videoCmt]);

  const filtered = useMemo(() => {
    return comments
      .filter((c) => (scope === "current" ? c.page === pathname : true))
      .filter((c) => (status === "all" ? true : c.status === status))
      .filter((c) => (roleF === "all" ? true : c.role === roleF))
      .filter((c) => (query.trim() ? c.text.toLowerCase().includes(query.toLowerCase()) : true))
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "open" ? -1 : 1;
        if (a.priority !== b.priority) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return b.seq - a.seq;
      });
  }, [comments, scope, status, roleF, query, pathname]);

  // ESC closes the AI modal first, then the panel — regardless of comment mode.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // dismiss the topmost layer first (by z-index): aiResult 85 > video 76 > lightbox 75 > previews 70
      if (aiResultRef.current) setAiResult(null);
      else if (videoCmtRef.current) setVideoCmt(null);
      else if (lightboxRef.current) setLightbox(null);
      else if (mdPreviewRef.current) setMdPreview(null);
      else if (htmlPreviewRef.current) setHtmlPreview(null);
      else {
        setPanelOpen(false);
        focus(null);
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, setPanelOpen, focus]);

  if (!open) return null;

  const jump = (page: string, anchorSelectorId: string, id: string) => {
    focus(id);
    if (page !== pathname) {
      router.push(page);
      toast(`ไปยังหน้า ${page}`, "info");
      setPanelOpen(false);
      return;
    }
    const c = comments.find((x) => x.id === id);
    if (c) {
      const el = resolveAnchor(c.anchor);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setPanelOpen(false);
  };

  const previewMd = () => {
    if (comments.length === 0) return toast("ยังไม่มีคอมเมนต์", "error");
    setMdPreview(buildMarkdown(comments));
  };
  const downloadMd = () => {
    if (!mdPreview) return;
    downloadFile(`review-comments-${stamp()}.md`, mdPreview, "text/markdown");
    toast("ดาวน์โหลด .md แล้ว", "success");
  };
  const previewHtml = () => {
    if (comments.length === 0) return toast("ยังไม่มีคอมเมนต์", "error");
    setHtmlPreview(buildHtml(comments));
  };
  const downloadHtml = () => {
    if (!htmlPreview) return;
    downloadFile(`review-summary-${stamp()}.html`, htmlPreview, "text/html");
    toast("ดาวน์โหลดหน้าสรุป HTML แล้ว", "success");
  };
  const openHtmlInTab = () => {
    if (!htmlPreview) return;
    const url = URL.createObjectURL(new Blob([htmlPreview], { type: "text/html" }));
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const runAi = async (action: AiKind, only?: Comment[], busyKey?: string) => {
    const payload = only ?? (filtered.length ? filtered : comments);
    if (payload.length === 0) return toast("ยังไม่มีคอมเมนต์ให้ AI ประมวลผล", "error");
    setAiLoading(busyKey ?? action);
    setAiError("");
    setAiResult(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 75_000);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, comments: payload, model }),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || `เกิดข้อผิดพลาด (${res.status})`);
      } else {
        const titles: Record<AiKind, string> = {
          summarize: "สรุปรีวิวโดย AI",
          spec: "Implementation Spec",
          report: "รายงานสรุปงานทั้งหมด",
          analyze: "วิเคราะห์รีวิว (เสียง + วิดีโอ)",
        };
        setAiResult({
          title: titles[action],
          text: data.text,
          kind: action,
          commentId: action === "analyze" && only?.length === 1 ? only[0].id : undefined,
        });
        setAiView(action === "spec" ? "md" : "html"); // dev spec → raw, others → rendered
      }
    } catch (e) {
      setAiError(
        (e as Error).name === "AbortError"
          ? "หมดเวลาเชื่อมต่อ AI (75 วิ) — ลองใหม่หรือเปลี่ยนโมเดล"
          : `เรียก AI ไม่สำเร็จ: ${(e as Error).message}`,
      );
    } finally {
      clearTimeout(timer);
      setAiLoading(null);
    }
  };

  return (
    <div data-comment-ui className="fixed inset-0 z-[60]">
      <div
        className="animate-fade absolute inset-0 bg-black/30"
        onClick={() => {
          setPanelOpen(false);
          focus(null);
        }}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cmt-panel-title"
        className="animate-pop absolute right-0 top-0 flex h-full w-full max-w-[440px] flex-col bg-gray-50 shadow-soft"
      >
        {/* header */}
        <div className="flex items-center justify-between bg-[#262b36] px-4 py-3 text-white">
          <div>
            <h2 id="cmt-panel-title" className="text-base font-semibold">คอมเมนต์รีวิว</h2>
            <p className="text-[11px] text-gray-400">
              {comments.length} รายการ · เปิด {comments.filter((c) => c.status === "open").length}
            </p>
          </div>
          <button
            onClick={() => {
              setPanelOpen(false);
              focus(null);
            }}
            className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10"
          >
            <X size={18} />
          </button>
        </div>

        {/* author + filters */}
        <div className="space-y-2 border-b border-gray-200 bg-white p-3">
          <input
            className="input !py-1.5 text-sm"
            placeholder="ชื่อผู้รีวิว (จะติดกับคอมเมนต์ใหม่)"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
          />
          <div className="flex flex-wrap gap-1.5">
            <Toggle active={scope === "all"} onClick={() => setScope("all")}>ทุกหน้า</Toggle>
            <Toggle active={scope === "current"} onClick={() => setScope("current")}>หน้านี้</Toggle>
            <span className="mx-1 w-px bg-gray-200" />
            <Toggle active={status === "all"} onClick={() => setStatus("all")}>ทั้งหมด</Toggle>
            <Toggle active={status === "open"} onClick={() => setStatus("open")}>เปิด</Toggle>
            <Toggle active={status === "resolved"} onClick={() => setStatus("resolved")}>ปิดแล้ว</Toggle>
          </div>
          <div className="flex gap-2">
            <select
              className="input !py-1.5 text-sm"
              value={roleF}
              onChange={(e) => setRoleF(e.target.value as ReviewRole | "all")}
            >
              <option value="all">ทุกบทบาท</option>
              {(Object.keys(ROLE_META) as ReviewRole[]).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <div className="relative flex-1">
              <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input
                className="input !py-1.5 pl-8 text-sm"
                placeholder="ค้นหา"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* list */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {filtered.length === 0 && (
            <div className="grid place-items-center rounded-xl border border-dashed border-gray-300 py-16 text-center text-sm text-gray-400">
              {comments.length === 0
                ? "ยังไม่มีคอมเมนต์ — เปิดโหมดคอมเมนต์แล้วคลิกองค์ประกอบบนหน้า"
                : "ไม่พบคอมเมนต์ตามตัวกรอง"}
            </div>
          )}
          {filtered.map((c) => {
            const rm = ROLE_META[c.role] ?? ROLE_FALLBACK;
            const cm = CATEGORY_META[c.category] ?? CATEGORY_FALLBACK;
            const pm = PRIORITY_META[c.priority] ?? PRIORITY_FALLBACK;
            const focused = focusId === c.id;
            return (
              <div
                key={c.id}
                className={`rounded-xl border bg-white p-3 shadow-card transition ${
                  focused ? "border-ploy ring-2 ring-ploy-100" : "border-transparent"
                } ${c.status === "resolved" ? "opacity-70" : ""}`}
              >
                <div className="mb-1.5 flex items-center gap-1.5">
                  <span
                    className="grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: c.status === "resolved" ? "#94A3B8" : rm.color }}
                  >
                    {c.status === "resolved" ? "✓" : c.seq}
                  </span>
                  <span className="pill text-white" style={{ backgroundColor: rm.color }}>{c.role}</span>
                  <span className="pill text-white" style={{ backgroundColor: pm.color }}>{pm.label}</span>
                  <span className="pill" style={{ backgroundColor: `${cm.color}1A`, color: cm.color }}>{cm.label}</span>
                  <span className="ml-auto text-[10px] text-gray-400">{thaiDate(c.createdAt)}</span>
                </div>
                {c.text && <div className="text-sm text-gray-800">{c.text}</div>}
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.image}
                    alt="ภาพหน้าจอ"
                    onClick={() => setLightbox(c.image!)}
                    className="mt-1.5 max-h-36 w-full cursor-zoom-in rounded-lg border border-gray-200 bg-gray-50 object-cover object-top"
                  />
                )}
                {c.video && (
                  <button
                    onClick={() => setVideoCmt(c)}
                    className="mt-1.5 flex w-full items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left hover:bg-gray-100"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ploy text-white">
                      <Play size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 text-sm font-medium text-gray-700">
                        วิดีโอบันทึกหน้าจอ {c.video.hasAudio && <Mic size={12} className="text-emerald-500" />}
                      </span>
                      <span className="text-xs text-gray-400">
                        {fmtDur(c.video.durationMs)} · {c.refs?.length ?? 0} อ้างอิง
                      </span>
                    </span>
                  </button>
                )}
                {c.refs && c.refs.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {c.refs.slice(0, 6).map((r, i) => (
                      <span key={i} className="pill bg-gray-100 text-gray-500">{r.label}</span>
                    ))}
                  </div>
                )}
                <div className="mt-1 truncate text-[11px] text-gray-400">
                  {c.video ? "🎥" : c.image ? "🖼️" : "📍"} {c.anchor.label} ·{" "}
                  <span className="font-mono">{c.page}</span>
                </div>
                <div className="mt-1 text-[11px] text-gray-400">โดย {c.author}</div>
                <div className="mt-2 flex items-center gap-1 border-t border-gray-50 pt-2">
                  <Mini onClick={() => jump(c.page, c.anchor.selector, c.id)} icon={CornerDownRight}>ไปที่</Mini>
                  <Mini onClick={() => toggleStatus(c.id)} icon={c.status === "open" ? Check : RotateCcw}>
                    {c.status === "open" ? "ปิดงาน" : "เปิดใหม่"}
                  </Mini>
                  <Mini onClick={() => removeComment(c.id)} icon={Trash2} danger>ลบ</Mini>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => runAi("summarize", [c], `summarize:${c.id}`)}
                    disabled={aiLoading !== null}
                    title="ให้ AI สรุปคอมเมนต์นี้แบบสั้น"
                    className="flex items-center justify-center gap-1 rounded-lg bg-ploy-50 py-1.5 text-xs font-medium text-ploy-700 transition hover:bg-ploy-100 disabled:opacity-50"
                  >
                    {aiLoading === `summarize:${c.id}` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    สรุปสั้น
                  </button>
                  <button
                    onClick={() => runAi("spec", [c], `spec:${c.id}`)}
                    disabled={aiLoading !== null}
                    title="ให้ AI สร้าง Dev Spec สำหรับงานนี้"
                    className="flex items-center justify-center gap-1 rounded-lg bg-gray-100 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-200 disabled:opacity-50"
                  >
                    {aiLoading === `spec:${c.id}` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <FileText size={13} />
                    )}
                    Dev Spec
                  </button>
                </div>
                {c.analysis && (
                  <button
                    onClick={() => {
                      setAiResult({
                        title: "ผลวิเคราะห์ AI (เสียง + วิดีโอ)",
                        text: c.analysis!,
                        kind: "analyze",
                        commentId: c.id,
                      });
                      setAiView("html");
                    }}
                    className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    <Sparkles size={13} /> ดูผลวิเคราะห์ AI (บันทึกแล้ว)
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* AI + export footer */}
        <div className="space-y-2 border-t border-gray-200 bg-white p-3">
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-ploy" />
            <span className="text-xs font-semibold text-gray-600">AI (Ollama)</span>
            <select
              className="input ml-auto !w-auto !py-1 text-xs"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {MODELS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <button
            className="btn-primary w-full !py-2.5 text-sm"
            disabled={aiLoading !== null}
            onClick={() => runAi("report")}
          >
            {aiLoading === "report" ? <Loader2 size={15} className="animate-spin" /> : <ClipboardList size={16} />}
            สรุปรายงานงานทั้งหมด (Full Report)
          </button>
          <p className="px-1 text-[11px] text-gray-400">
            💡 ปุ่ม <b>สรุปสั้น</b> / <b>Dev Spec</b> อยู่ในแต่ละการ์ดคอมเมนต์ (รันเฉพาะงานนั้น)
          </p>
          {aiError && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{aiError}</div>}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost !py-2 text-sm" onClick={previewMd}>
              <FileCode2 size={15} /> พรีวิว .md
            </button>
            <button className="btn-ghost !py-2 text-sm" onClick={previewHtml}>
              <Eye size={15} /> พรีวิว HTML
            </button>
          </div>
          <button
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs text-gray-400 hover:text-red-500"
            onClick={() => {
              if (confirm("ลบคอมเมนต์ทั้งหมด?")) {
                clearAll();
                toast("ลบคอมเมนต์ทั้งหมดแล้ว", "info");
              }
            }}
          >
            <Eraser size={13} /> ล้างคอมเมนต์ทั้งหมด
          </button>
        </div>
      </aside>

      {/* AI result overlay */}
      {aiResult && (
        <div data-comment-ui className="fixed inset-0 z-[85] flex items-center justify-center p-4">
          <div className="animate-fade absolute inset-0 bg-black/50" onClick={() => setAiResult(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-result-title"
            className="animate-pop relative flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-soft"
          >
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 bg-ploy px-5 py-3 text-white">
              <h3 id="ai-result-title" className="flex min-w-0 items-center gap-2 font-semibold">
                <Sparkles size={17} className="shrink-0" /> <span className="truncate">{aiResult.title}</span>
              </h3>
              <div className="flex shrink-0 items-center gap-2">
                <div className="flex rounded-lg bg-white/20 p-0.5 text-xs font-medium">
                  <button
                    onClick={() => setAiView("md")}
                    className={`rounded-md px-2.5 py-1 ${aiView === "md" ? "bg-white text-ploy" : "text-white"}`}
                  >
                    .md
                  </button>
                  <button
                    onClick={() => setAiView("html")}
                    className={`rounded-md px-2.5 py-1 ${aiView === "html" ? "bg-white text-ploy" : "text-white"}`}
                  >
                    .html
                  </button>
                </div>
                <button onClick={() => setAiResult(null)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/20">
                  <X size={18} />
                </button>
              </div>
            </div>
            {aiView === "md" ? (
              <pre className="w-full flex-1 overflow-auto whitespace-pre-wrap bg-gray-50 p-5 font-mono text-xs leading-relaxed text-gray-800">
                {aiResult.text}
              </pre>
            ) : (
              <iframe
                title={aiResult.title}
                sandbox=""
                srcDoc={renderMarkdownDoc(aiResult.text, aiResult.title)}
                className="w-full flex-1 border-0 bg-gray-100"
              />
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 p-3">
              <span className="mr-auto text-xs text-gray-400">
                {aiView === "html" ? "แสดงผลแบบ HTML (rendered)" : "ข้อความ Markdown ต้นฉบับ"}
              </span>
              {aiResult.kind === "analyze" && aiResult.commentId && (
                <button
                  className="btn-primary"
                  onClick={() => {
                    updateComment(aiResult.commentId!, {
                      analysis: aiResult.text,
                      analysisAt: new Date().toISOString(),
                    });
                    toast("บันทึกผลวิเคราะห์ลงการ์ดแล้ว ✓", "success");
                  }}
                >
                  <Save size={15} /> บันทึกลงการ์ด
                </button>
              )}
              <button
                className="btn-ghost"
                onClick={() => {
                  navigator.clipboard.writeText(
                    aiView === "html" ? renderMarkdownDoc(aiResult.text, aiResult.title) : aiResult.text,
                  );
                  toast("คัดลอกแล้ว", "success");
                }}
              >
                <Copy size={15} /> คัดลอก
              </button>
              {aiView === "html" && (
                <button
                  className="btn-ghost"
                  onClick={() => {
                    const url = URL.createObjectURL(
                      new Blob([renderMarkdownDoc(aiResult.text, aiResult.title)], { type: "text/html" }),
                    );
                    window.open(url, "_blank");
                    setTimeout(() => URL.revokeObjectURL(url), 60_000);
                  }}
                >
                  <ExternalLink size={15} /> เปิดแท็บใหม่
                </button>
              )}
              <button
                className="btn-ghost"
                onClick={() => downloadFile(`${aiFileBase(aiResult.kind)}-${stamp()}.md`, aiResult.text, "text/markdown")}
              >
                <FileCode2 size={15} /> .md
              </button>
              <button
                className="btn-primary"
                onClick={() =>
                  downloadFile(
                    `${aiFileBase(aiResult.kind)}-${stamp()}.html`,
                    renderMarkdownDoc(aiResult.text, aiResult.title),
                    "text/html",
                  )
                }
              >
                <FileDown size={15} /> .html
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Markdown preview overlay — see the .md file before exporting */}
      {mdPreview && (
        <div data-comment-ui className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="animate-fade absolute inset-0 bg-black/50" onClick={() => setMdPreview(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="ตัวอย่างไฟล์ .md"
            className="animate-pop relative flex h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-soft"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-ploy px-5 py-3 text-white">
              <div>
                <h3 className="flex items-center gap-2 font-semibold">
                  <FileCode2 size={17} /> ตัวอย่างไฟล์ .md (Implementation Brief)
                </h3>
                <p className="text-[11px] text-white/80">เนื้อหานี้คือไฟล์ .md ที่จะดาวน์โหลด สำหรับให้ AI นำไปพัฒนาต่อ</p>
              </div>
              <button
                onClick={() => setMdPreview(null)}
                className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/20"
              >
                <X size={18} />
              </button>
            </div>
            <pre className="w-full flex-1 overflow-auto whitespace-pre-wrap bg-gray-50 p-5 font-mono text-xs leading-relaxed text-gray-800">
              {mdPreview}
            </pre>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 p-3">
              <span className="mr-auto text-xs text-gray-400">{comments.length} คอมเมนต์</span>
              <button
                className="btn-ghost"
                onClick={() => {
                  navigator.clipboard.writeText(mdPreview);
                  toast("คัดลอก Markdown แล้ว", "success");
                }}
              >
                <Copy size={15} /> คัดลอก
              </button>
              <button className="btn-primary" onClick={downloadMd}>
                <FileDown size={15} /> ดาวน์โหลด .md
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HTML preview overlay — see the summary before exporting */}
      {htmlPreview && (
        <div data-comment-ui className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="animate-fade absolute inset-0 bg-black/50" onClick={() => setHtmlPreview(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="ตัวอย่างหน้าสรุป HTML"
            className="animate-pop relative flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-soft"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-ploy px-5 py-3 text-white">
              <div>
                <h3 className="flex items-center gap-2 font-semibold">
                  <Eye size={17} /> ตัวอย่างหน้าสรุป HTML
                </h3>
                <p className="text-[11px] text-white/80">หน้านี้คือไฟล์ .html ที่จะดาวน์โหลด (แสดงผลจริง)</p>
              </div>
              <button
                onClick={() => setHtmlPreview(null)}
                className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/20"
              >
                <X size={18} />
              </button>
            </div>
            <iframe
              title="ตัวอย่างหน้าสรุป HTML"
              sandbox=""
              srcDoc={htmlPreview}
              className="w-full flex-1 border-0 bg-gray-100"
            />
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 p-3">
              <span className="mr-auto text-xs text-gray-400">{comments.length} คอมเมนต์</span>
              <button
                className="btn-ghost"
                onClick={() => {
                  navigator.clipboard.writeText(htmlPreview);
                  toast("คัดลอก HTML แล้ว", "success");
                }}
              >
                <Copy size={15} /> คัดลอก HTML
              </button>
              <button className="btn-ghost" onClick={openHtmlInTab}>
                <ExternalLink size={15} /> เปิดแท็บใหม่
              </button>
              <button className="btn-primary" onClick={downloadHtml}>
                <FileDown size={15} /> ดาวน์โหลด .html
              </button>
            </div>
          </div>
        </div>
      )}

      {/* screenshot lightbox */}
      {lightbox && (
        <div
          data-comment-ui
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightbox(null)}
        >
          <button className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-lg text-white hover:bg-white/10">
            <X size={22} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="ภาพหน้าจอ" className="max-h-full max-w-full rounded-lg shadow-2xl" />
        </div>
      )}

      {/* screen-recording lightbox */}
      {videoCmt && (
        <div data-comment-ui className="fixed inset-0 z-[76] flex items-center justify-center p-4">
          <div className="animate-fade absolute inset-0 bg-black/80" onClick={() => setVideoCmt(null)} />
          <div
            role="dialog"
            aria-modal="true"
            className="animate-pop relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-soft"
          >
            <div className="flex items-center justify-between bg-[#262b36] px-5 py-3 text-white">
              <h3 className="flex items-center gap-2 font-semibold">
                🎥 วิดีโอบันทึกหน้าจอ ({fmtDur(videoCmt.video!.durationMs)})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => runAi("analyze", [videoCmt], `analyze:${videoCmt.id}`)}
                  disabled={aiLoading !== null}
                  className="flex items-center gap-1 rounded-lg bg-ploy px-2.5 py-1.5 text-xs font-medium hover:bg-ploy-600 disabled:opacity-50"
                  title="ให้ AI วิเคราะห์เสียง+วิดีโอ และเสนอแนวทาง"
                >
                  {aiLoading === `analyze:${videoCmt.id}` ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  วิเคราะห์ด้วย AI
                </button>
                {videoUrl && (
                  <a
                    href={videoUrl}
                    download={`recording-${videoCmt.seq}.${videoCmt.video!.mime.includes("mp4") ? "mp4" : "webm"}`}
                    className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/20"
                  >
                    <FileDown size={14} /> ดาวน์โหลด
                  </a>
                )}
                <button onClick={() => setVideoCmt(null)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="grid gap-3 overflow-y-auto p-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                {videoUrl ? (
                  <video ref={videoElRef} src={videoUrl} controls autoPlay className="w-full rounded-lg bg-black" />
                ) : videoMissing ? (
                  <div className="grid h-48 place-items-center rounded-lg bg-gray-100 text-sm text-red-500">
                    ไม่พบไฟล์วิดีโอ (อาจถูกล้างไปแล้ว)
                  </div>
                ) : (
                  <div className="grid h-48 place-items-center rounded-lg bg-gray-100 text-sm text-gray-400">
                    กำลังโหลดวิดีโอ…
                  </div>
                )}
                {videoCmt.text && <p className="mt-2 text-sm text-gray-700">{videoCmt.text}</p>}
                {(videoCmt.transcriptSegments?.length || videoCmt.transcript) && (
                  <div className="mt-2">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-gray-500">
                      <Mic size={13} className="text-emerald-500" /> ถอดเสียง (Transcript)
                    </div>
                    <div className="max-h-28 overflow-y-auto rounded-lg bg-gray-50 p-2 text-sm leading-relaxed text-gray-700">
                      {videoCmt.transcriptSegments?.length ? (
                        videoCmt.transcriptSegments.map((s, i) => (
                          <button
                            key={i}
                            onClick={() => {
                              const v = videoElRef.current;
                              if (v) {
                                v.currentTime = s.t / 1000;
                                v.play().catch(() => {});
                              }
                            }}
                            className="mr-1 inline text-left hover:text-ploy"
                          >
                            <span className="font-mono text-[10px] text-ploy">[{fmtDur(s.t)}]</span> {s.text}{" "}
                          </button>
                        ))
                      ) : (
                        <span>{videoCmt.transcript}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="sm:col-span-1">
                <div className="mb-1 text-xs font-medium text-gray-500">
                  องค์ประกอบที่อ้างอิง ({videoCmt.refs?.length ?? 0})
                </div>
                <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-gray-100 p-1">
                  {(videoCmt.refs ?? []).map((r, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        const v = videoElRef.current;
                        if (v) {
                          v.currentTime = r.t / 1000;
                          v.play().catch(() => {});
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-ploy-50"
                    >
                      <span className="truncate text-gray-700">{r.label}</span>
                      <span className="shrink-0 font-mono text-ploy">{fmtDur(r.t)}</span>
                    </button>
                  ))}
                  {(!videoCmt.refs || videoCmt.refs.length === 0) && (
                    <div className="p-3 text-center text-xs text-gray-400">ไม่มีองค์ประกอบอ้างอิง</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
        active ? "bg-ploy text-white" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
      }`}
    >
      {children}
    </button>
  );
}

function Mini({
  onClick,
  icon: Icon,
  children,
  danger,
}: {
  onClick: () => void;
  icon: typeof Check;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition hover:bg-gray-100 ${
        danger ? "text-gray-400 hover:text-red-500" : "text-gray-500 hover:text-ploy"
      }`}
    >
      <Icon size={13} /> {children}
    </button>
  );
}
