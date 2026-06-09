# PLOY — Real Estate CRM (frontend clone)

A **frontend-only** clone of the *PLOY* real-estate management CRM (from `PLOY-CRM.pdf`),
built with **Next.js 14 + TypeScript + Tailwind**. Everything runs on **mock data** held in a
`zustand` store (persisted to `localStorage`) so you can actually click through the full flow —
no backend required.

> UI is in Thai to match the original product.

## Run

```bash
npm install
npm run dev      # http://localhost:3000  (hot reload)
# or, production build:
npm run build && npm start
```

The home route `/` redirects to `/pos/dashboard`.

## What you can play with (mock flow)

| Module | Route | Highlights |
|--------|-------|------------|
| **Dashboard** | `/pos/dashboard` | unit-summary donut, project value, movement counters, weekly interest chart, project picker |
| **Site plan** | `/pos/siteplan` | real-time unit grid colored by status, click a unit → detail modal |
| **Unit flow** | (modal) | **เสนอราคา** (quotation w/ discount, add-ons, promotions, optional **OTP approval**) → **จอง** (book) → **รับเงินจอง** → **ใบเสร็จ** (printable) |
| **Unit detail** | `/pos/units/[id]` | status pipeline (ว่าง→จอง→สัญญา→ดาวน์→โอน), payment schedule, receive payments, mortgage & construction tabs |
| **Customers** | `/pos/customers` | ผู้สนใจ / ลูกค้า, **Re-visit** detection by phone, grade A–F, questionnaire |
| **Customer detail** | `/pos/customers/[id]` | activity timeline, add activity (with due-date reminder), rating grade, questionnaire |
| **Sales tasks** | `/pos/tasks` | งานเซลล์ — payment follow-ups + expiring quotations, windowed by เกินกำหนด/วันนี้/สัปดาห์… |
| **Mortgage** | `/mortgage` | loan-application pipeline per unit/bank |
| **Construction** | `/construction` | Q.C. 1–9 progress table |
| **Reports** | `/reports` | 15+ reports: project summary, Walk/Call/Book, Presale & Transfer vs Target, unit status, questionnaire, media, payments, **LINE Daily Report** card |
| **List Manager** | `/list-manager` | projects, house types, promotions, down-payment plan, questionnaire builder |

### Tips
- Use the **project selector** (📍 in the top bar) to scope every page to one project or all.
- The **+** button (top bar) adds a prospect anywhere; enter an existing phone to see **Re-visit**.
- The **↺** button (top bar) resets all mock data back to the seed.
- Booking a unit and receiving payments updates the dashboard / site plan / reports live.

## Comment / Review mode (for CEO · PO · BA · SA)

A built-in design-review tool overlaid on every CRM page (floating control, bottom-right).

- **Toggle comment mode**, pick your **role**, then **click any element** on the page to pin a comment to it (with category + priority). Pins re-anchor to live elements and follow scroll/resize/DOM changes.
- **History panel** (🗂): filter by page/status/role/search, **resolve/reopen/delete**, and **jump** back to the pinned element.
- **Exports**: a standalone **HTML summary page** (`Export HTML`) and a **Markdown implementation brief** (`Export .md`) written for an AI coding agent to pick up.
- **AI (Ollama Cloud)** — runs **server-side** so the API key never reaches the browser:
  - **สรุปด้วย AI** → executive review summary (Thai), grouped by page/theme with priorities & conflicts.
  - **สร้าง Spec** → a developer-ready `# Implementation Plan` (.md) an AI agent can implement directly.
  - Model is configurable in the panel + via `OLLAMA_MODEL` (default `gemma4:31b-cloud`).

### AI setup
Copy `.env.example` → `.env.local` and set your key (get one at https://ollama.com/settings/keys):
```
OLLAMA_API_KEY=...          # server-only, gitignored
OLLAMA_HOST=https://ollama.com
OLLAMA_MODEL=gemma4:31b-cloud
```
The AI endpoint lives at `src/app/api/ai/route.ts` (native `POST /api/chat`, `Authorization: Bearer`). All comment data is stored in `localStorage` (separate from the CRM data).

Keyboard: **ESC** closes the composer/panel/AI dialog; a half-typed comment is **not** discarded by ESC.

## Structure

```
src/
  app/(app)/…        route group with the shell (header + sidebar + modals)
  components/         Header, Sidebar, Modal, charts, ActivityTimeline, modals/
  lib/
    types.ts         domain types + status/activity metadata
    mock.ts          deterministic seed (projects, units, customers, deals, quotations)
    store.ts         zustand store + actions (book, pay, quote, approve…) + persistence
    selectors.ts     derived aggregates
    format.ts        Thai date / baht formatting
    ui.ts / hooks.ts transient UI store + hydration hook
```

All data is fictional and for demonstration only.
