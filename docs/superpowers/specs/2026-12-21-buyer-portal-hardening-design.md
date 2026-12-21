# Buyer Portal Hardening Design

Date: 2026-12-21
Status: Approved for implementation
Product: Buyer Portal (Кабинет покупателя)
Base: `main` after PR #3 merge
`feab397fccf52840ee7ab702b57a6aabac25d6cc`

## 1. Purpose

This change hardens remaining UX and state edge
cases found in a strict reviewer audit. A reviewer
clicking through the demo must not hit accidental
HTTP 409 responses, stale PDFs, contradictory
status copy, or ragged mobile chrome.

The eight items below are the entire scope.

## 2. Goals and non-goals

### Goals

1. Disable invalid demo-bar API action buttons
   while keeping backend `409 Conflict` for direct
   API callers.
2. Disable invoice PDF controls when
   `matchedCount === 0`.
3. Make the `ready_complete` «Дальше» line
   payment-aware.
4. Send `Cache-Control: private, no-store` on PDF
   invoice responses.
5. Remove the duplicated «Развернуть» label on the
   collapsed mobile demo bar.
6. Show «Цена и срок уточняются» once per desktop
   pending row.
7. Give the five stage buttons a clean wrap on
   `375px` while keeping the Framer Motion
   `layoutId` indicator.
8. Delete unused `create-next-app` SVGs from
   `public/`.

### Non-goals

- Changing the «без НДС» wording in the UI, PDF,
  or README.
- Changing backend lifecycle, payment, or conflict
  rules.
- Adding authentication, persistence, or new
  pages.
- Rewriting historical Superpowers specs or plans.

## 3. Demo-bar API action buttons

File: `src/components/demo-bar.tsx`.
Helpers: `src/lib/demo-bar.ts`.

`DemoBar` receives `paymentStatus` in addition to
`processingStatus`.

Enable rules:

- «Завершить подбор №10» is enabled only when
  `processingStatus === "ready_partial"`. It is
  disabled in `received`, `matching`,
  `ready_complete`, and `shipped`.
- «Проверяем оплату» is disabled when
  `paymentStatus === "checking"` or
  `paymentStatus === "paid"`.
- «Отметить оплату» is disabled when
  `paymentStatus === "paid"`.
- Existing `busy` disabling still applies.

Disabled buttons keep the current disabled
styling, set `aria-disabled`, and expose a short
Russian `title` tooltip. The backend still returns
`409 Conflict` for illegal direct API calls.

## 4. Invoice PDF controls at zero matches

File: `src/components/summary-invoice-card.tsx`.

When `summary.matchedCount === 0` (`received` or
`matching`):

- «Скачать счёт PDF» and «Открыть PDF» render in a
  disabled, non-navigating state.
- A short Russian note appears:
  «Счёт сформируется после подбора позиций».

When `matchedCount > 0` (`ready_partial`,
`ready_complete`, `shipped`), both links stay
active as they are today.

This prevents a `0,00 ₽` PDF that contradicts
«После подбора появятся цены, сроки и счёт».

## 5. Payment-aware `ready_complete` next copy

File: `src/domain/order-view.ts`.

When `processingStatus === "ready_complete"`,
`status.next` depends on payment:

- `unpaid`:
  «После оплаты заказ можно комплектовать к
  отгрузке.»
- `checking`:
  «После подтверждения оплаты начнём комплектацию
  к отгрузке.»
- `paid`:
  «Передаём заказ на комплектацию и отгрузку.»

The paid line must not sit above
«Оплата получена. Ожидайте комплектацию и
отгрузку.» while still telling the buyer to pay
first. Other processing statuses keep their
current `next` copy.

## 6. PDF cache headers

File: `src/app/api/orders/[number]/invoice/route.ts`.

Both inline and `?download=1` PDF responses
include:

```http
Cache-Control: private, no-store
```

Browsers and proxies must not serve a stale PDF
after a demo state transition. Error responses
keep their current headers.

## 7. Collapsed mobile demo-bar label

File: `src/components/demo-bar.tsx`.

The collapsed left label currently reads
`Демо-режим · Подобрано частично · Развернуть`
beside the `[Развернуть]` button. The left label
becomes `Демо-режим · <status>` with no trailing
`· Развернуть`.

## 8. Desktop pending table rows

File: `src/components/item-list.tsx`.

On desktop pending rows, «Цена и срок уточняются»
stays once in the item status cell. The `Цена` and
`Сумма` columns show an em dash `—` instead of
repeating the full phrase. Mobile cards stay
unchanged.

## 9. Mobile stage-button wrap

File: `src/components/demo-bar.tsx`.

The current single-border `flex-wrap` group leaves
dangling right borders at `375px`. Below the
desktop breakpoint the five stage buttons use a
two-column grid of individually bordered pills.
Desktop keeps the segmented control. The Framer
Motion `layoutId="demo-stage-pill"` indicator
stays on both layouts.

## 10. Unused public SVGs

Delete these unreferenced files:

- `public/file.svg`
- `public/globe.svg`
- `public/next.svg`
- `public/vercel.svg`
- `public/window.svg`

Confirm nothing in the repository references them.

## 11. Tests

Add or update Vitest coverage for every fixed edge
case:

- Demo-bar enable helpers for each processing and
  payment combination.
- Component tests for disabled API buttons,
  collapsed label, and stage-button markup.
- Component tests for disabled PDF controls at
  `matchedCount === 0` and active links otherwise.
- Order-view tests for the three `ready_complete`
  `next` lines.
- Invoice route tests for
  `Cache-Control: private, no-store` on inline and
  download responses.
- Desktop pending-row test that the pending phrase
  appears once and price/sum cells show `—`.
- Backend `409` coverage remains green.

Existing tests stay green. Update
`scripts/verify-viewports.mjs` for the new
collapsed label and the new disabled states.

## 12. Verification

Quality gates:

- `npm run lint`
- `npx tsc --noEmit`
- `npm test`
- `npm run build`

Against `next start`, Playwright at 1440×900,
768×1024, and 375×812 reports:

- zero console errors, failed requests
  (`status >= 400`), hydration warnings, and
  horizontal overflow across states and
  transitions;
- disabled demo-bar actions and `0/10` PDF
  buttons as specified;
- non-contradictory `ready_complete` + `paid`
  copy;
- `GET /api/orders/853933/invoice` returns
  `Cache-Control: private, no-store`;
- mobile collapsed bar has no duplicated
  «Развернуть», stage buttons wrap cleanly, and
  motion remains smooth.

## 13. Language

- Russian: UI copy, PDF invoice text, `README.md`.
- English: code, types, comments, tests, commits,
  this spec, and the implementation plan.
