"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquarePlus, History, MousePointerClick, Camera, Loader2, Video, Wand2 } from "lucide-react";
import { useComments } from "@/lib/comments/store";
import { useUi } from "@/lib/ui";
import { ROLE_META, type ReviewRole } from "@/lib/comments/types";

export function CommentToolbar() {
  const enabled = useComments((s) => s.enabled);
  const toggleEnabled = useComments((s) => s.toggleEnabled);
  const role = useComments((s) => s.role);
  const setRole = useComments((s) => s.setRole);
  const comments = useComments((s) => s.comments);
  const setPanelOpen = useComments((s) => s.setPanelOpen);
  const panelOpen = useComments((s) => s.panelOpen);
  const openCapture = useComments((s) => s.openCapture);
  const setHideUi = useComments((s) => s.setHideUi);
  const requestRecord = useComments((s) => s.requestRecord);
  const recording = useComments((s) => s.recording);
  const recordRequested = useComments((s) => s.recordRequested);
  const toast = useUi((s) => s.toast);
  const [capturing, setCapturing] = useState(false);

  const openCount = comments.filter((c) => c.status === "open").length;

  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

  // Real pixel-accurate screenshot via the Screen Capture API (getDisplayMedia).
  const capture = async () => {
    const md = navigator.mediaDevices;
    if (!md?.getDisplayMedia) {
      toast("เบราว์เซอร์นี้ไม่รองรับการถ่ายภาพหน้าจอจริง", "error");
      return;
    }
    setCapturing(true);
    let stream: MediaStream | null = null;
    try {
      // preferCurrentTab (Chromium) defaults the picker to this tab.
      stream = await md.getDisplayMedia({
        video: true,
        audio: false,
        preferCurrentTab: true,
      } as MediaStreamConstraints);
    } catch (e) {
      setCapturing(false);
      if ((e as Error).name !== "NotAllowedError") {
        toast(`ถ่ายภาพหน้าจอไม่สำเร็จ: ${(e as Error).message}`, "error");
      }
      return; // user cancelled the picker → silent
    }
    try {
      // hide our overlay, then wait for repaint AND the capture pipeline to
      // reflect it before grabbing (otherwise the toolbar can leak into the shot)
      setHideUi(true);
      await new Promise((r) => setTimeout(r, 250));
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play().catch(() => {});
      for (let i = 0; i < 30 && !video.videoWidth; i++) await nextFrame();
      if (!video.videoWidth || !video.videoHeight) {
        video.pause();
        video.srcObject = null;
        toast("ถ่ายภาพหน้าจอไม่สำเร็จ: เฟรมยังไม่พร้อม ลองอีกครั้ง", "error");
        return; // finally{} stops tracks + restores the overlay
      }
      const w = video.videoWidth;
      const h = video.videoHeight;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL("image/png");
      video.pause();
      video.srcObject = null;
      // warn if the user shared a different window/screen instead of this tab
      const surface = (
        stream.getVideoTracks()[0]?.getSettings() as MediaTrackSettings & { displaySurface?: string }
      )?.displaySurface;
      if (surface && surface !== "browser") {
        toast("หมายเหตุ: ภาพนี้มาจากหน้าต่าง/หน้าจออื่น ไม่ใช่แท็บนี้", "info");
      }
      openCapture(dataUrl);
    } catch (e) {
      toast(`ถ่ายภาพหน้าจอไม่สำเร็จ: ${(e as Error).message}`, "error");
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      setHideUi(false);
      setCapturing(false);
    }
  };

  if (panelOpen) return null; // panel has its own controls
  if (recording) return null; // RecordController shows its own control while recording

  return (
    <div
      data-comment-ui
      className="fixed bottom-5 right-5 z-[58] flex items-center gap-1.5 rounded-full bg-white p-1.5 shadow-soft ring-1 ring-black/10"
    >
      <select
        aria-label="บทบาทผู้รีวิว"
        value={role}
        onChange={(e) => setRole(e.target.value as ReviewRole)}
        className="cursor-pointer rounded-full border-0 bg-gray-100 py-1.5 pl-3 pr-7 text-sm font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-ploy-200"
        style={{ color: ROLE_META[role].color }}
        title={`รีวิวในบทบาท ${ROLE_META[role].desc}`}
      >
        {(Object.keys(ROLE_META) as ReviewRole[]).map((r) => (
          <option key={r} value={r}>
            {r} · {ROLE_META[r].desc}
          </option>
        ))}
      </select>

      <button
        onClick={toggleEnabled}
        className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${
          enabled ? "bg-ploy text-white shadow-sm" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
        }`}
        title="เปิด/ปิดโหมดคอมเมนต์"
      >
        {enabled ? <MousePointerClick size={17} /> : <MessageSquarePlus size={17} />}
        {enabled ? "กำลังคอมเมนต์" : "คอมเมนต์"}
      </button>

      <button
        onClick={capture}
        disabled={capturing}
        className="grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-60"
        title="ถ่ายภาพหน้าจอแล้วใส่คำอธิบาย"
      >
        {capturing ? <Loader2 size={17} className="animate-spin" /> : <Camera size={17} />}
      </button>

      <button
        onClick={requestRecord}
        disabled={recordRequested}
        className="grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-60"
        title="บันทึกหน้าจอ + เสียงไมค์ (พร้อมไฮไลต์องค์ประกอบ)"
      >
        {recordRequested ? <Loader2 size={17} className="animate-spin" /> : <Video size={17} />}
      </button>

      <Link
        href="/studio"
        className="grid h-9 w-9 place-items-center rounded-full bg-ploy-50 text-ploy-700 hover:bg-ploy-100"
        title="เปิด Mockup Studio (เต็มจอ)"
      >
        <Wand2 size={17} />
      </Link>

      <button
        onClick={() => setPanelOpen(true)}
        className="relative grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200"
        title="ประวัติคอมเมนต์"
      >
        <History size={17} />
        {openCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-ploy px-1 text-[10px] font-bold text-white">
            {openCount}
          </span>
        )}
      </button>
    </div>
  );
}
