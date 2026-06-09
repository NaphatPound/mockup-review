"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  X,
  Pencil,
  Square,
  Circle,
  ArrowUpRight,
  Type,
  Undo2,
  Trash2,
  Save,
} from "lucide-react";
import { useComments } from "@/lib/comments/store";
import { useUi } from "@/lib/ui";
import { CATEGORY_META, type CommentCategory, type CommentPriority } from "@/lib/comments/types";

type Tool = "pen" | "rect" | "ellipse" | "arrow" | "text";
type Pt = { x: number; y: number };
type Shape =
  | { type: "pen"; color: string; width: number; points: Pt[] }
  | { type: "rect"; color: string; width: number; x: number; y: number; w: number; h: number }
  | { type: "ellipse"; color: string; width: number; x: number; y: number; w: number; h: number }
  | { type: "arrow"; color: string; width: number; x1: number; y1: number; x2: number; y2: number }
  | { type: "text"; color: string; size: number; x: number; y: number; text: string };

const TOOLS: { tool: Tool; icon: typeof Pencil; label: string }[] = [
  { tool: "pen", icon: Pencil, label: "วาด" },
  { tool: "rect", icon: Square, label: "สี่เหลี่ยม" },
  { tool: "ellipse", icon: Circle, label: "วงกลม" },
  { tool: "arrow", icon: ArrowUpRight, label: "ลูกศร" },
  { tool: "text", icon: Type, label: "ข้อความ" },
];
const COLORS = ["#EF4444", "#F59E0B", "#FACC15", "#22C55E", "#3B82F6", "#111827", "#FFFFFF"];
const WIDTHS = [3, 6, 11];

function drawShape(ctx: CanvasRenderingContext2D, s: Shape) {
  ctx.strokeStyle = s.type === "text" ? s.color : s.color;
  ctx.fillStyle = s.color;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (s.type === "text") {
    ctx.font = `600 ${s.size}px -apple-system, "Noto Sans Thai", sans-serif`;
    ctx.textBaseline = "top";
    // readable backing
    ctx.lineWidth = Math.max(3, s.size / 6);
    ctx.strokeStyle = s.color === "#FFFFFF" ? "#111827" : "#FFFFFF";
    ctx.strokeText(s.text, s.x, s.y);
    ctx.fillStyle = s.color;
    ctx.fillText(s.text, s.x, s.y);
    return;
  }
  ctx.lineWidth = s.width;
  if (s.type === "pen") {
    ctx.beginPath();
    s.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  } else if (s.type === "rect") {
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  } else if (s.type === "ellipse") {
    ctx.beginPath();
    ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, Math.abs(s.w / 2), Math.abs(s.h / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (s.type === "arrow") {
    const { x1, y1, x2, y2 } = s;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 10 + s.width * 2;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6), y2 - head * Math.sin(ang - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6), y2 - head * Math.sin(ang + Math.PI / 6));
    ctx.stroke();
  }
}

export function ScreenshotEditor() {
  const pathname = usePathname();
  const captureImage = useComments((s) => s.captureImage);
  const closeCapture = useComments((s) => s.closeCapture);
  const addScreenshotComment = useComments((s) => s.addScreenshotComment);
  const role = useComments((s) => s.role);
  const toast = useUi((s) => s.toast);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const drawingRef = useRef<Shape | null>(null);

  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(WIDTHS[1]);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [ready, setReady] = useState(false);
  const [textInput, setTextInput] = useState<{ cx: number; cy: number; left: number; top: number } | null>(null);
  const [textVal, setTextVal] = useState("");

  const [text, setText] = useState("");
  const [category, setCategory] = useState<CommentCategory>("ux");
  const [priority, setPriority] = useState<CommentPriority>("medium");

  // load the captured image
  useEffect(() => {
    if (!captureImage) {
      setShapes([]);
      setReady(false);
      setText("");
      drawingRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const cv = canvasRef.current;
      if (cv) {
        cv.width = img.naturalWidth;
        cv.height = img.naturalHeight;
      }
      setReady(true);
    };
    img.src = captureImage;
  }, [captureImage]);

  const redraw = useCallback(() => {
    const cv = canvasRef.current;
    const img = imgRef.current;
    if (!cv || !img) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    for (const s of shapes) drawShape(ctx, s);
    if (drawingRef.current) drawShape(ctx, drawingRef.current);
  }, [shapes]);

  useEffect(() => {
    if (ready) redraw();
  }, [ready, shapes, redraw]);

  if (!captureImage) return null;

  const toCanvas = (e: React.PointerEvent): Pt => {
    const cv = canvasRef.current!;
    const r = cv.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * cv.width, y: ((e.clientY - r.top) / r.height) * cv.height };
  };

  const onDown = (e: React.PointerEvent) => {
    if (textInput) return;
    const p = toCanvas(e);
    if (tool === "text") {
      const wr = wrapRef.current!.getBoundingClientRect();
      setTextInput({ cx: p.x, cy: p.y, left: e.clientX - wr.left, top: e.clientY - wr.top });
      setTextVal("");
      return;
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (tool === "pen") drawingRef.current = { type: "pen", color, width, points: [p] };
    else if (tool === "rect") drawingRef.current = { type: "rect", color, width, x: p.x, y: p.y, w: 0, h: 0 };
    else if (tool === "ellipse") drawingRef.current = { type: "ellipse", color, width, x: p.x, y: p.y, w: 0, h: 0 };
    else if (tool === "arrow") drawingRef.current = { type: "arrow", color, width, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    redraw();
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drawingRef.current;
    if (!d) return;
    const p = toCanvas(e);
    if (d.type === "pen") d.points.push(p);
    else if (d.type === "rect" || d.type === "ellipse") {
      d.w = p.x - d.x;
      d.h = p.y - d.y;
    } else if (d.type === "arrow") {
      d.x2 = p.x;
      d.y2 = p.y;
    }
    redraw();
  };

  const onUp = () => {
    const d = drawingRef.current;
    drawingRef.current = null;
    if (!d) return;
    // ignore zero-size accidental clicks
    const tiny =
      (d.type === "rect" || d.type === "ellipse") && Math.abs(d.w) < 4 && Math.abs(d.h) < 4;
    const pinPen = d.type === "pen" && d.points.length < 2;
    const tinyArrow = d.type === "arrow" && Math.hypot(d.x2 - d.x1, d.y2 - d.y1) < 4;
    if (tiny || pinPen || tinyArrow) {
      redraw();
      return;
    }
    setShapes((s) => [...s, d]);
  };

  const commitText = () => {
    if (textInput && textVal.trim()) {
      setShapes((s) => [
        ...s,
        { type: "text", color, size: 16 + width * 4, x: textInput.cx, y: textInput.cy, text: textVal.trim() },
      ]);
    }
    setTextInput(null);
    setTextVal("");
  };

  const save = () => {
    const cv = canvasRef.current;
    if (!ready || !imgRef.current || !cv) return; // never export an unloaded/blank canvas
    redraw(); // ensure latest frame painted
    // Downscale very large captures + JPEG to keep the persisted data URL small.
    const MAX_W = 1400;
    let dataUrl: string;
    if (cv.width > MAX_W) {
      const off = document.createElement("canvas");
      off.width = MAX_W;
      off.height = Math.round((cv.height * MAX_W) / cv.width);
      off.getContext("2d")?.drawImage(cv, 0, 0, off.width, off.height);
      dataUrl = off.toDataURL("image/jpeg", 0.85);
    } else {
      dataUrl = cv.toDataURL("image/jpeg", 0.85);
    }
    addScreenshotComment({ page: pathname, image: dataUrl, text, category, priority });
    toast("บันทึกคอมเมนต์ภาพหน้าจอแล้ว", "success");
  };

  const displayScale = (() => {
    const cv = canvasRef.current;
    if (!cv) return 1;
    const r = cv.getBoundingClientRect();
    return r.width ? r.width / cv.width : 1;
  })();

  return (
    <div data-comment-ui className="fixed inset-0 z-[80] flex flex-col bg-[#1f2430]">
      {/* top toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-white">
        <span className="mr-1 flex items-center gap-1.5 font-semibold">
          <Pencil size={16} className="text-ploy-300" /> ใส่คำอธิบายบนภาพ
        </span>
        <div className="flex gap-1 rounded-lg bg-white/10 p-1">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.tool}
                onClick={() => setTool(t.tool)}
                title={t.label}
                className={`grid h-8 w-8 place-items-center rounded-md transition ${
                  tool === t.tool ? "bg-ploy text-white" : "text-gray-300 hover:bg-white/10"
                }`}
              >
                <Icon size={16} />
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-white/10 p-1">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`h-6 w-6 rounded-full ring-2 transition ${color === c ? "ring-white" : "ring-transparent"}`}
              style={{ backgroundColor: c, boxShadow: c === "#FFFFFF" ? "inset 0 0 0 1px #ccc" : undefined }}
            />
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-white/10 p-1">
          {WIDTHS.map((w) => (
            <button
              key={w}
              onClick={() => setWidth(w)}
              className={`grid h-8 w-8 place-items-center rounded-md ${width === w ? "bg-ploy" : "hover:bg-white/10"}`}
            >
              <span className="rounded-full bg-white" style={{ width: w + 2, height: w + 2 }} />
            </button>
          ))}
        </div>
        <button
          onClick={() => setShapes((s) => s.slice(0, -1))}
          className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-sm hover:bg-white/15"
        >
          <Undo2 size={15} /> ย้อนกลับ
        </button>
        <button
          onClick={() => setShapes([])}
          className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-sm hover:bg-white/15"
        >
          <Trash2 size={15} /> ล้าง
        </button>
        <button
          onClick={closeCapture}
          className="ml-auto grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10"
          title="ปิด"
        >
          <X size={18} />
        </button>
      </div>

      {/* canvas area */}
      <div className="flex-1 overflow-auto p-4">
        <div ref={wrapRef} className="relative mx-auto w-fit">
          <canvas
            ref={canvasRef}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            className="block max-w-full rounded-lg shadow-2xl ring-1 ring-white/10"
            style={{ height: "auto", cursor: tool === "text" ? "text" : "crosshair", touchAction: "none" }}
          />
          {textInput && (
            <input
              autoFocus
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              onBlur={commitText}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitText();
                if (e.key === "Escape") {
                  setTextInput(null);
                  setTextVal("");
                }
              }}
              placeholder="พิมพ์ข้อความ…"
              className="absolute z-10 rounded border-2 border-ploy bg-white/95 px-1.5 py-0.5 font-semibold text-gray-900 outline-none"
              style={{
                left: textInput.left,
                top: textInput.top,
                color,
                fontSize: Math.max(12, (16 + width * 4) * displayScale),
              }}
            />
          )}
        </div>
      </div>

      {/* bottom: comment fields */}
      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 bg-[#262b36] p-3">
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white">{role}</span>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="คำอธิบายคอมเมนต์ (ไม่บังคับ)…"
          className="min-w-[200px] flex-1 rounded-lg border-0 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-ploy"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as CommentCategory)}
          className="rounded-lg border-0 bg-white/10 px-2 py-2 text-sm text-white outline-none"
        >
          {Object.entries(CATEGORY_META).map(([k, m]) => (
            <option key={k} value={k} className="text-gray-800">
              {m.label}
            </option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as CommentPriority)}
          className="rounded-lg border-0 bg-white/10 px-2 py-2 text-sm text-white outline-none"
        >
          <option value="high" className="text-gray-800">สูง</option>
          <option value="medium" className="text-gray-800">กลาง</option>
          <option value="low" className="text-gray-800">ต่ำ</option>
        </select>
        <button onClick={closeCapture} className="rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-white/10">
          ยกเลิก
        </button>
        <button
          onClick={save}
          disabled={!ready}
          className="flex items-center gap-1.5 rounded-lg bg-ploy px-4 py-2 text-sm font-medium text-white hover:bg-ploy-600 disabled:opacity-50"
        >
          <Save size={15} /> บันทึก
        </button>
      </div>
    </div>
  );
}
