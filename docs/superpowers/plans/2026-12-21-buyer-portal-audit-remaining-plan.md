# Buyer Portal Remaining Audit Fixes Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** Close the three remaining production audit
findings: SSR/API reload mismatch, payment at `0/10`,
and idempotent `mark_paid`.

**Architecture:** `GET /api/orders/[number]` sends
`private, no-store`. `BuyerPortal` hydrates from SSR
and then syncs with the live API, ignoring a stale
mount response after a demo action. Payment guards
live in `src/lib/demo-bar.ts` and `OrderService`.
`set_lifecycle` into `received` or `matching` resets
payment to `unpaid`. Repeat `mark_paid` conflicts.

**Tech Stack:** Next.js App Router, TypeScript,
Vitest, Testing Library, Playwright.

## Global Constraints

- English only: code, types, identifiers, comments,
  tests, commits, this plan, and the design spec.
- Russian only: every visible UI string, PDF invoice
  text, and `README.md`.
- Keep «без НДС» unchanged in UI, PDF, and README.
- Keep full SSR HTML on `GET /`.
- Seed order number is `853933`.
- Spec path:
  `docs/superpowers/specs/2026-12-21-buyer-portal-audit-remaining-design.md`.
- Conventional commits.
- markdownlint defaults, 80-character line length,
  on every Markdown file touched.

---

### Task 1: Failing tests for the three audit fixes

**Files:**

- Modify: `tests/api/orders.test.ts`
- Modify: `tests/unit/order-service.test.ts`
- Modify: `tests/unit/demo-bar.test.ts`
- Modify: `tests/component/demo-bar.test.tsx`
- Modify: `tests/component/buyer-portal-ssr.test.tsx`
- Create: `tests/component/buyer-portal-sync.test.tsx`
- Create: `tests/unit/order-sync.test.ts`

**Interfaces:**

- Consumes: current `OrderService`, `DemoBar`,
  `BuyerPortal`, order GET route
- Produces: failing coverage for cache headers,
  payment guards, lifecycle payment reset, strict
  `mark_paid`, mount sync, and the race guard

- [ ] **Step 1: Write API and service tests**

Expect `GET /api/orders/853933` to return
`Cache-Control: private, no-store`.

Expect `mark_payment_checking` and `mark_paid` to
throw / return `409` after `set_lifecycle` to
`received` or `matching`.

Expect `set_lifecycle` from `paid` to `received` or
`matching` to set `paymentStatus` to `unpaid`.

Expect a second `mark_paid` to throw / return `409`.

- [ ] **Step 2: Write demo-bar guard tests**

`canMarkPaymentChecking("unpaid", "received")` is
`false`. `canMarkPaid("unpaid", "matching")` is
`false`. Seed `ready_partial` + `unpaid` stays
enabled. Component tests assert both payment
buttons are disabled with `aria-disabled="true"`
on `received` and `matching`.

- [ ] **Step 3: Write mount sync and race tests**

Extract a small helper:

```ts
export function shouldApplyMountSync(
  startedGeneration: number,
  currentGeneration: number,
): boolean {
  return startedGeneration === currentGeneration;
}
```

Component test: SSR `ready_partial`, mocked GET
returns `matching`; after mount the UI shows
«Подбор позиций». Second test: delay the mount GET,
click a demo action, then resolve the stale GET;
the UI keeps the action result.

SSR test still finds `853933`, `131`,
`Учебный покупатель`, `Скачать`, and `без НДС`.

- [ ] **Step 4: Run the targeted tests and confirm
      they fail**

Run: `npx vitest run tests/api/orders.test.ts
tests/unit/order-service.test.ts
tests/unit/demo-bar.test.ts
tests/unit/order-sync.test.ts
tests/component/demo-bar.test.tsx
tests/component/buyer-portal-ssr.test.tsx
tests/component/buyer-portal-sync.test.tsx`

Expected: FAIL because the new rules and helper
are missing.

- [ ] **Step 5: Commit**

```bash
git add tests docs/superpowers
git commit -m "test: cover remaining audit payment and sync rules"
```

---

### Task 2: Payment guards, lifecycle reset, strict paid

**Files:**

- Modify: `src/lib/demo-bar.ts`
- Modify: `src/components/demo-bar.tsx`
- Modify: `src/server/services/order-service.ts`
- Modify: `tests/unit/order-service.test.ts`
- Modify: `README.md`

**Interfaces:**

- Produces:
  - `canMarkPaymentChecking(paymentStatus, processingStatus)`
  - `canMarkPaid(paymentStatus, processingStatus)`
  - `OrderService` conflicts for payment at
    `processedCount === 0` and repeat `mark_paid`

- [ ] **Step 1: Update enable helpers**

```ts
function hasAvailableInvoice(
  processingStatus: ProcessingStatus,
): boolean {
  return (
    processingStatus !== "received" &&
    processingStatus !== "matching"
  );
}

export function canMarkPaymentChecking(
  paymentStatus: PaymentStatus,
  processingStatus: ProcessingStatus,
): boolean {
  return (
    hasAvailableInvoice(processingStatus) &&
    paymentStatus === "unpaid"
  );
}

export function canMarkPaid(
  paymentStatus: PaymentStatus,
  processingStatus: ProcessingStatus,
): boolean {
  return (
    hasAvailableInvoice(processingStatus) &&
    paymentStatus !== "paid"
  );
}
```

- [ ] **Step 2: Enforce the same rules in OrderService**

On `set_lifecycle` to `received` or `matching`, set
`paymentStatus` to `unpaid`.

`markPaymentChecking` and `markPaid` throw
`OrderConflictError` when `processedCount === 0`.
`markPaid` also throws when already `paid`.

- [ ] **Step 3: Disable DemoBar payment buttons**

Pass `processingStatus` into the helpers. Disabled
buttons keep `disabled` and `aria-disabled="true"`.
Update the Russian `title` when the invoice is not
ready: «Счёт появится после подбора позиций».

- [ ] **Step 4: Update README payment copy**

Document that payment actions need a ready invoice,
that `received`/`matching` reset payment to
`unpaid`, and that repeat `mark_paid` returns 409.
Keep «без НДС».

- [ ] **Step 5: Run unit, component, and API tests**

Run: `npm test`

Expected: payment and `mark_paid` tests PASS. Sync
tests still FAIL until Task 3.

- [ ] **Step 6: Commit**

```bash
git add src/lib/demo-bar.ts src/components/demo-bar.tsx \
  src/server/services/order-service.ts tests README.md
git commit -m "fix: block payment before invoice and strict mark_paid"
```

---

### Task 3: Order GET cache header and mount sync

**Files:**

- Create: `src/lib/order-sync.ts`
- Modify: `src/app/api/orders/[number]/route.ts`
- Modify: `src/components/buyer-portal.tsx`

**Interfaces:**

- Produces: `shouldApplyMountSync`,
  `Cache-Control: private, no-store` on GET order,
  mount fetch with race guard

- [ ] **Step 1: Add the cache header on GET**

```ts
return NextResponse.json(view, {
  headers: { "Cache-Control": "private, no-store" },
});
```

- [ ] **Step 2: Implement mount sync with a generation
      counter**

Keep `useState(initialOrder)` so the first client
render matches SSR. On mount, fetch
`GET /api/orders/853933` with `cache: "no-store"`.
Apply the payload only if
`shouldApplyMountSync` is true. Increment the
generation and abort the mount request when a demo
action starts. If mount sync fails and SSR already
rendered an order, keep that order.

- [ ] **Step 3: Run the full test suite**

Run: `npm test`

Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add src/lib/order-sync.ts \
  src/app/api/orders/\[number\]/route.ts \
  src/components/buyer-portal.tsx tests
git commit -m "fix: sync SSR order view with live API on mount"
```

---

### Task 4: Quality gates and Playwright verification

**Files:**

- Modify: `scripts/verify-viewports.mjs`

- [ ] **Step 1: Run static gates**

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Expected: each command exits 0.

- [ ] **Step 2: Start the production server and verify**

```bash
npm run start
```

Playwright at 1440×900 and 375×812 checks disabled
payment buttons, API 409s, payment reset, repeat
`mark_paid` 409, GET cache header, mount sync, and
no hydration or console errors. Capture screenshots
and inspect them.

- [ ] **Step 3: Commit remaining verification updates**

```bash
git add scripts/verify-viewports.mjs
git commit -m "test: verify remaining audit fixes in the browser"
```

Skip the commit if there is nothing to commit.

---

## Spec coverage

- SSR/API mismatch, cache header, mount sync, race
  guard: Task 3
- Payment guards, DemoBar disable, lifecycle reset:
  Task 2
- Strict `mark_paid`: Task 2
- Tests: Task 1
- README and «без НДС»: Task 2 and Global Constraints
- Lint, typecheck, test, build, Playwright: Task 4
