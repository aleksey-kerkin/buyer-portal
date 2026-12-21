# Buyer Portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** Build the Buyer Portal for order 853933 with
REST APIs, a repository layer, PDF invoices, and a
Russian B2B UI ready for Vercel.

**Architecture:** Next.js App Router route handlers
call an order service. The service applies domain
rules and talks to `OrderRepository`. The first
repository is in-memory and seeded from JSON. The UI
reads only the REST API.

**Tech Stack:** Next.js, TypeScript strict, Tailwind
CSS, Zod, Vitest, pdf-lib, @pdf-lib/fontkit, IBM Plex
Sans TTF, Playwright for viewport checks.

## Global Constraints

- English only: code, types, identifiers, comments,
  tests, commits, this plan, and the design spec.
- Russian only: every visible UI string, PDF invoice
  text, and `README.md`.
- Seed order number is `853933`.
- Seed `totalKopecks` is `13178600`.
- After matching item 10, `totalKopecks` is `13924600`.
- Item 10 match SKU is `DEMO-010`, unit price
  `186500` kopecks, quantity `4`, line total `746000`.
- Item 10 supplier name:
  `Тройник ПВХ переходной для наружной канализации DN160/110, 45°`.
- Download filename: `invoice-DEMO-853933.pdf`.
- Palette: canvas `#F6F5F1`, card `#FFFFFF`, border
  `#E4E2DA`, ink `#16181D`, muted `#525866`, accent
  `#1D3557`, accent hover `#162A45`, pine `#1F5E43`,
  pine tint `#ECF5F0`, ochre `#9A5B13`, ochre tint
  `#FDF6EC`.
- Fonts: IBM Plex Sans and IBM Plex Mono.
- No purple gradients, neon glow, emoji, or KPI icon
  grids.
- Pending prices never render as `0 ₽` or `-`.
- Spec path:
  `docs/superpowers/specs/2026-12-21-buyer-portal-design.md`.
- Conventional commits.
- markdownlint defaults, 80-character line length, on
  every Markdown file touched.

---

### Task 1: Scaffold Next.js, Vitest, and seed JSON

**Files:**

- Create: `package.json`, `tsconfig.json`,
  `next.config.ts`, `postcss.config.mjs`,
  `tailwind.config.ts`, `vitest.config.ts`,
  `eslint.config.mjs`, `.gitignore`,
  `src/app/layout.tsx`, `src/app/page.tsx`,
  `src/app/globals.css`, `src/data/order-853933.json`,
  `src/domain/types.ts`, `tests/unit/seed.test.ts`
- Modify: `README.md` (temporary English stub is not
  allowed; leave a one-line Russian placeholder only
  if needed, full README is Task 10)

**Interfaces:**

- Consumes: assignment seed payload
- Produces: `Order`, `OrderItem`, `Payer`,
  `InvoiceMeta`, `ProcessingStatus`, `PaymentStatus`,
  `ItemStatus` in `src/domain/types.ts`; seed JSON at
  `src/data/order-853933.json`

- [ ] **Step 1: Write the failing seed test**

Create `tests/unit/seed.test.ts`:

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("order seed", () => {
  it("loads order 853933 with nine matched items", () => {
    const raw = readFileSync(
      resolve("src/data/order-853933.json"),
      "utf8",
    );
    const order = JSON.parse(raw) as {
      number: string;
      processingStatus: string;
      paymentStatus: string;
      processedCount: number;
      totalCount: number;
      totalKopecks: number;
      items: Array<{ id: number; status: string }>;
    };

    expect(order.number).toBe("853933");
    expect(order.processingStatus).toBe("ready_partial");
    expect(order.paymentStatus).toBe("unpaid");
    expect(order.processedCount).toBe(9);
    expect(order.totalCount).toBe(10);
    expect(order.totalKopecks).toBe(13178600);
    expect(order.items).toHaveLength(10);
    expect(
      order.items.filter((item) => item.status === "matched"),
    ).toHaveLength(9);
    expect(order.items[9]?.status).toBe("pending");
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npx vitest run tests/unit/seed.test.ts`

Expected: FAIL because the seed file or Vitest config
does not exist yet. If the scaffold is missing, the
command itself may fail; that still counts as RED.

- [ ] **Step 3: Scaffold the app and add the seed**

Create a Next.js App Router project in the repo root
without overwriting `docs/`:

```bash
npx create-next-app@15 . --typescript --tailwind \
  --eslint --app --src-dir --no-import-alias \
  --use-npm --turbopack
```

If the tool refuses a non-empty directory, scaffold in
`/tmp/buyer-portal-scaffold` and copy the generated
files into the repo, keeping `docs/` and `.git/`.

Install test and PDF dependencies:

```bash
npm install zod pdf-lib @pdf-lib/fontkit
npm install -D vitest @vitejs/plugin-react jsdom \
  @types/node
```

Add scripts to `package.json`:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  }
}
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
```

Enable `strict` in `tsconfig.json`.

Write `src/data/order-853933.json` with the assignment
payload plus `"processingStatus": "ready_partial"`.
Copy every item string exactly.

Write `src/domain/types.ts`:

```ts
export type ProcessingStatus =
  | "received"
  | "matching"
  | "ready_partial"
  | "ready_complete"
  | "shipped";

export type PaymentStatus = "unpaid" | "checking" | "paid";

export type ItemStatus = "matched" | "pending";

export type OrderItem = {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: ItemStatus;
};

export type Payer = {
  name: string;
  inn: string;
  kpp: string;
  address: string;
  email: string;
  isFictional: boolean;
  note: string;
};

export type InvoiceMeta = {
  number: string;
  filename: string;
  url: string;
  isTraining: boolean;
  note: string;
};

export type Order = {
  number: string;
  processingStatus: ProcessingStatus;
  paymentStatus: PaymentStatus;
  processedCount: number;
  totalCount: number;
  currency: "RUB";
  totalKopecks: number;
  payer: Payer;
  invoice: InvoiceMeta;
  items: OrderItem[];
  processingNote: string;
};
```

Keep a minimal `src/app/page.tsx` that renders
`Кабинет покупателя`. Set `lang="ru"` in the root
layout.

- [ ] **Step 4: Run the seed test and confirm it passes**

Run: `npx vitest run tests/unit/seed.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json tsconfig.json \
  next.config.ts postcss.config.mjs tailwind.config.ts \
  vitest.config.ts eslint.config.mjs .gitignore src \
  tests
git commit -m "chore: scaffold Next.js app and seed order"
```

---

### Task 2: Money helpers

**Files:**

- Create: `src/domain/money.ts`,
  `tests/unit/money.test.ts`

**Interfaces:**

- Consumes: integer kopecks
- Produces:
  - `formatRubles(kopecks: number): string`
  - `sumMatchedTotalKopecks(items: OrderItem[]): number`
  - `lineTotalKopecks(quantity: number, unitPriceKopecks: number): number`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import {
  formatRubles,
  lineTotalKopecks,
  sumMatchedTotalKopecks,
} from "@/domain/money";
import type { OrderItem } from "@/domain/types";

const matched = (
  lineTotalKopecks: number,
): OrderItem => ({
  id: 1,
  clientName: "A",
  supplierName: "B",
  supplierSku: "DEMO-001",
  quantity: 1,
  unit: "шт.",
  unitPriceKopecks: lineTotalKopecks,
  lineTotalKopecks,
  shippingEta: "2-3 рабочих дня после оплаты",
  status: "matched",
});

describe("money", () => {
  it("formats seed total with Russian grouping", () => {
    expect(formatRubles(13178600)).toBe("131 786,00 ₽");
  });

  it("computes a line total from quantity and price", () => {
    expect(lineTotalKopecks(4, 186500)).toBe(746000);
  });

  it("sums only matched line totals", () => {
    const pending: OrderItem = {
      ...matched(0),
      id: 10,
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
      status: "pending",
    };
    expect(
      sumMatchedTotalKopecks([matched(1630400), pending]),
    ).toBe(1630400);
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run tests/unit/money.test.ts`

Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/domain/money.ts`**

```ts
import type { OrderItem } from "@/domain/types";

export function formatRubles(kopecks: number): string {
  const sign = kopecks < 0 ? "-" : "";
  const absolute = Math.abs(kopecks);
  const rubles = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  const grouped = rubles
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const fraction = remainder.toString().padStart(2, "0");
  return `${sign}${grouped},${fraction} ₽`;
}

export function lineTotalKopecks(
  quantity: number,
  unitPriceKopecks: number,
): number {
  return quantity * unitPriceKopecks;
}

export function sumMatchedTotalKopecks(
  items: OrderItem[],
): number {
  return items.reduce((sum, item) => {
    if (item.status !== "matched") {
      return sum;
    }
    return sum + (item.lineTotalKopecks ?? 0);
  }, 0);
}
```

- [ ] **Step 4: Run tests and confirm they pass**

Run: `npx vitest run tests/unit/money.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/domain/money.ts tests/unit/money.test.ts
git commit -m "feat: add kopeck money helpers"
```

---

### Task 3: Status metadata, timeline, and summary

**Files:**

- Create: `src/domain/status.ts`,
  `src/domain/order-view.ts`,
  `tests/unit/order-view.test.ts`

**Interfaces:**

- Consumes: `Order` from Task 1, money helpers from
  Task 2
- Produces:
  - `PROCESSING_LABELS`, `PAYMENT_LABELS`
  - `buildTimeline(status: ProcessingStatus): TimelineStep[]`
  - `buildOrderView(order: Order): OrderView`
  - Types `TimelineStep`, `OrderSummary`,
    `OrderStatusView`, `OrderView`

`OrderView` matches the GET response body in the spec.

- [ ] **Step 1: Write the failing tests**

Load the seed JSON, parse it as `Order`, and assert:

1. Seed summary is matched 9, pending 1, total 10,
   preliminary true, `totalKopecks` 13178600.
2. Seed timeline: received complete, matching
   complete, ready_partial current, ready_complete
   upcoming, shipped upcoming.
3. Seed `buyerActionRequired` is false.
4. When every item is matched, processing is
   `ready_complete`, payment is `unpaid`,
   `buyerActionRequired` is true and
   `isTotalPreliminary` is false.
5. Labels are the Russian strings from the spec.

Use the seed file rather than a hand-built ten-item
fixture.

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run tests/unit/order-view.test.ts`

Expected: FAIL with module not found.

- [ ] **Step 3: Implement status and view builders**

`src/domain/status.ts` exports label maps and
`buildTimeline`. Step order is the five processing
codes. Index comparison decides `complete`,
`current`, and `upcoming`.

`src/domain/order-view.ts` exports `buildOrderView`.
It counts matched and pending items, sets
`isTotalPreliminary` when pending count is greater
than zero, copies `order.totalKopecks` into the
summary, and fills now/done/next/action/paymentNote
from the spec copy. Apply the ready_complete payment
overlays for the action line.

- [ ] **Step 4: Run tests and confirm they pass**

Run: `npx vitest run tests/unit/order-view.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/domain/status.ts src/domain/order-view.ts \
  tests/unit/order-view.test.ts
git commit -m "feat: derive buyer status view and timeline"
```

---

### Task 4: In-memory order repository

**Files:**

- Create:
  `src/server/repositories/order-repository.ts`,
  `src/server/repositories/in-memory-order-repository.ts`,
  `src/server/repositories/get-order-repository.ts`,
  `tests/unit/order-repository.test.ts`

**Interfaces:**

- Consumes: `Order`, seed JSON
- Produces:

```ts
export interface OrderRepository {
  getByNumber(orderNumber: string): Promise<Order | null>;
  save(order: Order): Promise<Order>;
  resetToSeed(orderNumber: string): Promise<Order | null>;
}

export class InMemoryOrderRepository
  implements OrderRepository {}

export function getOrderRepository(): OrderRepository;
export function resetOrderRepositoryForTests(): void;
```

- [ ] **Step 1: Write the failing tests**

Assert:

1. `getByNumber("853933")` returns the seed order.
2. `getByNumber("000")` returns `null`.
3. Mutating a returned order does not change the next
   `getByNumber` result.
4. `save` persists a changed `paymentStatus`.
5. `resetToSeed("853933")` restores `unpaid` and
   `ready_partial` after a save.

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npx vitest run tests/unit/order-repository.test.ts`

Expected: FAIL with module not found.

- [ ] **Step 3: Implement the repository**

Load seed JSON with `readFileSync` and `JSON.parse`.
Store clones in a `Map`. `structuredClone` on every
read and write. Factory holds a module singleton.
`resetOrderRepositoryForTests` replaces the singleton
with a fresh instance.

- [ ] **Step 4: Run tests and confirm they pass**

Run: `npx vitest run tests/unit/order-repository.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/server/repositories tests/unit/order-repository.test.ts
git commit -m "feat: add in-memory order repository"
```

---

### Task 5: PATCH schema and order service

**Files:**

- Create: `src/server/schemas/patch-order.ts`,
  `src/server/services/order-service.ts`,
  `src/domain/item-match.ts`,
  `tests/unit/patch-order-schema.test.ts`,
  `tests/unit/order-service.test.ts`

**Interfaces:**

- Consumes: repository, `buildOrderView`, money helpers
- Produces:

```ts
export const patchOrderSchema: z.ZodType<PatchOrderBody>;

export type PatchOrderBody =
  | { action: "set_lifecycle"; preset: ProcessingStatus }
  | { action: "complete_pending_item" }
  | { action: "mark_payment_checking" }
  | { action: "mark_paid" };

export class OrderService {
  constructor(private readonly repo: OrderRepository) {}
  getOrderView(orderNumber: string): Promise<OrderView>;
  patchOrder(
    orderNumber: string,
    body: PatchOrderBody,
  ): Promise<OrderView>;
  resetOrder(orderNumber: string): Promise<OrderView>;
}

export class OrderNotFoundError extends Error {}
export class OrderConflictError extends Error {}
```

`ITEM_10_MATCH` lives in `src/domain/item-match.ts`
with the spec payload.

- [ ] **Step 1: Write the failing schema tests**

Accept the four valid bodies. Reject `{}`, unknown
action, and `set_lifecycle` with preset `paid`.

- [ ] **Step 2: Run schema tests and confirm they fail**

Run: `npx vitest run tests/unit/patch-order-schema.test.ts`

Expected: FAIL with module not found.

- [ ] **Step 3: Implement the Zod schema**

Use `z.discriminatedUnion("action", [...])`.

- [ ] **Step 4: Run schema tests and confirm they pass**

Run: `npx vitest run tests/unit/patch-order-schema.test.ts`

Expected: PASS

- [ ] **Step 5: Write the failing service tests**

Using a fresh `InMemoryOrderRepository`:

1. `getOrderView("853933")` returns seed summary.
2. `getOrderView("1")` throws `OrderNotFoundError`.
3. `complete_pending_item` matches item 10 with
   `DEMO-010`, sets total `13924600`, processed 10,
   status `ready_complete`.
4. Second `complete_pending_item` throws
   `OrderConflictError`.
5. `set_lifecycle` `received` zeros matches and total
   but keeps payment if payment was changed first.
6. `set_lifecycle` `ready_partial` restores seed
   items.
7. `mark_payment_checking` then `mark_paid` works.
8. `mark_payment_checking` after `paid` throws
   `OrderConflictError`.
9. `resetOrder` restores seed payment and total.

- [ ] **Step 6: Run service tests and confirm they fail**

Run: `npx vitest run tests/unit/order-service.test.ts`

Expected: FAIL with module not found.

- [ ] **Step 7: Implement presets and live actions**

On every save, recompute `processedCount` from matched
items and `totalKopecks` with
`sumMatchedTotalKopecks`. Preset builders clone seed
items, then clear or apply matches as the spec
requires. `received` and `matching` clear supplier
fields on every item.

- [ ] **Step 8: Run service tests and confirm they pass**

Run: `npx vitest run tests/unit/order-service.test.ts`

Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add src/server/schemas src/server/services \
  src/domain/item-match.ts tests/unit/patch-order-schema.test.ts \
  tests/unit/order-service.test.ts
git commit -m "feat: add order lifecycle service and patch schema"
```

---

### Task 6: Health, order, and reset route handlers

**Files:**

- Create: `src/app/api/health/route.ts`,
  `src/app/api/orders/[number]/route.ts`,
  `src/app/api/orders/[number]/reset/route.ts`,
  `src/server/http/errors.ts`,
  `tests/api/health.test.ts`,
  `tests/api/orders.test.ts`

**Interfaces:**

- Consumes: `OrderService`, `getOrderRepository`,
  `patchOrderSchema`, error classes
- Produces: HTTP handlers listed in the spec except
  invoice

- [ ] **Step 1: Write the failing API tests**

Import route handlers and call them with `Request`.
Before each order test, call
`resetOrderRepositoryForTests()`.

Cases:

1. `GET` health returns `{ status: "ok" }`.
2. `GET` `/api/orders/853933` returns seed
   `summary.totalKopecks` 13178600.
3. `GET` unknown order returns 404 and
   `ORDER_NOT_FOUND`.
4. `PATCH` invalid body returns 400.
5. `PATCH` `complete_pending_item` returns total
   13924600.
6. `POST` reset restores 13178600 and pending item 10.

For dynamic routes, pass
`{ params: Promise.resolve({ number: "853933" }) }`
if the Next.js version types params as a Promise;
otherwise pass `{ params: { number: "853933" } }`.
Match the installed Next.js types.

- [ ] **Step 2: Run API tests and confirm they fail**

Run: `npx vitest run tests/api`

Expected: FAIL with module not found.

- [ ] **Step 3: Implement handlers and error mapping**

Map `OrderNotFoundError` to 404, `OrderConflictError`
to 409, Zod failure to 400. Russian messages:

- `Заказ не найден.`
- `Некорректный запрос.`
- `Действие сейчас недоступно.`

`GET` and mutation handlers construct
`new OrderService(getOrderRepository())`.

- [ ] **Step 4: Run API tests and confirm they pass**

Run: `npx vitest run tests/api`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api src/server/http tests/api
git commit -m "feat: add order REST route handlers"
```

---

### Task 7: PDF invoice and invoice route

**Files:**

- Create: `src/fonts/IBMPlexSans-Regular.ttf`,
  `src/fonts/IBMPlexSans-SemiBold.ttf`,
  `src/server/pdf/invoice-pdf.ts`,
  `src/app/api/orders/[number]/invoice/route.ts`,
  `tests/unit/invoice-pdf.test.ts`,
  `tests/api/invoice.test.ts`

**Interfaces:**

- Consumes: `Order`, `formatRubles`, repository
- Produces: `buildInvoicePdf(order: Order): Promise<Uint8Array>`

- [ ] **Step 1: Download fonts**

Download IBM Plex Sans Regular and SemiBold TTF files
that include Cyrillic. Save them at the paths above.
Confirm each file is larger than 50 KB.

- [ ] **Step 2: Write the failing PDF tests**

1. Seed order PDF starts with `%PDF`.
2. Fully matched order PDF starts with `%PDF`.
3. Invoice `GET` returns `application/pdf`.
4. `?download=1` sets
   `attachment; filename="invoice-DEMO-853933.pdf"`.
5. Unknown order returns 404.

- [ ] **Step 3: Run tests and confirm they fail**

Run:

```bash
npx vitest run tests/unit/invoice-pdf.test.ts \
  tests/api/invoice.test.ts
```

Expected: FAIL with module not found.

- [ ] **Step 4: Implement the generator and route**

Register fontkit, embed both TTF files, draw the
Russian content from spec Section 10. Wrap long item
names. Include the pending note when needed. Route
loads the order, returns 404 if missing, otherwise
returns the PDF bytes with the correct disposition.

Add the font files to the Next.js server bundle if
needed (`outputFileTracingIncludes` or reading via
`path.join(process.cwd(), "src/fonts/...")`).

- [ ] **Step 5: Run tests and confirm they pass**

Run:

```bash
npx vitest run tests/unit/invoice-pdf.test.ts \
  tests/api/invoice.test.ts
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/fonts src/server/pdf \
  src/app/api/orders/\[number\]/invoice \
  tests/unit/invoice-pdf.test.ts tests/api/invoice.test.ts \
  next.config.ts
git commit -m "feat: generate Cyrillic training invoice PDF"
```

---

### Task 8: Buyer portal UI

**Files:**

- Create: `src/components/buyer-portal.tsx`,
  `src/components/demo-bar.tsx`,
  `src/components/status-summary.tsx`,
  `src/components/order-timeline.tsx`,
  `src/components/payment-panel.tsx`,
  `src/components/item-list.tsx`,
  `src/components/order-total.tsx`,
  `src/components/invoice-panel.tsx`,
  `src/components/payer-card.tsx`,
  `src/lib/format.ts` if a client formatter is needed
- Modify: `src/app/page.tsx`, `src/app/layout.tsx`,
  `src/app/globals.css`, `tailwind.config.ts`

**Interfaces:**

- Consumes: `GET/PATCH/POST` order APIs and invoice
  URLs
- Produces: the Russian single-page portal from spec
  Sections 11–13

- [ ] **Step 1: Add design tokens and fonts**

In `globals.css` and Tailwind config, define the
palette. Load IBM Plex Sans and IBM Plex Mono with
`next/font/google` and Cyrillic subset. Page
background `#F6F5F1`.

- [ ] **Step 2: Build presentational components**

Implement each component with the Russian copy from
the spec. `buyer-portal.tsx` is a client component
that:

1. Fetches `/api/orders/853933`
2. Renders loading and error states
3. Passes `OrderView` into children
4. Wires demo actions to `PATCH` and reset to `POST`
5. Reloads view after each successful mutation

Item filters are client-side. Pending item 10 uses
ochre accent and the phrases
`Подбираем у поставщика` and
`Цена и срок уточняются`.

Invoice links:

- Open: `/api/orders/853933/invoice`
- Download: `/api/orders/853933/invoice?download=1`

- [ ] **Step 3: Compose the page**

`src/app/page.tsx` renders `BuyerPortal`. Layout title
may be `Кабинет покупателя`.

- [ ] **Step 4: Run unit and API tests**

Run: `npm test`

Expected: all existing tests PASS. UI has no Vitest
requirement in this task.

- [ ] **Step 5: Commit**

```bash
git add src/app src/components src/lib tailwind.config.ts
git commit -m "feat: build buyer portal interface"
```

---

### Task 9: Production README in Russian

**Files:**

- Modify: `README.md`

**Interfaces:**

- Consumes: finished architecture
- Produces: Russian README covering every submission
  point in the assignment

- [ ] **Step 1: Write `README.md` in Russian**

Sections:

1. Обзор проекта и место для ссылки на демо Vercel
2. Локальный запуск, тесты, production-сборка
3. Деплой на Vercel
4. Почему Next.js App Router, repository, Zod, PDF
   на сервере
5. Модель статусов и демо-действия
6. Целевая production-архитектура: PostgreSQL, REST,
   signed tokens или RBAC, хранение счетов
7. Ограничения прототипа
8. Честное описание использования ИИ: Superpowers,
   модели `grok-4.7` и при необходимости
   `composer-2.5`

Keep markdownlint clean.

- [ ] **Step 2: Lint the README**

Run: `npx --yes markdownlint-cli README.md`

Expected: exit 0

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add Russian project README"
```

---

### Task 10: Quality gates and viewport verification

**Files:**

- Create: `scripts/verify-viewports.mjs` if a
  Playwright script is the practical checker
- Modify: any file required to make gates pass

**Interfaces:**

- Consumes: the running app
- Produces: evidence that lint, types, tests, build,
  and three viewports succeed

- [ ] **Step 1: Run static gates**

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Expected: each command exits 0.

- [ ] **Step 2: Start the production server**

```bash
npm run start
```

- [ ] **Step 3: Verify viewports and flows**

Using Playwright Chromium, open `/` at 1440×900,
768×1024, and 375×812. Save screenshots. Confirm:

- no horizontal overflow
- seed pending item and preliminary total
- PDF download works
- complete item 10 updates the total
- reset restores the seed view

- [ ] **Step 4: Fix any gate failure and re-run**

- [ ] **Step 5: Commit remaining fixes**

```bash
git add -A
git commit -m "fix: satisfy build, lint, and viewport checks"
```

Skip the commit if there is nothing to commit.

---

## Spec coverage

- Architecture and repository: Tasks 1, 4, 6
- Domain and seed: Tasks 1–3, 5
- REST contract: Tasks 6–7
- PDF: Task 7
- UI, demo bar, visual system, responsive rules:
  Task 8
- Tests: Tasks 1–7 and 10
- README production notes: Task 9
