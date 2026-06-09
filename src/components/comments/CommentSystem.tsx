"use client";

import { useCommentsReady, useComments } from "@/lib/comments/store";
import { CommentLayer } from "./CommentLayer";
import { CommentToolbar } from "./CommentToolbar";
import { CommentPanel } from "./CommentPanel";
import { ScreenshotEditor } from "./ScreenshotEditor";
import { RecordController } from "./RecordController";

/** Mounted once in the app shell. Gates on client hydration to avoid SSR mismatch. */
export function CommentSystem() {
  const ready = useCommentsReady();
  const hideUi = useComments((s) => s.hideUi);
  if (!ready) return null;
  // While a real screenshot is being grabbed, hide our overlay so it isn't in
  // the shot (display:none keeps components mounted so the capture flow lives on).
  return (
    <div className={hideUi ? "hidden" : "contents"}>
      <CommentLayer />
      <CommentToolbar />
      <CommentPanel />
      <ScreenshotEditor />
      <RecordController />
    </div>
  );
}
