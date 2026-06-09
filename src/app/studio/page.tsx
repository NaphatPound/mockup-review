"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MousePointerClick,
  Upload,
  Code2,
  FileDown,
  Undo2,
  Sparkles,
  Loader2,
  Check,
  RotateCcw,
  Trash2,
  Wand2,
  ClipboardPaste,
  FileText,
  X,
  Monitor,
  Laptop,
  Tablet,
  Smartphone,
  Maximize2,
  GripVertical,
  Save,
  Layers,
  CheckSquare,
  Square,
  Package,
} from "lucide-react";
import { useStudio, useStudioReady } from "@/lib/studio/store";
import { buildSrcDoc, SAMPLE_HTML } from "@/lib/studio/inject";
import { captureRouteToHtml, PLOY_ROUTE_GROUPS, ployRouteLabel } from "@/lib/studio/capture";
import { applyEdits } from "@/lib/studio/edits";
import { buildBrief, versionFileName, downloadBlob } from "@/lib/studio/export";
import { useUi } from "@/lib/ui";
import { Modal } from "@/components/Modal";
import {
  CATEGORY_META,
  PRIORITY_META,
  type CommentCategory,
  type CommentPriority,
} from "@/lib/comments/types";

const MODELS = [
  "gpt-oss:120b-cloud",
  "qwen3-coder:480b-cloud",
  "gemma4:31b-cloud",
  "deepseek-v3.1:671b-cloud",
];

export default function StudioPage() {
  const ready = useStudioReady();
  const html = useStudio((s) => s.html);
  const comments = useStudio((s) => s.comments);
  const commentMode = useStudio((s) => s.commentMode);
  const model = useStudio((s) => s.model);
  const setHtml = useStudio((s) => s.setHtml);
  const setModel = useStudio((s) => s.setModel);
  const toggleMode = useStudio((s) => s.toggleMode);
  const addComment = useStudio((s) => s.addComment);
  const removeComment = useStudio((s) => s.removeComment);
  const toggleResolved = useStudio((s) => s.toggleResolved);
  const clearComments = useStudio((s) => s.clearComments);
  const undo = useStudio((s) => s.undo);
  const versions = useStudio((s) => s.versions);
  const saveVersion = useStudio((s) => s.saveVersion);
  const loadVersion = useStudio((s) => s.loadVersion);
  const deleteVersion = useStudio((s) => s.deleteVersion);
  const renameVersion = useStudio((s) => s.renameVersion);
  const toast = useUi((s) => s.toast);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const iframeReadyRef = useRef(false);

  const [proposed, setProposed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pendingPick, setPendingPick] = useState<{ selector: string; label: string } | null>(null);
  const [cText, setCText] = useState("");
  const [cCat, setCCat] = useState<CommentCategory>("ux");
  const [cPri, setCPri] = useState<CommentPriority>("medium");
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeDraft, setCodeDraft] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [newVersionName, setNewVersionName] = useState("");
  const [instruction, setInstruction] = useState("");
  const [exporting, setExporting] = useState(false);
  // ids of OPEN comments excluded from the next AI round (selected = not here)
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [vw, setVw] = useState<number | null>(null); // preview width (px); null = responsive
  const [resizing, setResizing] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const onResizeDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = vw ?? wrapRef.current?.offsetWidth ?? 1000;
    setResizing(true);
    const move = (ev: PointerEvent) =>
      setVw(Math.round(Math.max(240, Math.min(2400, startW + (ev.clientX - startX)))));
    const up = () => {
      setResizing(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const VIEWPORTS: { label: string; w: number | null; icon: typeof Monitor }[] = [
    { label: "เต็ม", w: null, icon: Maximize2 },
    { label: "Desktop", w: 1280, icon: Monitor },
    { label: "Laptop", w: 1024, icon: Laptop },
    { label: "Tablet", w: 768, icon: Tablet },
    { label: "Mobile", w: 390, icon: Smartphone },
  ];

  const shown = proposed ?? html;

  const post = useCallback((msg: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage({ __host: true, ...msg }, "*");
  }, []);

  const pinComments = useCallback(
    () => comments.map((c) => ({ id: c.id, seq: c.seq, selector: c.selector, status: c.status })),
    [comments],
  );

  // receive messages from the iframe
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      // only trust messages from our own preview iframe
      if (e.source !== iframeRef.current?.contentWindow) return;
      const d = e.data;
      if (!d || !d.__mockup) return;
      if (d.t === "ready") {
        iframeReadyRef.current = true;
        post({ t: "init", mode: commentMode && !proposed, comments: pinComments() });
      } else if (d.t === "pick") {
        setPendingPick({ selector: d.selector, label: d.label });
        setCText("");
        setCCat("ux");
        setCPri("medium");
      } else if (d.t === "pin") {
        document
          .getElementById(`studio-cmt-${d.id}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [post, commentMode, proposed, pinComments]);

  // reload-on-html-change resets readiness
  useEffect(() => {
    iframeReadyRef.current = false;
  }, [shown]);

  // push mode / comments to the iframe when they change
  useEffect(() => {
    if (iframeReadyRef.current) post({ t: "mode", mode: commentMode && !proposed });
  }, [commentMode, proposed, post]);
  useEffect(() => {
    if (iframeReadyRef.current) post({ t: "comments", comments: pinComments() });
  }, [comments, pinComments, post]);

  if (!ready) return <div className="h-[70vh] animate-pulse rounded-2xl bg-gray-200" />;

  // comment selection for the AI round (open comments not in `deselected` are selected)
  const openComments = comments.filter((c) => c.status === "open");
  const isSel = (id: string) => !deselected.has(id);
  const selectedCount = openComments.filter((c) => isSel(c.id)).length;
  const allSel = openComments.length > 0 && selectedCount === openComments.length;
  const toggleSel = (id: string) =>
    setDeselected((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const selectAll = () => setDeselected(new Set());
  const deselectAll = () => setDeselected(new Set(openComments.map((c) => c.id)));

  const loadNew = (newHtml: string, label: string) => {
    if (comments.length > 0 && !confirm("โหลด mockup ใหม่จะล้างคอมเมนต์เดิม ดำเนินการต่อ?")) return;
    clearComments();
    setProposed(null);
    setHtml(newHtml, true);
    toast(`โหลด${label}แล้ว`, "success");
  };

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => loadNew(String(r.result || ""), "ไฟล์ HTML");
    r.readAsText(f);
    e.target.value = "";
  };

  const importPloy = async (path: string, label: string) => {
    if (comments.length > 0 && !confirm("นำเข้าหน้าใหม่จะล้างคอมเมนต์เดิม ดำเนินการต่อ?")) return;
    setCapturing(true);
    setError("");
    try {
      const captured = await captureRouteToHtml(path);
      clearComments();
      setProposed(null);
      setHtml(captured, true);
      toast(`นำเข้าหน้า "${label}" เป็น HTML แล้ว`, "success");
    } catch (e) {
      setError(`นำเข้าหน้าไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setCapturing(false);
    }
  };

  const submitComment = () => {
    if (!pendingPick || !cText.trim()) return toast("กรอกคอมเมนต์ก่อน", "error");
    addComment({ selector: pendingPick.selector, label: pendingPick.label, text: cText, category: cCat, priority: cPri });
    setPendingPick(null);
    toast("เพิ่มคอมเมนต์แล้ว", "success");
  };

  const runAutofix = async (payload: { selector: string; label: string; text: string }[]) => {
    if (payload.length === 0) return;
    setBusy(true);
    setError("");
    setProposed(null);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 120_000);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "autofix", html, model, comments: payload }),
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || `ผิดพลาด (${res.status})`);
      } else if (Array.isArray(data.edits)) {
        const { html: next, applied } = applyEdits(html, data.edits);
        if (applied === 0)
          setError("AI ไม่พบองค์ประกอบที่จะแก้ — ลองพิมพ์คำสั่งให้เจาะจงขึ้น หรือคอมเมนต์ที่องค์ประกอบ");
        else {
          setProposed(next);
          setInstruction("");
          toast(`AI เสนอ ${applied} การแก้ไข — ตรวจดูแล้วกด “ใช้การแก้ไข”`, "success");
        }
      } else if (data.html) {
        setProposed(data.html);
        setInstruction("");
      } else {
        setError("AI ไม่ได้ส่งผลแก้ไข");
      }
    } catch (e) {
      setError((e as Error).name === "AbortError" ? "หมดเวลา (120 วิ) — ลองลดขอบเขตคำสั่ง" : (e as Error).message);
    } finally {
      clearTimeout(t);
      setBusy(false);
    }
  };

  const runFix = () => {
    const sel = comments.filter((c) => c.status === "open" && !deselected.has(c.id));
    const instr = instruction.trim();
    if (sel.length === 0 && !instr) return toast("เลือกคอมเมนต์ หรือพิมพ์คำสั่งให้ AI ก่อน", "error");
    runAutofix([
      ...sel.map((c) => ({ selector: c.selector, label: c.label, text: c.text })),
      ...(instr ? [{ selector: "body", label: "ทั้งหน้า", text: instr }] : []),
    ]);
  };

  // save the comment AND run AI on that single element (from the composer popup)
  const runFixForPick = () => {
    if (!pendingPick) return;
    if (!cText.trim()) return toast("พิมพ์คอมเมนต์ก่อน", "error");
    const pick = pendingPick;
    const text = cText.trim();
    addComment({ selector: pick.selector, label: pick.label, text, category: cCat, priority: cPri });
    setPendingPick(null);
    runAutofix([{ selector: pick.selector, label: pick.label, text }]);
  };

  const applyProposed = () => {
    if (proposed == null) return;
    setHtml(proposed, true); // snapshot current → undo
    setProposed(null);
    toast("ใช้การแก้ไขจาก AI แล้ว — ตรวจสอบแล้วปิดงานคอมเมนต์ที่แก้เสร็จ", "success");
  };

  const exportAll = async () => {
    setExporting(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      zip.file("current.html", shown);
      versions.forEach((v, i) => zip.file(versionFileName(v.name, i), v.html)); // versions/NN-name.html
      zip.file("REVIEW.md", buildBrief(comments, versions));
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(`mockup-export-${new Date().toISOString().slice(0, 10)}.zip`, blob);
      toast(`ส่งออก ${versions.length} เวอร์ชัน + REVIEW.md (.zip) แล้ว`, "success");
    } catch (e) {
      toast(`ส่งออกไม่สำเร็จ: ${(e as Error).message}`, "error");
    } finally {
      setExporting(false);
    }
  };

  const download = () => {
    const blob = new Blob([proposed ?? html], { type: "text/html" }); // export what's on screen
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mockup-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-3 sm:p-4">
      {/* toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          onClick={toggleMode}
          disabled={!!proposed}
          className={`btn ${commentMode ? "bg-ploy text-white" : "btn-ghost"} disabled:opacity-50`}
        >
          <MousePointerClick size={15} /> {commentMode ? "กำลังคอมเมนต์" : "โหมดคอมเมนต์"}
        </button>
        <label className="btn-ghost cursor-pointer">
          <Upload size={15} /> อัปโหลด HTML
          <input type="file" accept=".html,.htm,text/html" className="hidden" onChange={onUpload} />
        </label>
        <button className="btn-ghost" onClick={() => { setPasteText(html); setPasteOpen(true); }}>
          <ClipboardPaste size={15} /> วาง HTML
        </button>
        <button className="btn-ghost" onClick={() => loadNew(SAMPLE_HTML, "ตัวอย่าง")}>
          <FileText size={15} /> ตัวอย่าง
        </button>
        <select
          disabled={capturing || !!proposed}
          value=""
          onChange={(e) => {
            const path = e.target.value;
            if (path) importPloy(path, ployRouteLabel(path));
          }}
          className="rounded-lg border border-ploy-200 bg-ploy-50 px-3 py-2 text-sm font-medium text-ploy-700 disabled:opacity-50"
          title="จับหน้า PLOY จริง (ทุก url) มาเป็น HTML แล้วแก้ด้วย AI"
        >
          <option value="" disabled>
            {capturing ? "⏳ กำลังนำเข้า…" : "⬇ นำเข้าหน้า PLOY (ทุกหน้า)"}
          </option>
          {PLOY_ROUTE_GROUPS.map((g) => (
            <optgroup key={g.group} label={g.group}>
              {g.routes.map((r) => (
                <option key={r.path} value={r.path}>
                  {r.label}
                  {r.dynamic ? " *" : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button className="btn-ghost" onClick={() => { setCodeDraft(html); setCodeOpen((v) => !v); }}>
          <Code2 size={15} /> โค้ด
        </button>
        <button
          className="btn-ghost"
          onClick={() => {
            saveVersion(undefined, shown);
            toast(
              proposed
                ? `บันทึกผล AI ที่เสนอเป็น "เวอร์ชัน ${versions.length + 1}"`
                : `บันทึกเป็น "เวอร์ชัน ${versions.length + 1}"`,
              "success",
            );
          }}
          title="บันทึกสิ่งที่แสดงอยู่ (รวมผล AI ที่ยังไม่กดใช้) เป็นเวอร์ชัน"
        >
          <Save size={15} /> บันทึกเวอร์ชัน
        </button>
        <button className="btn-ghost" onClick={() => setVersionsOpen(true)} title="สลับ/จัดการเวอร์ชัน">
          <Layers size={15} /> เวอร์ชัน ({versions.length})
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <input
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy) runFix();
            }}
            placeholder="บอก AI ว่าจะปรับอะไร… (หรือใช้คอมเมนต์)"
            className="input !w-60 !py-1.5 text-sm"
            title="พิมพ์คำสั่งให้ AI แก้ทั้งหน้าได้เลย โดยไม่ต้องคลิกคอมเมนต์"
          />
          <button className="btn-primary" disabled={busy} onClick={runFix}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            ปรับด้วย AI
          </button>
          <button
            className="btn-ghost disabled:opacity-50"
            onClick={undo}
            disabled={!!proposed}
            title="ย้อนกลับการแก้ไข"
          >
            <Undo2 size={15} /> Undo
          </button>
          <button className="btn-ghost" onClick={download}>
            <FileDown size={15} /> ดาวน์โหลด .html
          </button>
          <button
            className="btn-ghost"
            disabled={exporting}
            onClick={exportAll}
            title="ส่งออก HTML ทุกเวอร์ชัน + REVIEW.md (สำหรับ AI) เป็น .zip"
          >
            {exporting ? <Loader2 size={15} className="animate-spin" /> : <Package size={15} />}
            ส่งออกทั้งหมด
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-3 flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
          <button onClick={() => setError("")}><X size={15} /></button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* preview */}
        <div className="lg:col-span-2">
          {proposed && (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-ploy-50 px-3 py-2 text-sm text-ploy-800">
              <Sparkles size={15} /> AI เสนอการแก้ไข — ดูตัวอย่างด้านล่าง
              <div className="ml-auto flex gap-2">
                <button className="btn-primary !py-1.5" onClick={applyProposed}>
                  <Check size={14} /> ใช้การแก้ไข
                </button>
                <button className="btn-ghost !py-1.5" onClick={() => setProposed(null)}>
                  ทิ้ง
                </button>
              </div>
            </div>
          )}
          <div className="flex h-[calc(100vh-150px)] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-card">
            {/* viewport / screen size bar */}
            <div className="flex flex-wrap items-center gap-1 border-b border-gray-100 bg-gray-50 px-2 py-1.5">
              {VIEWPORTS.map((v) => (
                <button
                  key={v.label}
                  onClick={() => setVw(v.w)}
                  title={v.label}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                    vw === v.w ? "bg-ploy text-white" : "text-gray-500 hover:bg-gray-200"
                  }`}
                >
                  <v.icon size={14} />
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              ))}
              <input
                type="number"
                value={vw ?? ""}
                onChange={(e) => setVw(e.target.value ? Math.max(240, +e.target.value) : null)}
                placeholder="กว้าง px"
                className="ml-1 w-24 rounded border border-gray-200 px-2 py-1 text-xs outline-none focus:border-ploy"
              />
              <span className="text-xs text-gray-400">{vw ? `${vw}px` : "responsive"}</span>
              {commentMode && !proposed && (
                <span className="ml-auto rounded-full bg-ploy px-2.5 py-0.5 text-xs font-medium text-white">
                  คลิกองค์ประกอบเพื่อคอมเมนต์
                </span>
              )}
            </div>
            {/* canvas */}
            <div className="relative flex-1 overflow-auto bg-gray-200/70 p-3">
              <div
                ref={wrapRef}
                className="relative mx-auto h-full bg-white shadow-md"
                style={{ width: vw ? `${vw}px` : "100%" }}
              >
                <iframe
                  ref={iframeRef}
                  title="mockup preview"
                  sandbox="allow-scripts allow-forms"
                  srcDoc={buildSrcDoc(shown)}
                  className="block h-full w-full border-0 bg-white"
                />
                <div
                  onPointerDown={onResizeDown}
                  title="ลากเพื่อปรับความกว้างหน้าจอ"
                  className="absolute -right-1.5 top-1/2 z-30 flex h-14 w-3 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded bg-ploy/80 text-white hover:bg-ploy"
                >
                  <GripVertical size={12} />
                </div>
              </div>
              {resizing && <div className="absolute inset-0 z-20 cursor-ew-resize" />}
            </div>
          </div>
          {codeOpen && (
            <div className="mt-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-card">
              <textarea
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                spellCheck={false}
                className="h-56 w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-xs outline-none"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button className="btn-ghost" onClick={() => setCodeOpen(false)}>ปิด</button>
                <button
                  className="btn-primary"
                  onClick={() => {
                    setProposed(null);
                    setHtml(codeDraft, true);
                    setCodeOpen(false);
                    toast("อัปเดตโค้ดแล้ว", "success");
                  }}
                >
                  ใช้โค้ดนี้
                </button>
              </div>
            </div>
          )}
        </div>

        {/* comments */}
        <div className="card flex h-fit flex-col p-4 lg:max-h-[calc(100vh-150px)]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold text-gray-700">
              คอมเมนต์ ({comments.filter((c) => c.status === "open").length} เปิด)
            </h2>
            {comments.length > 0 && (
              <button
                className="text-xs text-gray-400 hover:text-red-500"
                onClick={() => confirm("ล้างคอมเมนต์ทั้งหมด?") && clearComments()}
              >
                ล้างทั้งหมด
              </button>
            )}
          </div>
          {openComments.length > 0 && (
            <div className="mb-2 flex items-center gap-2 text-xs">
              <button
                onClick={() => (allSel ? deselectAll() : selectAll())}
                className="flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 font-medium text-gray-600 hover:bg-gray-50"
              >
                {allSel ? <Square size={13} /> : <CheckSquare size={13} className="text-ploy" />}
                {allSel ? "ไม่เลือกเลย" : "เลือกทั้งหมด"}
              </button>
              <span className="text-gray-400">
                ส่งให้ AI {selectedCount}/{openComments.length}
              </span>
            </div>
          )}
          <div className="space-y-2 overflow-y-auto">
            {comments.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-400">
                เปิด “โหมดคอมเมนต์” แล้วคลิกองค์ประกอบในตัวอย่าง
              </div>
            )}
            {comments.map((c) => {
              const cm = CATEGORY_META[c.category];
              const pm = PRIORITY_META[c.priority];
              return (
                <div
                  key={c.id}
                  id={`studio-cmt-${c.id}`}
                  className={`scroll-mt-2 rounded-xl border p-2.5 ${
                    c.status === "resolved"
                      ? "border-gray-100 opacity-60"
                      : isSel(c.id)
                        ? "border-ploy-200 ring-1 ring-ploy-100"
                        : "border-gray-100"
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5">
                    {c.status === "open" && (
                      <input
                        type="checkbox"
                        checked={isSel(c.id)}
                        onChange={() => toggleSel(c.id)}
                        className="h-3.5 w-3.5 shrink-0 accent-[#F1556C]"
                        title="เลือกส่งให้ AI ในรอบนี้"
                      />
                    )}
                    <span
                      className="grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold text-white"
                      style={{ backgroundColor: c.status === "resolved" ? "#94A3B8" : "#F1556C" }}
                    >
                      {c.status === "resolved" ? "✓" : c.seq}
                    </span>
                    <span className="pill text-white" style={{ backgroundColor: pm.color }}>{pm.label}</span>
                    <span className="pill" style={{ backgroundColor: `${cm.color}1A`, color: cm.color }}>{cm.label}</span>
                  </div>
                  <div className="text-sm text-gray-800">{c.text}</div>
                  <div className="mt-0.5 truncate text-[11px] text-gray-400" title={c.selector}>📍 {c.label}</div>
                  <div className="mt-1.5 flex gap-1 border-t border-gray-50 pt-1.5">
                    <button onClick={() => toggleResolved(c.id)} className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-gray-500 hover:bg-gray-100">
                      {c.status === "open" ? <Check size={12} /> : <RotateCcw size={12} />}
                      {c.status === "open" ? "ปิดงาน" : "เปิดใหม่"}
                    </button>
                    <button onClick={() => removeComment(c.id)} className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-gray-400 hover:text-red-500">
                      <Trash2 size={12} /> ลบ
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* composer */}
      <Modal
        open={!!pendingPick}
        onClose={() => setPendingPick(null)}
        title="เพิ่มคอมเมนต์"
        subtitle={pendingPick?.label}
      >
        <div className="space-y-3 p-5">
          <textarea
            autoFocus
            className="input min-h-[90px] resize-none"
            placeholder="อยากให้แก้อะไรกับองค์ประกอบนี้…"
            value={cText}
            onChange={(e) => setCText(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <select className="input" value={cCat} onChange={(e) => setCCat(e.target.value as CommentCategory)}>
              {Object.entries(CATEGORY_META).map(([k, m]) => (
                <option key={k} value={k}>{m.label}</option>
              ))}
            </select>
            <select className="input" value={cPri} onChange={(e) => setCPri(e.target.value as CommentPriority)}>
              {(["high", "medium", "low"] as CommentPriority[]).map((p) => (
                <option key={p} value={p}>ความสำคัญ: {PRIORITY_META[p].label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-5 py-3">
          <button className="btn-ghost mr-auto" onClick={() => setPendingPick(null)}>
            ยกเลิก
          </button>
          <button className="btn-ghost" onClick={submitComment}>
            บันทึก
          </button>
          <button
            className="btn-primary"
            disabled={busy}
            onClick={runFixForPick}
            title="บันทึกคอมเมนต์ + ให้ AI แก้องค์ประกอบนี้ทันที"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            บันทึก + ปรับด้วย AI
          </button>
        </div>
      </Modal>

      {/* paste HTML */}
      <Modal open={pasteOpen} onClose={() => setPasteOpen(false)} title="วาง HTML" size="lg">
        <div className="p-5">
          <textarea
            className="h-72 w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-xs outline-none"
            placeholder="วางโค้ด HTML ของ mockup ที่นี่…"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">
          <button className="btn-ghost" onClick={() => setPasteOpen(false)}>ยกเลิก</button>
          <button
            className="btn-primary"
            onClick={() => {
              if (!pasteText.trim()) return toast("ยังไม่มีโค้ด", "error");
              setPasteOpen(false);
              loadNew(pasteText, "HTML ที่วาง");
            }}
          >
            ใช้ HTML นี้
          </button>
        </div>
      </Modal>

      {/* versions manager */}
      <Modal
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        title="เวอร์ชัน HTML"
        subtitle="บันทึกสแนปช็อต และสลับไปมาระหว่างเวอร์ชัน"
        size="lg"
      >
        <div className="space-y-4 p-5">
          <div className="flex gap-2">
            <input
              className="input"
              placeholder="ตั้งชื่อเวอร์ชัน (เว้นว่างได้)"
              value={newVersionName}
              onChange={(e) => setNewVersionName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  saveVersion(newVersionName, shown);
                  setNewVersionName("");
                  toast("บันทึกเวอร์ชันแล้ว", "success");
                }
              }}
            />
            <button
              className="btn-primary shrink-0"
              onClick={() => {
                saveVersion(newVersionName, shown);
                setNewVersionName("");
                toast("บันทึกเวอร์ชันแล้ว", "success");
              }}
            >
              <Save size={15} /> บันทึกเวอร์ชันปัจจุบัน
            </button>
          </div>

          <button
            className="btn-ghost w-full"
            disabled={exporting}
            onClick={exportAll}
            title="รวม current + ทุกเวอร์ชัน + REVIEW.md เป็นไฟล์ zip เดียว"
          >
            {exporting ? <Loader2 size={15} className="animate-spin" /> : <Package size={15} />}
            ส่งออก HTML ทุกเวอร์ชัน + REVIEW.md (.zip)
          </button>

          <div className="max-h-[52vh] space-y-1.5 overflow-y-auto">
            {versions.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-400">
                ยังไม่มีเวอร์ชันที่บันทึก — กด “บันทึกเวอร์ชันปัจจุบัน”
              </div>
            )}
            {[...versions].reverse().map((v) => (
              <div key={v.id} className="flex items-center gap-2 rounded-xl border border-gray-100 px-3 py-2">
                <Layers size={16} className="shrink-0 text-ploy" />
                <div className="min-w-0 flex-1">
                  <input
                    className="w-full bg-transparent text-sm font-medium text-gray-800 outline-none focus:text-ploy"
                    value={v.name}
                    onChange={(e) => renameVersion(v.id, e.target.value)}
                  />
                  <div className="text-[11px] text-gray-400">
                    {new Date(v.createdAt).toLocaleString("th-TH")} · {(v.html.length / 1024).toFixed(0)} KB
                  </div>
                </div>
                <button
                  className="btn-ghost !py-1.5 text-xs"
                  onClick={() => {
                    loadVersion(v.id);
                    setProposed(null);
                    setVersionsOpen(false);
                    toast(`สลับไปใช้ "${v.name}" แล้ว`, "success");
                  }}
                >
                  <RotateCcw size={13} /> สลับมาใช้
                </button>
                <button
                  className="grid h-8 w-8 place-items-center rounded-lg text-gray-400 hover:text-red-500"
                  onClick={() => confirm(`ลบ "${v.name}"?`) && deleteVersion(v.id)}
                  title="ลบเวอร์ชัน"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
