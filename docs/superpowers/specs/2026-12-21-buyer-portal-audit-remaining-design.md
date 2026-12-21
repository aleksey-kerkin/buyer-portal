# Buyer Portal Remaining Audit Fixes

Date: 2026-12-21
Status: Approved for implementation
Product: Buyer Portal (Кабинет покупателя)
Base: `main` after PR #4 merge
`0270a53de1ccbc359e452f28e063f5e94faf1357`

## 1. Purpose

This change closes the three remaining production
audit findings after PR #4. A reviewer reloading
the page on Vercel, clicking payment actions at
`0/10`, or repeating `mark_paid` must see a
consistent live state and legal domain rules.

The three items below are the entire scope.

## 2. Goals and non-goals

### Goals

1. Reconcile SSR HTML with the live API after
   reload when serverless instances hold different
   in-memory order states.
2. Disallow payment transitions while no positions
   are ready (`received` and `matching`,
   `processedCount === 0`).
3. Make `mark_paid` strict: a second call on an
   already paid order returns `409 Conflict`.

### Non-goals

- Changing the «без НДС» wording in the UI, PDF,
  or README.
- Adding persistent storage, authentication, or
  new pages.
- Rewriting historical Superpowers specs or plans.
- Changing invoice PDF cache headers, which
  already send `private, no-store`.

## 3. SSR and API state mismatch

On Vercel, `GET /` and `GET /api/orders/[number]`
may run in different serverless isolates. Each
isolate has its own in-memory repository. After a
demo mutation, a reload can SSR one snapshot and
later API reads can return another.

### 3.1 Cache header

`GET /api/orders/[number]` success responses send:

```http
Cache-Control: private, no-store
```

Invoice responses keep the same header from PR #4.

### 3.2 Mount sync

`GET /` still server-renders the full order HTML.
The first paint must still contain `853933`,
`131`, `Учебный покупатель`, `Скачать`, and
`без НДС`.

`BuyerPortal` keeps that SSR snapshot as the
initial client state so hydration matches. After
mount it fetches
`GET /api/orders/${order.number}` with
`cache: "no-store"` and, if the live view differs,
replaces the client state with the API view.

If the mount fetch fails and SSR already provided
an order, the page keeps the SSR view. It does
not switch to the load-error screen.

### 3.3 Race guard

If the reviewer starts a demo action before the
mount sync resolves, the stale mount response is
ignored. A generation counter increments when a
demo action starts. The mount handler applies its
result only when the generation is unchanged.
The in-flight mount request is also aborted.

A later user action must never be overwritten by
the older mount payload.

## 4. Payment actions require a ready invoice

Payment is meaningful only after at least one
position is matched. `received` and `matching`
always have `processedCount === 0` and a disabled
invoice.

### 4.1 Domain guards

`canMarkPaymentChecking` and `canMarkPaid` take
both `paymentStatus` and `processingStatus`.

Payment transitions are allowed only when
`processingStatus` is not `received` and not
`matching` (equivalently `processedCount > 0`).

- `canMarkPaymentChecking`: invoice available and
  `paymentStatus === "unpaid"`.
- `canMarkPaid`: invoice available and
  `paymentStatus !== "paid"`.

`DemoBar` disables «Проверяем оплату» and
«Отметить оплату» in `received` and `matching`
with `disabled` and `aria-disabled="true"`.

### 4.2 Service conflicts

`OrderService` throws `OrderConflictError` when
`PATCH` uses `mark_payment_checking` or
`mark_paid` and `processedCount === 0`. The route
maps that error to HTTP `409 Conflict`.

### 4.3 Lifecycle reset of payment

When `set_lifecycle` moves the order into
`received` or `matching`, `paymentStatus` is set
to `unpaid`. An order must never show «Оплачен»
together with `0,00 ₽` and a disabled invoice.

Presets `ready_partial`, `ready_complete`, and
`shipped` still preserve the current payment
status.

## 5. Strict `mark_paid`

`PATCH` with `{ "action": "mark_paid" }` when
`paymentStatus === "paid"` throws
`OrderConflictError` and the route returns
`409 Conflict`. The action is no longer
idempotent.

`mark_paid` remains allowed from `unpaid` and
`checking` when an invoice is available.

## 6. Tests

Add or update Vitest coverage for:

- Mount sync applying the live API view after SSR.
- Race guard ignoring a stale mount response after
  a demo action.
- Payment guards at `received` and `matching`.
- `set_lifecycle` resetting payment to `unpaid` at
  `received` and `matching`.
- `Cache-Control: private, no-store` on
  `GET /api/orders/[number]`.
- `409` on repeat `mark_paid`.
- SSR HTML still containing the seed needles,
  including `без НДС`.

Existing tests that assumed payment preservation
on `received`/`matching` or idempotent `mark_paid`
are updated to the new rules.

## 7. Verification

Quality gates:

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`

Against `next start`, Playwright at 1440×900 and
375×812 confirms:

- payment buttons disabled on `received` and
  `matching`;
- API `409` for `mark_payment_checking` and
  `mark_paid` in those states;
- `set_lifecycle` from `paid` back to `received`
  or `matching` resets payment to `unpaid`;
- repeat `mark_paid` returns `409`;
- `GET /api/orders/853933` returns
  `Cache-Control: private, no-store`;
- client sync on load without hydration or
  console errors.

## 8. Language

- Russian: UI copy, PDF invoice text, `README.md`.
- English: code, types, comments, tests, commits,
  this spec, and the implementation plan.
