# Buyer Portal Paid Amount and Surcharge Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** Track `paidKopecks`, surface a surcharge
when the invoice total grows after payment, and keep
the mobile demo bar open after API actions.

**Architecture:** `Order.paidKopecks` is stored.
`OrderService` clamps and derives payment status
after every mutation. `OrderView.summary` exposes
`paidKopecks` and `remainingKopecks`. UI, PDF, and
README read those fields. Demo bar collapse is
manual only.

**Tech Stack:** Next.js App Router, TypeScript,
Vitest, pdf-lib, Playwright.

## Global Constraints

- English only: code, types, identifiers, comments,
  tests, commits, this plan, and the design spec.
- Russian only: every visible UI string, PDF invoice
  text, and `README.md`.
- Keep «без НДС» unchanged in UI, PDF, and README.
- Seed order number is `853933`.
- Spec path:
  `docs/superpowers/specs/2026-12-21-buyer-portal-surcharge-design.md`.
- Conventional commits.
- markdownlint defaults, 80-character line length, on
  every Markdown file touched.

---

### Task 1: Domain types, seed, and remaining helper

**Files:**

- Modify: `src/domain/types.ts`
- Modify: `src/domain/money.ts`
- Modify: `src/domain/status.ts`
- Modify: `src/data/order-853933.json`
- Modify: `tests/unit/seed.test.ts`
- Modify: `tests/unit/money.test.ts`

**Interfaces:**

- Produces: `PaymentStatus` includes
  `"partially_paid"`; `Order.paidKopecks`;
  `remainingKopecks(totalKopecks, paidKopecks)`

- [ ] **Step 1: Write failing seed and money tests**

Assert seed `paidKopecks === 0` and
`remainingKopecks(13924600, 13178600) === 746000`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/seed.test.ts tests/unit/money.test.ts`

- [ ] **Step 3: Add types, helper, label, seed field**

```ts
export type PaymentStatus =
  | "unpaid"
  | "checking"
  | "partially_paid"
  | "paid";

export function remainingKopecks(
  totalKopecks: number,
  paidKopecks: number,
): number {
  return Math.max(0, totalKopecks - paidKopecks);
}
```

`PAYMENT_LABELS.partially_paid = "Требуется доплата"`.

- [ ] **Step 4: Re-run the unit tests**

- [ ] **Step 5: Commit**

```bash
git add src/domain src/data tests/unit/seed.test.ts tests/unit/money.test.ts
git commit -m "feat: track paidKopecks and partially_paid status"
```

---

### Task 2: Order view copy and summary amounts

**Files:**

- Modify: `src/domain/order-view.ts`
- Modify: `tests/unit/order-view.test.ts`

**Interfaces:**

- Consumes: `remainingKopecks`, `PAYMENT_LABELS`
- Produces: `summary.paidKopecks`,
  `summary.remainingKopecks`, surcharge next/action
  copy, `buyerActionRequired` for `partially_paid`

- [ ] **Step 1: Write failing order-view tests**

Cover seed remaining `13178600`, labels, and
`partially_paid` next copy containing
`7 460,00 ₽` and `без НДС`.

- [ ] **Step 2: Run the order-view tests and confirm fail**

- [ ] **Step 3: Implement summary fields and copy**

Keep seed unpaid `ready_partial` strings unchanged.
Use `formatRubles` for the remaining amount.

- [ ] **Step 4: Re-run order-view tests**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: expose remaining payment on the order view"
```

---

### Task 3: Service payment reconciliation

**Files:**

- Modify: `src/server/services/order-service.ts`
- Modify: `tests/unit/order-service.test.ts`
- Modify: `tests/api/orders.test.ts`

**Interfaces:**

- Consumes: `remainingKopecks`
- Produces: surcharge transitions listed in the spec

- [ ] **Step 1: Write failing service and API tests**

Required cases:

1. `mark_paid` at seed, then `complete_pending_item`
   → `partially_paid`, `paidKopecks === 13178600`,
   `remainingKopecks === 746000`.
2. From that state, `mark_payment_checking` then
   `mark_paid` → `paid`, remaining `0`; repeat
   `mark_paid` throws / returns `409`.
3. `set_lifecycle` `received` / `matching` clears
   `paidKopecks`.
4. Pay at `10/10`, switch to `ready_partial` →
   `paidKopecks === 13178600`, `paid`.
5. `checking` with `paidKopecks === 0`, then
   complete item 10 → `unpaid`.
6. Reset restores `paidKopecks === 0`.

Update the existing test that pays at seed and then
moves to `ready_complete`: that path now yields
`partially_paid`, not `paid`.

- [ ] **Step 2: Run the tests and confirm fail**

- [ ] **Step 3: Implement reconcile after totals**

After `recomputeTotals`:

- `mark_paid` sets `paidKopecks = totalKopecks` and
  `paid`, unless remaining is already `0` → conflict.
- `mark_payment_checking` allows `partially_paid`.
- Other mutations clamp `paidKopecks` and derive
  status. Checking with zero paid resets to unpaid
  when the total changes.
- `received` / `matching` zero `paidKopecks`.

- [ ] **Step 4: Re-run service and API tests**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: reconcile payment after invoice total changes"
```

---

### Task 4: UI, PDF, demo-bar enable rules

**Files:**

- Modify: `src/lib/demo-bar.ts`
- Modify: `src/components/demo-bar.tsx`
- Modify: `src/components/summary-invoice-card.tsx`
- Modify: `src/components/order-header.tsx`
- Modify: `src/components/buyer-portal.tsx`
- Modify: `src/server/pdf/invoice-pdf.ts`
- Modify: `tests/unit/demo-bar.test.ts`
- Modify: `tests/component/demo-bar.test.tsx`
- Modify: `tests/component/summary-invoice-card.test.tsx`
- Modify: `tests/unit/invoice-pdf.test.ts`

- [ ] **Step 1: Write failing UI, PDF, and enable tests**

- `canMarkPaymentChecking("partially_paid", ...)` is
  true when an invoice exists.
- Summary card shows `Оплачено` and `К доплате` only
  when paid and remaining are both positive.
- Seed card does not show those lines.
- PDF for a partially paid fully matched order is
  `%PDF` and the generator receives surcharge
  amounts.

- [ ] **Step 2: Run those tests and confirm fail**

- [ ] **Step 3: Implement UI, PDF, and enable rules**

Ochre badge for `partially_paid`. Pass summary
amounts into `SummaryInvoiceCard`. Draw surcharge
lines in `drawTotal`. Keep «без НДС».

- [ ] **Step 4: Re-run the targeted tests**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: show surcharge amounts in UI and PDF"
```

---

### Task 5: Stop mobile demo-bar auto-collapse

**Files:**

- Modify: `src/lib/demo-bar.ts`
- Modify: `src/components/demo-bar.tsx`
- Modify: `tests/unit/demo-bar.test.ts`
- Modify: `tests/component/demo-bar.test.tsx`
- Modify: `scripts/verify-viewports.mjs`

- [ ] **Step 1: Write failing tests**

Remove auto-collapse expectations. Add a component
test: on a mobile matchMedia mock, expand the bar,
run an API action, and assert the action buttons
stay visible.

- [ ] **Step 2: Run demo-bar tests and confirm fail**

- [ ] **Step 3: Remove auto-collapse**

`runAction` only calls `onAction`. Delete
`shouldAutoCollapseDemoBar` and `isApiDemoAction`
if they have no remaining callers. Manual expand
and collapse stay.

- [ ] **Step 4: Re-run demo-bar tests**

- [ ] **Step 5: Commit**

```bash
git commit -m "fix: keep the mobile demo bar open after API actions"
```

---

### Task 6: README, full verification, PR

**Files:**

- Modify: `README.md`

- [ ] **Step 1: Update README payment table and demo notes**

Add `partially_paid` / `Требуется доплата`. Describe
the surcharge path. Remove auto-collapse wording.
Keep «без НДС».

- [ ] **Step 2: Run quality gates**

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

- [ ] **Step 3: Playwright against `npm run start`**

Desktop `1440×900` and mobile `375×812`. Walk the
surcharge flow. Confirm the mobile demo bar stays
open after API actions. Capture screenshots.

- [ ] **Step 4: markdownlint every touched Markdown file**

- [ ] **Step 5: Commit, push, open PR targeting main**
