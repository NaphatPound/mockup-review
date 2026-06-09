import { marked } from "marked";

marked.setOptions({ gfm: true, breaks: false });

function escapeHtml(v: string): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// In-app previews render in a sandboxed iframe (scripts already blocked), but a
// DOWNLOADED / open-in-new-tab .html is un-sandboxed. The rendered doc therefore
// carries a strict CSP (default-src 'none') so no script can run regardless, and
// we additionally strip dangerous markup as defense in depth. Markdown content
// flows from reviewer comment text → LLM → here, so it is not trusted.
function sanitize(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    // strip dangerous elements (opening + closing), keep inner text
    .replace(
      /<\/?(?:script|style|iframe|object|embed|form|base|meta|link|svg|math|template|noscript|frame|frameset)\b[^>]*>/gi,
      "",
    )
    // inline event handlers: quoted, single-quoted, OR unquoted/whitespace
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // neutralize script-y URL schemes
    .replace(/(?:javascript|vbscript):/gi, "")
    .replace(/data:text\/html/gi, "");
}

/** Markdown string → sanitized HTML body fragment. */
export function markdownToHtml(md: string): string {
  return sanitize(marked.parse(md) as string);
}

/** Markdown string → a standalone, branded, printable HTML document. */
export function renderMarkdownDoc(md: string, title: string): string {
  const body = markdownToHtml(md);
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"/>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: https: http:; font-src data:;"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${escapeHtml(title)}</title>
<style>
 :root{--brand:#F1556C}*{box-sizing:border-box}
 html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 body{margin:0;background:#f6f7f9;color:#1f2430;font-family:-apple-system,"Segoe UI",Roboto,"Noto Sans Thai",sans-serif;line-height:1.6}
 .doc{max-width:880px;margin:0 auto;padding:0 0 64px}
 .brand{background:linear-gradient(135deg,var(--brand),#ff7e8d);color:#fff;padding:22px 32px;border-radius:0 0 16px 16px;box-shadow:0 6px 20px rgba(241,85,108,.2)}
 .brand h1{margin:0;font-size:20px}.brand p{margin:4px 0 0;opacity:.9;font-size:13px}
 .md{background:#fff;margin:18px;padding:28px 34px;border:1px solid #e7e9ee;border-radius:14px}
 .md h1{font-size:24px;border-bottom:2px solid var(--brand);padding-bottom:8px;margin-top:0}
 .md h2{font-size:19px;margin-top:28px;border-bottom:1px solid #eef0f3;padding-bottom:6px}
 .md h3{font-size:16px;margin-top:22px;color:#374151}
 .md h4{font-size:14px;margin-top:18px;color:var(--brand)}
 .md p{margin:8px 0}
 .md ul,.md ol{margin:8px 0;padding-left:22px}.md li{margin:3px 0}
 .md li input[type=checkbox]{margin-right:8px;accent-color:var(--brand)}
 .md code{background:#f3f4f6;border-radius:5px;padding:1px 6px;font-size:.88em;font-family:ui-monospace,Menlo,monospace}
 .md pre{background:#1f2430;color:#e5e7eb;border-radius:10px;padding:14px 16px;overflow:auto}
 .md pre code{background:transparent;color:inherit;padding:0}
 .md blockquote{margin:10px 0;padding:8px 16px;border-left:4px solid var(--brand);background:#fef2f4;color:#7f1a30;border-radius:0 8px 8px 0}
 .md table{width:100%;border-collapse:collapse;margin:14px 0;font-size:14px}
 .md th,.md td{border:1px solid #e7e9ee;padding:8px 12px;text-align:left}
 .md th{background:#fbfbfc;font-weight:600}
 .md tr:nth-child(even) td{background:#fcfcfd}
 .md hr{border:none;border-top:1px solid #eef0f3;margin:22px 0}
 .md a{color:var(--brand)}
 .md sub{color:#9aa0a8}
 @media print{body{background:#fff}.brand{box-shadow:none}.md{box-shadow:none}}
</style></head>
<body><div class="doc">
 <div class="brand"><h1>${escapeHtml(title)}</h1><p>PLOY Real Estate CRM · Comment Review</p></div>
 <div class="md">${body}</div>
</div></body></html>`;
}
