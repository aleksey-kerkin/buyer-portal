# Buyer Portal Design Specification

Date: 2026-12-21
Status: Approved for implementation
Product: Buyer Portal (Кабинет покупателя)
Assignment: Plazma fullstack test

## 1. Purpose

The Buyer Portal is a B2B web application that lets a
purchaser inspect one wholesale order, understand what
is happening now, and download a training invoice.

The prototype ships a single seeded order, number
`853933`. The buyer sees processing progress, payment
state, matched and pending line items, a preliminary
or final total, payer requisites, and a generated PDF
invoice. A collapsible reviewer bar can switch
lifecycle presets and trigger live domain actions.

This document is the source of truth for architecture,
domain rules, API contracts, visual design, and tests.

## 2. Goals and non-goals

### Goals

- Present order `853933` from the exact seed payload
  in Section 6.
- Keep order processing and payment as two independent
  status axes.
- Recalculate money on the server after every mutation.
- Generate a Cyrillic PDF invoice in a serverless
  runtime without system fonts.
- Isolate persistence behind `OrderRepository` so a
  later PostgreSQL adapter does not change routes or UI.
- Deploy on Vercel with zero extra services.
- Cover domain logic and HTTP handlers with Vitest.
- Verify the UI at desktop, tablet, and mobile sizes.

### Non-goals

- Real authentication, multi-tenant isolation, or a
  live payment provider.
- A catalog, cart, or order-creation flow.
- Persistent storage across serverless instances.
- Editing payer requisites or line quantities.
- VAT calculation. Totals are shown without VAT.

## 3. Architecture

The application is a Next.js App Router project with
TypeScript in strict mode, Tailwind CSS, and Zod.

```text
Browser UI
  -> Next.js pages and client components
    -> REST route handlers
      -> order service (domain rules)
        -> OrderRepository
          -> in-memory store seeded from JSON
      -> invoice PDF generator (pdf-lib + fontkit)
```

Layers:

1. **UI** (`src/app`, `src/components`) renders Russian
   copy and calls the REST API. It never computes
   totals or status transitions.
2. **Route handlers** (`src/app/api`) parse input with
   Zod, call the service, and map domain errors to
   HTTP status codes.
3. **Order service** (`src/server/services`) owns
   lifecycle presets, live actions, derived summary,
   timeline, and buyer-facing status metadata.
4. **Repository** (`src/server/repositories`) stores
   and returns order aggregates. The first
   implementation is process memory cloned from
   `src/data/order-853933.json`.
5. **PDF generator** (`src/server/pdf`) builds the
   invoice from the current order snapshot.

A module-level repository singleton is created once
per server process. On Vercel this memory is not
shared across instances and resets on cold start.
That limitation is acceptable for the prototype and
must be stated in `README.md`.

PostgreSQL migration later replaces only the
repository class. Route handlers, the service, and
the UI keep the same `OrderRepository` interface.

## 4. Domain model

### 4.1 Order processing status

Five lifecycle values, stored on the order:

| Code             | Buyer label            |
| ---------------- | ---------------------- |
| `received`       | Заявка принята         |
| `matching`       | Подбор позиций         |
| `ready_partial`  | Подобрано частично     |
| `ready_complete` | Все позиции подобраны  |
| `shipped`        | Отгружено              |

The seed order starts at `ready_partial`: nine items
are matched, item 10 is pending, and a training
invoice exists for the matched items.

### 4.2 Payment status

Three values, independent of processing status:

| Code       | Buyer label        |
| ---------- | ------------------ |
| `unpaid`   | Не оплачен         |
| `checking` | Проверяем оплату   |
| `paid`     | Оплачен            |

The seed order starts at `unpaid`.

Payment may change at any processing stage. Shipping
does not imply payment, and payment does not imply
shipping. The UI always shows both axes.

### 4.3 Line item status

| Code      | Meaning                                      |
| --------- | -------------------------------------------- |
| `matched` | Supplier product, SKU, price, and ETA exist  |
| `pending` | Buyer request is known; supply is not yet    |

A pending item stores `null` for `supplierName`,
`supplierSku`, `unitPriceKopecks`, `lineTotalKopecks`,
and `shippingEta`. The UI must never render `0 ₽`, a
dash used as a missing price, or an error treatment
for those fields.

### 4.4 Money

All money is integer kopecks. Display uses Russian
grouping and two decimal places, for example
`131 786,00 ₽`. The suffix `без НДС` appears next to
the order total.

`lineTotalKopecks` equals `quantity * unitPriceKopecks`
for every matched item. `totalKopecks` equals the sum
of `lineTotalKopecks` over matched items only.
Pending items contribute nothing to the total.

While `pendingCount > 0`, `isTotalPreliminary` is
`true`. The UI labels the figure as a preliminary
total for the matched items and states that the
amount will change after the remaining item is
matched.

### 4.5 Seed snapshot

`src/data/order-853933.json` stores the assignment
payload plus `processingStatus: "ready_partial"`.
Every other field matches the assignment `order.json`
exactly, including payer, invoice metadata, item
names, SKUs, quantities, prices, ETAs, and
`processingNote`.

Reset restores this snapshot byte-for-byte at the
domain level (deep equality with the parsed seed).

### 4.6 Item 10 match payload

Live action `complete_pending_item` matches item 10
with this supplier offer:

| Field              | Value                                          |
| ------------------ | ---------------------------------------------- |
| `supplierName`     | Тройник ПВХ переходной для наружной            |
|                    | канализации DN160/110, 45°                     |
| `supplierSku`      | `DEMO-010`                                     |
| `unitPriceKopecks` | `186500`                                       |
| `quantity`         | `4`                                            |
| `lineTotalKopecks` | `746000`                                       |
| `shippingEta`      | 5-7 рабочих дней после оплаты                  |
| `status`           | `matched`                                      |

After the match, `processedCount` is `10`,
`totalKopecks` is `13924600` (`13178600 + 746000`),
and processing status becomes `ready_complete` unless
the order is already `shipped`.

The supplier name in source is one string:
`Тройник ПВХ переходной для наружной канализации DN160/110, 45°`.

## 5. Status presentation

### 5.1 Timeline

`GET` returns five timeline steps in lifecycle order.
Each step has `code`, `label`, and `state`:

- `complete` — the order has passed this step
- `current` — the order is on this step
- `upcoming` — the order has not reached this step

For `ready_partial`, steps 1 and 2 are `complete`,
step 3 is `current`, and steps 4 and 5 are `upcoming`.

### 5.2 Summary card copy

The top status card answers four questions in Russian:
what is happening now, what is already done, what
happens next, and whether the buyer must act.

Canonical copy by processing status, with payment
still `unpaid` unless noted:

#### received

- Now: Заявка принята и поставлена в очередь на подбор.
- Done: Мы получили состав заказа и реквизиты
  плательщика.
- Next: Менеджер начнёт подбор товаров у поставщиков.
- Action: Сейчас от вас ничего не требуется.

#### matching

- Now: Идёт подбор позиций у поставщиков.
- Done: Заявка принята, состав заказа зафиксирован.
- Next: После подбора появятся цены, сроки и счёт.
- Action: Сейчас от вас ничего не требуется.

#### ready_partial

- Now: Подобрано 9 из 10 позиций. Одна позиция ещё
  в подборе.
- Done: Для подобранных позиций известны цена и срок
  отгрузки. Учебный счёт уже можно открыть.
- Next: Когда подберём оставшуюся позицию, итог и счёт
  обновятся.
- Action: Можно ознакомиться со счётом. Оплата станет
  актуальной после завершения подбора; платить сейчас
  не обязательно.

#### ready_complete

- Now: Все 10 позиций подобраны.
- Done: По каждой позиции есть товар поставщика, цена
  и срок отгрузки.
- Next: После оплаты заказ можно комплектовать к
  отгрузке.
- Action: Проверьте счёт и реквизиты. Если оплата ещё
  не отправлена, её нужно выполнить.

#### shipped

- Now: Заказ отгружен.
- Done: Все позиции подобраны и переданы в доставку.
- Next: Ожидайте получение груза.
- Action: Сейчас от вас ничего не требуется.

Payment overlays on the same card, without replacing
the processing answers:

- `unpaid`: Оплата ещё не поступила.
- `checking`: Мы проверяем поступление оплаты.
- `paid`: Оплата получена.

If processing is `ready_complete` and payment is
`paid`, the action line becomes: Оплата получена.
Ожидайте комплектацию и отгрузку.

If processing is `ready_complete` and payment is
`checking`, the action line becomes: Дождитесь
окончания проверки оплаты.

### 5.3 Buyer action flag

`buyerActionRequired` is `true` only when processing
is `ready_complete` and payment is `unpaid`. In every
other combination it is `false`. The summary card
uses this flag to emphasize the action line.

## 6. Seed data

The seed file contains this order. `processingStatus`
is the only added field.

- `number`: `853933`
- `processingStatus`: `ready_partial`
- `paymentStatus`: `unpaid`
- `processedCount`: `9`
- `totalCount`: `10`
- `currency`: `RUB`
- `totalKopecks`: `13178600`
- Payer: `ООО Учебный покупатель`, INN `0000000000`,
  KPP `000000000`, address `Учебный адрес, дом 0`,
  email `buyer@example.com`, `isFictional: true`,
  note `Вымышленные учебные реквизиты. Не для реальных платежей.`
- Invoice: number `DEMO-853933`, `isTraining: true`,
  note `Учебный счёт. Не для реальных платежей.`
- Items 1–9: `matched`, with the assignment names,
  SKUs `DEMO-001` through `DEMO-009`, quantities,
  prices, line totals, and ETAs.
- Item 10: client name `Тройник DN160/110 45°`,
  quantity `4`, unit `шт.`, all supplier fields
  `null`, status `pending`.
- `processingNote`: `Девять позиций подобраны, одна
  ожидает подбора. Статусы и их представление
  покупателю продумайте самостоятельно.`

The implementation must copy item strings from the
assignment without rewriting product names.

## 7. Lifecycle presets and live actions

### 7.1 Preset snapshots

`PATCH` with `set_lifecycle` replaces processing
status and rebuilds item matching so the stage is
internally consistent. Payment status is preserved.

#### Preset received

- `processingStatus`: `received`
- Every item `pending`, supplier fields `null`
- `processedCount`: `0`
- `totalKopecks`: `0`

#### Preset matching

- `processingStatus`: `matching`
- Every item `pending`, supplier fields `null`
- `processedCount`: `0`
- `totalKopecks`: `0`

#### Preset ready_partial

- Exact seed snapshot for items, counts, and total
- `processingStatus`: `ready_partial`
- Payment status preserved

#### Preset ready_complete

- Items 1–9 as in the seed
- Item 10 matched with the Section 4.6 payload
- `processedCount`: `10`
- `totalKopecks`: `13924600`
- `processingStatus`: `ready_complete`

#### Preset shipped

- Same item match state as `ready_complete`
- `processingStatus`: `shipped`

Presets exist for reviewer inspection. They may move
the order backward. Live actions follow the narrower
rules in Section 7.2.

### 7.2 Live actions

#### complete_pending_item

- Allowed when item 10 is `pending`.
- Applies the Section 4.6 match, sets
  `processedCount` to `10`, recalculates
  `totalKopecks` on the server.
- Sets processing status to `ready_complete` if the
  current status is `received`, `matching`, or
  `ready_partial`.
- Leaves `shipped` unchanged if the order was already
  shipped.
- If item 10 is already matched, the handler returns
  HTTP 409 with a Russian error message.

#### mark_payment_checking

- Allowed from `unpaid` or `checking` (idempotent).
- Sets `paymentStatus` to `checking`.
- From `paid`, returns HTTP 409.

#### mark_paid

- Allowed from `unpaid`, `checking`, or `paid`
  (idempotent from `paid`).
- Sets `paymentStatus` to `paid`.

#### reset (`POST /api/orders/853933/reset`)

- Restores the seed snapshot, including
  `ready_partial` and `unpaid`.

Unknown order numbers return HTTP 404.

## 8. REST API contract

All JSON responses use UTF-8. Error bodies:

```json
{
  "error": {
    "code": "ORDER_NOT_FOUND",
    "message": "Заказ не найден."
  }
}
```

Error codes: `ORDER_NOT_FOUND`, `VALIDATION_ERROR`,
`CONFLICT`, `INTERNAL_ERROR`. Messages are Russian.

### 8.1 GET /api/health

Response `200`:

```json
{ "status": "ok" }
```

### 8.2 GET /api/orders/[number]

Response `200`:

```json
{
  "order": {},
  "status": {
    "processing": {
      "code": "ready_partial",
      "label": "Подобрано частично"
    },
    "payment": {
      "code": "unpaid",
      "label": "Не оплачен"
    },
    "now": "…",
    "done": "…",
    "next": "…",
    "action": "…",
    "paymentNote": "Оплата ещё не поступила.",
    "buyerActionRequired": false
  },
  "summary": {
    "matchedCount": 9,
    "pendingCount": 1,
    "totalCount": 10,
    "isTotalPreliminary": true,
    "totalKopecks": 13178600
  },
  "timeline": [
    {
      "code": "received",
      "label": "Заявка принята",
      "state": "complete"
    }
  ]
}
```

`order` is the full aggregate, including items, payer,
invoice metadata, and `processingNote`.

`timeline` always contains the five steps in order.

### 8.3 PATCH /api/orders/[number]

Request body is a discriminated union on `action`:

```json
{ "action": "set_lifecycle", "preset": "ready_partial" }
```

```json
{ "action": "complete_pending_item" }
```

```json
{ "action": "mark_payment_checking" }
```

```json
{ "action": "mark_paid" }
```

`preset` is one of `received`, `matching`,
`ready_partial`, `ready_complete`, `shipped`.

Success returns the same body shape as `GET`.
Invalid JSON or schema returns HTTP 400.

### 8.4 POST /api/orders/[number]/reset

No body. Success returns the same body shape as `GET`
for the restored seed order.

### 8.5 GET /api/orders/[number]/invoice

Success:

- Status `200`
- `Content-Type: application/pdf`
- Body is a valid PDF document
- Default: `Content-Disposition: inline`
- Query `download=1`:
  `Content-Disposition: attachment; filename="invoice-DEMO-853933.pdf"`

The PDF is generated from the current stored order,
not from a static file.

## 9. Repository abstraction

File: `src/server/repositories/order-repository.ts`

```ts
export interface OrderRepository {
  getByNumber(orderNumber: string): Promise<Order | null>;
  save(order: Order): Promise<Order>;
  resetToSeed(orderNumber: string): Promise<Order | null>;
}
```

`getByNumber` and `save` return deep clones so callers
cannot mutate stored state by accident.

`InMemoryOrderRepository` loads
`src/data/order-853933.json` at construction, keeps a
`Map<string, Order>`, and implements `resetToSeed` by
recloning the original seed.

`getOrderRepository()` returns the process singleton.
Tests may construct a fresh repository instance.

A future `PostgresOrderRepository` would implement the
same interface with Drizzle or Prisma. No route or
component imports the in-memory class directly, except
the factory and tests.

## 10. PDF generation

Library: `pdf-lib` with `@pdf-lib/fontkit`.

Font: IBM Plex Sans Regular and SemiBold, Cyrillic
capable TTF files committed under `src/fonts/`.
The generator reads those files from disk (or from
the serverless bundle) and never depends on system
fonts.

Page: A4, comfortable margins, graphite text.

Content, all in Russian:

1. Title `Учебный счёт`
2. Invoice number `DEMO-853933`
3. Order number `853933`
4. Training disclaimer
   `Учебный счёт. Не для реальных платежей.`
5. Payer block: name, INN, KPP, address, email
6. Table of matched items: index, buyer name,
   supplier name, SKU, quantity, unit price, line
   total, shipping ETA
7. Total in rubles, labeled `без НДС`
8. If any item is pending: a note that the invoice
   covers matched items only, names the pending
   client product, and states that the total will
   change after matching
9. Footer with the same training disclaimer

Pending items are omitted from priced rows. They are
not shown as `0 ₽`.

The generator is a pure function of an `Order` and
returns `Uint8Array`.

## 11. User interface

The site is a single order page at `/` for order
`853933`. Language of every visible string is Russian.
The HTML `lang` attribute is `ru`.

### 11.1 Layout regions

1. Collapsible demo bar, visually distinct, compact.
2. Page header: product name `Кабинет покупателя` and
   order number in IBM Plex Mono.
3. Status summary card with processing badge, payment
   badge, now / done / next / action, and timeline.
4. Payment panel, separate from the timeline.
5. Line items with filter tabs
   `Все (N)`, `Подобрано (N)`, `В подборе (N)`.
   Counts come from the current summary.
6. Each item shows buyer name, supplier name and SKU
   when matched, quantity, unit, unit price, line
   total, and shipping ETA.
7. Pending item 10: amber left accent, badge
   `Подбираем у поставщика`, helper
   `Цена и срок уточняются`.
8. Total block with preliminary or final wording.
9. Invoice actions: `Скачать счёт PDF` and
   `Открыть PDF`, both targeting
   `/api/orders/853933/invoice` (`download=1` on the
   download link).
10. Compact payer card with the training notice.

### 11.2 Demo bar

Title: `Демо-режим для проверки`. Collapsed by
default on small screens is optional; the control to
expand and collapse is always visible.

Controls:

- Five preset buttons, one per lifecycle stage
- `Завершить подбор №10`
- `Отметить оплату`
- `Сбросить к исходным данным`

`Отметить оплату` calls `mark_paid`. A secondary
control `Проверяем оплату` may call
`mark_payment_checking` so reviewers can see the
middle payment state.

Each control calls the live API, then reloads order
state. Failures show a Russian error inline.

### 11.3 Filters

Tabs filter the already loaded item list on the
client. They do not change server state. Empty
filter results show a calm Russian empty line, not
an error.

### 11.4 Loading and errors

The page fetches `GET /api/orders/853933` on load.
While loading, it shows `Загружаем заказ…`.
If the request fails, it shows
`Не удалось загрузить заказ.` and a retry button
`Повторить`.

## 12. Visual design system

Aesthetic: industrial architectural minimalism.

| Token            | Value     | Use                         |
| ---------------- | --------- | --------------------------- |
| Canvas           | `#F6F5F1` | Page background             |
| Card             | `#FFFFFF` | Surfaces                    |
| Border           | `#E4E2DA` | `1px` card borders          |
| Ink              | `#16181D` | Primary text                |
| Muted            | `#525866` | Secondary text              |
| Accent           | `#1D3557` | Primary actions             |
| Accent hover     | `#162A45` | Primary action hover        |
| Pine             | `#1F5E43` | Matched and paid            |
| Pine tint        | `#ECF5F0` | Matched and paid background |
| Ochre            | `#9A5B13` | Pending                     |
| Ochre tint       | `#FDF6EC` | Pending background          |

Cards use the border and little or no drop shadow.

Typography:

- IBM Plex Sans with Cyrillic for UI text
- IBM Plex Mono for order number, SKUs, INN, KPP
- Tabular numbers (`tabular-nums`) for money

Forbidden:

- Purple or indigo gradients
- Neon glow
- Decorative icon-in-circle KPI grids
- Emoji
- Generic AI SaaS chrome

Focus rings remain visible. Contrast of ink on canvas
and white meets WCAG AA for body text.

## 13. Responsive and cross-browser strategy

Breakpoints:

- Mobile: 375px wide
- Tablet: 768px wide
- Desktop: 1280px and above, verified at 1440px

Rules:

- No horizontal page scroll at 375, 768, or 1440.
- Item rows stack on mobile: buyer name, then
  supplier, then quantity and money.
- Timeline becomes a vertical list below 768px and a
  horizontal stepper from 768px up.
- Demo bar wraps controls instead of overflowing.
- Tables are not used for the item list on small
  screens.
- Buttons keep a minimum 44px tap height on mobile.

Cross-browser: layout uses flexbox and grid, system
font fallbacks after IBM Plex, and no browser-specific
APIs beyond `fetch` and standard download links.
Verify current Chromium. Safari and Firefox are
supported by avoiding experimental CSS.

## 14. Testing plan

### 14.1 Unit tests (Vitest)

- Money formatting and kopeck arithmetic
- Seed totals: nine matched line totals sum to
  `13178600`
- Summary derivation for seed, full match, and empty
  match
- Timeline states for each processing status
- Status copy and `buyerActionRequired`
- Preset snapshots, including payment preservation
- `complete_pending_item` match payload, new total
  `13924600`, and conflict when already matched
- Payment transitions and illegal `paid` -> `checking`
- Repository clone isolation and reset
- PATCH Zod schema acceptance and rejection
- PDF bytes start with `%PDF` and the generator does
  not throw when a pending item exists

### 14.2 API integration tests (Vitest)

Call route handlers directly:

- `GET /api/health`
- `GET /api/orders/853933` seed summary
- `GET` unknown order -> 404
- `PATCH` each action and preset
- `PATCH` invalid body -> 400
- `POST` reset restores seed total and pending item
- `GET` invoice content type, `%PDF` magic, and
  `download=1` disposition

Each API test resets the singleton repository first.

### 14.3 UI and end-to-end checks

Playwright (or an equivalent Chromium script) opens
the production or dev server and captures:

- 1440×900, 768×1024, 375×812
- Seed state: pending item 10, preliminary total,
  filters, invoice buttons, demo bar
- After `Завершить подбор №10`: 10/10, final total
- PDF download succeeds
- Reset returns the seed view
- `document.documentElement.scrollWidth` equals
  viewport width at each size

### 14.4 Quality gates

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`
- markdownlint on every Markdown file touched

## 15. Production notes (README only)

The prototype README, written in Russian, describes
the production path without implementing it:

- PostgreSQL tables for orders, items, payers, and
  invoices
- REST resources with the same status model
- Buyer access through signed order tokens or RBAC so
  one customer cannot read another customer's orders
- Invoice generation stored in object storage
- Prototype limits: one order, in-memory state, no
  auth, training requisites

## 16. File map

```text
src/data/order-853933.json
src/domain/types.ts
src/domain/money.ts
src/domain/status.ts
src/domain/order-view.ts
src/server/repositories/order-repository.ts
src/server/repositories/in-memory-order-repository.ts
src/server/repositories/get-order-repository.ts
src/server/schemas/patch-order.ts
src/server/services/order-service.ts
src/server/pdf/invoice-pdf.ts
src/fonts/IBMPlexSans-Regular.ttf
src/fonts/IBMPlexSans-SemiBold.ttf
src/app/api/health/route.ts
src/app/api/orders/[number]/route.ts
src/app/api/orders/[number]/reset/route.ts
src/app/api/orders/[number]/invoice/route.ts
src/app/layout.tsx
src/app/page.tsx
src/app/globals.css
src/components/buyer-portal.tsx
src/components/demo-bar.tsx
src/components/status-summary.tsx
src/components/order-timeline.tsx
src/components/payment-panel.tsx
src/components/item-list.tsx
src/components/order-total.tsx
src/components/invoice-panel.tsx
src/components/payer-card.tsx
tests/unit/*.test.ts
tests/api/*.test.ts
```

Names may gain a small helper file when a listed file
would otherwise mix two responsibilities. They must
not collapse the repository, service, and route layers
into one module.

## 17. Assumptions

1. The home page always loads order `853933`.
2. `processingStatus` is stored, not inferred, so
   `received` and `matching` can both have zero
   matched items and still look different in copy.
3. Demo presets rewrite matching state; live actions
   do not rewind the lifecycle except `reset`.
4. `Отметить оплату` sets `paid` directly so a
   reviewer can finish the payment axis in one click.
5. In-memory state is per server process.
6. Invoice filename in the download header is
   `invoice-DEMO-853933.pdf`, as required by the
   assignment, even though seed metadata mentions
   `invoice-demo.pdf`.
7. UI strings, PDF strings, and `README.md` are
   Russian. Code, tests, commits, this spec, and the
   implementation plan are English.
