// Render a PLOY (React) route in a hidden same-origin iframe and snapshot it into
// a single standalone HTML document (DOM + inlined CSS) for the Mockup Studio.
// The snapshot is a static visual twin: interactivity/scripts are stripped, and
// fonts/assets under /_next won't load inside the sandboxed studio iframe
// (system-font fallback), which is fine for a mockup.

export function captureRouteToHtml(
  path: string,
  opts?: { width?: number; wait?: number },
): Promise<string> {
  return new Promise((resolve, reject) => {
    const width = opts?.width ?? 1280;
    const wait = opts?.wait ?? 2200;
    const iframe = document.createElement("iframe");
    iframe.style.cssText =
      `position:fixed;left:-99999px;top:0;width:${width}px;height:900px;border:0;visibility:hidden`;
    iframe.src = path;

    let done = false;
    const cleanup = () => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };
    const fail = (e: Error) => {
      if (done) return;
      done = true;
      cleanup();
      reject(e);
    };

    iframe.onload = () => {
      window.setTimeout(() => {
        if (done) return;
        done = true;
        try {
          const doc = iframe.contentDocument;
          if (!doc || !doc.body) throw new Error("ไม่สามารถอ่านเนื้อหาหน้าได้");

          // inline every same-origin stylesheet rule
          let css = "";
          for (const sheet of Array.from(doc.styleSheets)) {
            try {
              for (const rule of Array.from(sheet.cssRules)) css += rule.cssText + "\n";
            } catch {
              /* cross-origin sheet — skip */
            }
          }

          const bodyClone = doc.body.cloneNode(true) as HTMLElement;
          bodyClone
            .querySelectorAll("[data-comment-ui],script,noscript,next-route-announcer,template")
            .forEach((el) => el.remove());

          const htmlClass = doc.documentElement.getAttribute("class") || "";
          const out =
            `<!doctype html>\n<html lang="th"${htmlClass ? ` class="${htmlClass}"` : ""}>\n` +
            `<head>\n<meta charset="utf-8"/>\n<meta name="viewport" content="width=device-width, initial-scale=1"/>\n` +
            `<style>\n${css}\n</style>\n</head>\n${bodyClone.outerHTML}\n</html>`;

          cleanup();
          resolve(out);
        } catch (e) {
          cleanup();
          reject(e as Error);
        }
      }, wait);
    };
    iframe.onerror = () => fail(new Error("โหลดหน้าไม่สำเร็จ"));
    document.body.appendChild(iframe);
    window.setTimeout(() => fail(new Error("หมดเวลาในการจับหน้า")), wait + 9000);
  });
}

// All capturable PLOY routes, grouped (shown as <optgroup> in the studio dropdown).
// Derived from the Next.js app/ tree; dynamic routes use a real sample id so the
// detail page renders with mock data. ("/" redirect and "/studio" itself excluded.)
export interface PloyRoute {
  path: string;
  label: string;
  dynamic?: boolean;
}
export interface PloyRouteGroup {
  group: string;
  routes: PloyRoute[];
}

export const PLOY_ROUTE_GROUPS: PloyRouteGroup[] = [
  {
    group: "Point of Sale",
    routes: [
      { path: "/pos/dashboard", label: "Dashboard" },
      { path: "/pos/customers", label: "ผู้สนใจ & ลูกค้า" },
      { path: "/pos/customers/c1", label: "↳ รายละเอียดลูกค้า", dynamic: true },
      { path: "/pos/siteplan", label: "ผังยูนิต" },
      { path: "/pos/tasks", label: "งานเซลล์" },
      { path: "/pos/units/p1-u1", label: "↳ รายละเอียดยูนิต", dynamic: true },
    ],
  },
  {
    group: "ติดตามงาน",
    routes: [
      { path: "/mortgage", label: "สินเชื่อ (Mortgage)" },
      { path: "/construction", label: "ก่อสร้าง (Construction)" },
    ],
  },
  {
    group: "รายงาน & ตั้งค่า",
    routes: [
      { path: "/reports", label: "รายงาน" },
      { path: "/list-manager", label: "List Manager" },
    ],
  },
];

/** Flat lookup of label by path (strips the hierarchy arrow). */
export function ployRouteLabel(path: string): string {
  for (const g of PLOY_ROUTE_GROUPS) {
    const r = g.routes.find((x) => x.path === path);
    if (r) return r.label.replace(/↳/g, "").trim();
  }
  return path;
}
