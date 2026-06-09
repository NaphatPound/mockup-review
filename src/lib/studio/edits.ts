// Apply AI edit-operations to an HTML document string (client-side, via DOMParser).
// Edits keep the full original CSS/structure intact and only touch targeted elements,
// so this scales to large captured pages where regenerating the whole HTML is too slow.

export interface Edit {
  selector: string;
  style?: string;
  text?: string;
  setAttr?: Record<string, string>;
  innerHTML?: string;
  outerHTML?: string;
  remove?: boolean;
}

export function applyEdits(html: string, edits: Edit[]): { html: string; applied: number } {
  const doc = new DOMParser().parseFromString(html, "text/html");
  let applied = 0;

  for (const e of edits || []) {
    if (!e || typeof e.selector !== "string") continue;
    let els: Element[];
    try {
      els = Array.from(doc.querySelectorAll(e.selector));
    } catch {
      continue; // invalid selector
    }
    for (const el of els) {
      if (e.remove) {
        el.remove();
        applied++;
        continue;
      }
      if (typeof e.style === "string" && e.style.trim()) {
        const prev = el.getAttribute("style") || "";
        el.setAttribute("style", (prev ? prev.replace(/;?\s*$/, ";") : "") + e.style.trim());
        applied++;
      }
      if (typeof e.text === "string") {
        el.textContent = e.text;
        applied++;
      }
      if (e.setAttr && typeof e.setAttr === "object") {
        for (const k of Object.keys(e.setAttr)) {
          try {
            el.setAttribute(k, String(e.setAttr[k]));
            applied++;
          } catch {
            /* invalid attr name */
          }
        }
      }
      if (typeof e.innerHTML === "string") {
        el.innerHTML = e.innerHTML;
        applied++;
      }
      if (typeof e.outerHTML === "string") {
        el.outerHTML = e.outerHTML;
        applied++;
      }
    }
  }

  const doctype = doc.doctype ? "<!doctype html>\n" : "";
  return { html: doctype + doc.documentElement.outerHTML, applied };
}
