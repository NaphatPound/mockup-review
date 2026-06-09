"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Mic, MicOff, StopCircle, Save, X, MousePointerClick } from "lucide-react";
import { useComments } from "@/lib/comments/store";
import { useUi } from "@/lib/ui";
import {
  COMMENT_UI,
  getCssSelector,
  getElementLabel,
  topElementExcludingUi,
} from "@/lib/comments/selector";
import {
  CATEGORY_META,
  type CommentCategory,
  type CommentPriority,
  type ElementRef,
  type TranscriptSeg,
} from "@/lib/comments/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Web Speech API is not in the standard TS lib; access via any.
type SR = any;
function getSR(): { new (): SR } | null {
  if (typeof window === "undefined") return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

function pickMime(): string {
  const c = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  return (
    c.find((t) => {
      try {
        return typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t);
      } catch {
        return false;
      }
    }) || ""
  );
}

const fmt = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function RecordController() {
  const pathname = usePathname();
  const recordRequested = useComments((s) => s.recordRequested);
  const clearRecordRequest = useComments((s) => s.clearRecordRequest);
  const recording = useComments((s) => s.recording);
  const setRecording = useComments((s) => s.setRecording);
  const pendingRec = useComments((s) => s.pendingRec);
  const setPendingRec = useComments((s) => s.setPendingRec);
  const addRecordingComment = useComments((s) => s.addRecordingComment);
  const role = useComments((s) => s.role);
  const toast = useUi((s) => s.toast);

  const recRef = useRef<MediaRecorder | null>(null);
  const startingRef = useRef(false);
  const streamsRef = useRef<MediaStream[]>([]);
  const chunksRef = useRef<Blob[]>([]);
  const startRef = useRef(0);
  const pageAtStartRef = useRef("");
  const refsRef = useRef<ElementRef[]>([]);
  const hasAudioRef = useRef(false);
  const videoElRef = useRef<HTMLVideoElement>(null);
  const recognitionRef = useRef<SR | null>(null);
  const transcriptSegRef = useRef<TranscriptSeg[]>([]);
  const interimRef = useRef<{ t: number; text: string } | null>(null);
  const interimStartRef = useRef<number | null>(null);
  const [liveCaption, setLiveCaption] = useState("");

  // push any in-progress (not-yet-finalized) speech so the tail is never lost
  const flushInterim = () => {
    const it = interimRef.current;
    if (it && it.text.trim()) transcriptSegRef.current.push({ t: it.t, text: it.text.trim() });
    interimRef.current = null;
    interimStartRef.current = null;
  };

  const [elapsed, setElapsed] = useState(0);
  const [hoverRect, setHoverRect] = useState<DOMRect | null>(null);
  const [flash, setFlash] = useState<DOMRect | null>(null);
  const [refCount, setRefCount] = useState(0);

  const [text, setText] = useState("");
  const [category, setCategory] = useState<CommentCategory>("ux");
  const [priority, setPriority] = useState<CommentPriority>("medium");
  const [saving, setSaving] = useState(false);

  // live speech-to-text alongside the recording (Chrome/Edge; th-TH)
  const startSTT = () => {
    if (!hasAudioRef.current) return; // no mic → no transcript
    const SRClass = getSR();
    if (!SRClass) return; // browser without Web Speech API
    try {
      const r: SR = new SRClass();
      r.lang = "th-TH";
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e: any) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          const txt: string = res[0]?.transcript ?? "";
          if (res.isFinal) {
            const text = txt.trim();
            if (text) {
              // stamp at the utterance START (when interim first appeared), not now
              const t = interimStartRef.current ?? Date.now() - startRef.current;
              transcriptSegRef.current.push({ t, text });
            }
            interimRef.current = null;
            interimStartRef.current = null;
            setLiveCaption("");
          } else {
            interim += txt;
          }
        }
        if (interim.trim()) {
          if (interimStartRef.current == null) interimStartRef.current = Date.now() - startRef.current;
          interimRef.current = { t: interimStartRef.current, text: interim };
          setLiveCaption(interim);
        }
      };
      r.onend = () => {
        // continuous recognition stops on silence — keep the tail and restart
        flushInterim();
        if (recRef.current && recRef.current.state === "recording") {
          try {
            r.start();
          } catch {
            /* already started */
          }
        }
      };
      r.onerror = () => {};
      recognitionRef.current = r;
      r.start();
    } catch {
      /* STT unavailable */
    }
  };

  const start = async () => {
    if (recording || startingRef.current) return; // guard against double-start
    startingRef.current = true;
    try {
      await startInner();
    } finally {
      startingRef.current = false;
    }
  };

  const startInner = async () => {
    const md = navigator.mediaDevices;
    if (!md?.getDisplayMedia || typeof MediaRecorder === "undefined") {
      toast("เบราว์เซอร์นี้ไม่รองรับการบันทึกหน้าจอ", "error");
      return;
    }
    let screen: MediaStream;
    try {
      screen = await md.getDisplayMedia({
        video: true,
        audio: false,
        preferCurrentTab: true,
      } as MediaStreamConstraints);
    } catch (e) {
      if ((e as Error).name !== "NotAllowedError")
        toast(`เริ่มบันทึกไม่สำเร็จ: ${(e as Error).message}`, "error");
      return;
    }
    let mic: MediaStream | null = null;
    try {
      mic = await md.getUserMedia({ audio: true });
    } catch {
      toast("ไม่ได้อนุญาตไมโครโฟน — บันทึกเฉพาะภาพหน้าจอ", "info");
    }
    hasAudioRef.current = !!mic;
    streamsRef.current = [screen, ...(mic ? [mic] : [])];
    const combined = new MediaStream([
      ...screen.getVideoTracks(),
      ...(mic ? mic.getAudioTracks() : []),
    ]);
    const mime = pickMime();
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(combined, mime ? { mimeType: mime } : undefined);
    } catch (e) {
      streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      toast(`บันทึกไม่สำเร็จ: ${(e as Error).message}`, "error");
      return;
    }
    chunksRef.current = [];
    refsRef.current = [];
    transcriptSegRef.current = [];
    interimRef.current = null;
    interimStartRef.current = null;
    setLiveCaption("");
    setRefCount(0);
    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    rec.onstop = () => {
      flushInterim(); // capture the last words spoken right before stopping
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
      const segs = transcriptSegRef.current.slice().sort((a, b) => a.t - b.t);
      const usedMime = mime || "video/webm";
      const blob = new Blob(chunksRef.current, { type: usedMime });
      const url = URL.createObjectURL(blob);
      setPendingRec({
        url,
        blob,
        durationMs: Date.now() - startRef.current,
        mime: usedMime,
        hasAudio: hasAudioRef.current,
        refs: refsRef.current.slice(),
        page: pageAtStartRef.current,
        transcript: segs.map((s) => s.text).join(" "),
        transcriptSegments: segs,
      });
      streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      streamsRef.current = [];
      setLiveCaption("");
      setRecording(false);
    };
    // user clicks the browser's "Stop sharing" bar
    screen.getVideoTracks()[0].onended = () => {
      if (rec.state !== "inactive") rec.stop();
    };
    recRef.current = rec;
    startRef.current = Date.now();
    pageAtStartRef.current = pathname;
    rec.start(1000);
    setRecording(true);
    startSTT();
    toast("เริ่มบันทึกหน้าจอ — คลิกองค์ประกอบเพื่อบันทึกอ้างอิง", "success");
  };

  const stop = () => {
    if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
  };

  // start when the toolbar requests it
  useEffect(() => {
    if (recordRequested) {
      clearRecordRequest();
      start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordRequested]);

  // on unmount, always stop live tracks so the screen/mic indicator clears
  useEffect(
    () => () => {
      if (recRef.current) recRef.current.onstop = null; // avoid stray Blob/URL
      recRef.current = null;
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
      streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      streamsRef.current = [];
    },
    [],
  );

  // highlight + ref logging + timer while recording
  useEffect(() => {
    if (!recording) {
      setElapsed(0);
      setHoverRect(null);
      return;
    }
    const tick = window.setInterval(() => setElapsed(Date.now() - startRef.current), 500);
    const move = (e: MouseEvent) => {
      const el = topElementExcludingUi(e.clientX, e.clientY);
      setHoverRect(el ? el.getBoundingClientRect() : null);
    };
    const click = (e: MouseEvent) => {
      const t = e.target as Element;
      if (t.closest(COMMENT_UI)) return; // our own controls
      const el = topElementExcludingUi(e.clientX, e.clientY);
      if (!el) return;
      const { label } = getElementLabel(el);
      refsRef.current.push({
        label,
        selector: getCssSelector(el),
        page: pathname,
        t: Date.now() - startRef.current,
      });
      setRefCount(refsRef.current.length);
      const r = el.getBoundingClientRect();
      setFlash(r);
      window.setTimeout(() => setFlash(null), 600);
      toast(`อ้างอิง: ${label}`, "info");
      // NOTE: no preventDefault — the app stays fully usable during recording
    };
    document.addEventListener("mousemove", move, true);
    document.addEventListener("click", click, true);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("mousemove", move, true);
      document.removeEventListener("click", click, true);
    };
  }, [recording, pathname, toast]);

  const discard = () => {
    if (pendingRec) URL.revokeObjectURL(pendingRec.url);
    setPendingRec(null);
    setText("");
  };

  const save = async () => {
    if (!pendingRec) return;
    setSaving(true);
    const url = pendingRec.url;
    try {
      await addRecordingComment({ text, category, priority });
      URL.revokeObjectURL(url);
      toast("บันทึกคอมเมนต์วิดีโอแล้ว", "success");
      setText("");
    } catch (e) {
      toast(`บันทึกไม่สำเร็จ: ${(e as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const seekTo = (ms: number) => {
    const v = videoElRef.current;
    if (v) {
      v.currentTime = ms / 1000;
      v.play().catch(() => {});
    }
  };

  return (
    <>
      {/* live highlight (recorded into the video) */}
      {recording && hoverRect && (
        <div
          data-comment-ui
          className="pointer-events-none fixed z-[78] rounded-md ring-2 ring-ploy"
          style={{
            left: hoverRect.left,
            top: hoverRect.top,
            width: hoverRect.width,
            height: hoverRect.height,
            background: "rgba(241,85,108,0.10)",
          }}
        />
      )}
      {recording && flash && (
        <div
          data-comment-ui
          className="pointer-events-none fixed z-[78] rounded-md ring-4 ring-emerald-400"
          style={{ left: flash.left, top: flash.top, width: flash.width, height: flash.height }}
        />
      )}

      {/* live caption */}
      {recording && liveCaption && (
        <div
          data-comment-ui
          className="pointer-events-none fixed left-1/2 top-16 z-[79] max-w-xl -translate-x-1/2 rounded-lg bg-black/70 px-3 py-1.5 text-center text-sm text-white"
        >
          {liveCaption}
        </div>
      )}

      {/* recording control pill */}
      {recording && (
        <div
          data-comment-ui
          className="fixed left-1/2 top-3 z-[79] flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#1f2430] px-4 py-2 text-sm text-white shadow-soft ring-1 ring-white/10"
        >
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            <span className="font-mono">{fmt(elapsed)}</span>
          </span>
          <span className="flex items-center gap-1 text-xs text-gray-300">
            {hasAudioRef.current ? <Mic size={13} /> : <MicOff size={13} className="text-amber-400" />}
            <MousePointerClick size={13} /> {refCount} อ้างอิง
          </span>
          <button
            onClick={stop}
            className="flex items-center gap-1.5 rounded-full bg-red-500 px-3 py-1 text-xs font-medium hover:bg-red-600"
          >
            <StopCircle size={15} /> หยุดบันทึก
          </button>
        </div>
      )}

      {/* review + save modal */}
      {pendingRec && (
        <div data-comment-ui className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="animate-fade absolute inset-0 bg-black/60" onClick={discard} />
          <div className="animate-pop relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-soft">
            <div className="flex items-center justify-between bg-[#262b36] px-5 py-3 text-white">
              <h3 className="flex items-center gap-2 font-semibold">
                🎥 บันทึกหน้าจอ ({fmt(pendingRec.durationMs)})
                {pendingRec.hasAudio ? (
                  <Mic size={15} className="text-emerald-400" />
                ) : (
                  <MicOff size={15} className="text-amber-400" />
                )}
              </h3>
              <button onClick={discard} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10">
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-3 overflow-y-auto p-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <video
                  ref={videoElRef}
                  src={pendingRec.url}
                  controls
                  className="w-full rounded-lg bg-black"
                />
              </div>
              <div className="min-h-0 sm:col-span-1">
                <div className="mb-1 text-xs font-medium text-gray-500">
                  องค์ประกอบที่อ้างอิง ({pendingRec.refs.length})
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-gray-100 p-1">
                  {pendingRec.refs.length === 0 && (
                    <div className="p-3 text-center text-xs text-gray-400">
                      ไม่มี — คลิกองค์ประกอบระหว่างบันทึกเพื่อเก็บชื่อ
                    </div>
                  )}
                  {pendingRec.refs.map((r, i) => (
                    <button
                      key={i}
                      onClick={() => seekTo(r.t)}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-ploy-50"
                    >
                      <span className="truncate text-gray-700">{r.label}</span>
                      <span className="shrink-0 font-mono text-ploy">{fmt(r.t)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {(pendingRec.transcript || pendingRec.transcriptSegments.length > 0) && (
              <div className="border-t border-gray-100 px-4 py-3">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-gray-500">
                  <Mic size={13} className="text-emerald-500" /> ถอดเสียง (Transcript)
                </div>
                <div className="max-h-24 overflow-y-auto rounded-lg bg-gray-50 p-2 text-sm leading-relaxed text-gray-700">
                  {pendingRec.transcriptSegments.length > 0 ? (
                    pendingRec.transcriptSegments.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => seekTo(s.t)}
                        className="mr-1 inline text-left hover:text-ploy"
                      >
                        <span className="font-mono text-[10px] text-ploy">[{fmt(s.t)}]</span> {s.text}{" "}
                      </button>
                    ))
                  ) : (
                    <span>{pendingRec.transcript}</span>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 p-3">
              <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">{role}</span>
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="คำอธิบายคอมเมนต์ (ไม่บังคับ)…"
                className="min-w-[180px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-ploy focus:ring-2 focus:ring-ploy-100"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommentCategory)}
                className="rounded-lg border border-gray-200 px-2 py-2 text-sm outline-none"
              >
                {Object.entries(CATEGORY_META).map(([k, m]) => (
                  <option key={k} value={k}>{m.label}</option>
                ))}
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as CommentPriority)}
                className="rounded-lg border border-gray-200 px-2 py-2 text-sm outline-none"
              >
                <option value="high">สูง</option>
                <option value="medium">กลาง</option>
                <option value="low">ต่ำ</option>
              </select>
              <button onClick={discard} className="rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-100">
                ทิ้ง
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="flex items-center gap-1.5 rounded-lg bg-ploy px-4 py-2 text-sm font-medium text-white hover:bg-ploy-600 disabled:opacity-50"
              >
                <Save size={15} /> {saving ? "กำลังบันทึก…" : "บันทึก"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
