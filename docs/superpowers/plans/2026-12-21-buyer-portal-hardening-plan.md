# Buyer Portal Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** Harden eight remaining UX and state edge
cases so a reviewer can click through the demo
without 409s, stale PDFs, contradictory copy, or
ragged mobile chrome.

**Architecture:** Enable rules live in
`src/lib/demo-bar.ts` and are applied in `DemoBar`.
Invoice controls read `matchedCount`. Status copy
stays in `buildOrderView`. The PDF route only adds
a cache header. Backend conflict rules stay
unchanged.

**Tech Stack:** Next.js App Router, TypeScript,
Vitest, Testing Library, Playwright, existing
`motion` animations.

## Global Constraints

- English only: code, types, identifiers, comments,
  tests, commits, this plan, and the design spec.
- Russian only: every visible UI string, PDF invoice
  text, and `README.md`.
- Keep «без НДС» unchanged in UI, PDF, and README.
- Keep backend `409 Conflict` for direct API
  callers.
- Seed order number is `853933`.
- Spec path:
  `docs/superpowers/specs/2026-12-21-buyer-portal-hardening-design.md`.
- Conventional commits.
- markdownlint defaults, 80-character line length,
  on every Markdown file touched.
- Do not change PR #2 motion behaviour beyond the
  stage-button layout needed for a clean wrap.

---

### Task 1: Failing tests for enable helpers and copy

**Files:**

- Modify: `tests/unit/demo-bar.test.ts`
- Modify: `tests/unit/order-view.test.ts`
- Modify: `tests/api/invoice.test.ts`

**Interfaces:**

- Produces: `canCompletePendingItem`,
  `canMarkPaymentChecking`, `canMarkPaid`

- [ ] **Step 1: Write helper tests**

```ts
expect(canCompletePendingItem("ready_partial")).toBe(true);
expect(canCompletePendingItem("received")).toBe(false);
expect(canMarkPaymentChecking("unpaid")).toBe(true);
expect(canMarkPaymentChecking("checking")).toBe(false);
expect(canMarkPaid("paid")).toBe(false);
```

- [ ] **Step 2: Write ready_complete next-copy tests**

Assert the three payment-specific `next` strings
from the spec.

- [ ] **Step 3: Write invoice cache-header tests**

Expect `Cache-Control: private, no-store` on inline
and `download=1` responses.

- [ ] **Step 4: Run the targeted tests and confirm
      they fail**

Run: `npx vitest run tests/unit/demo-bar.test.ts
tests/unit/order-view.test.ts
tests/api/invoice.test.ts`

---

### Task 2: Implement helpers, copy, and cache header

**Files:**

- Modify: `src/lib/demo-bar.ts`
- Modify: `src/domain/order-view.ts`
- Modify: `src/app/api/orders/[number]/invoice/route.ts`

- [ ] **Step 1: Add the three enable helpers**
- [ ] **Step 2: Make `ready_complete` `next`
      payment-aware**
- [ ] **Step 3: Add `Cache-Control: private, no-store`
      to PDF responses**
- [ ] **Step 4: Re-run Task 1 tests until they pass**

---

### Task 3: Failing component tests for UI states

**Files:**

- Create: `tests/component/demo-bar.test.tsx`
- Create: `tests/component/summary-invoice-card.test.tsx`
- Create: `tests/component/item-list.test.tsx`

- [ ] **Step 1: DemoBar disables illegal API actions
      and drops duplicated «Развернуть»**
- [ ] **Step 2: Invoice card disables PDF controls
      when `matchedCount === 0`**
- [ ] **Step 3: Desktop pending row shows the
      pending phrase once and `—` in price/sum**
- [ ] **Step 4: Run the new component tests and
      confirm they fail**

---

### Task 4: Implement UI hardening and cleanup

**Files:**

- Modify: `src/components/demo-bar.tsx`
- Modify: `src/components/buyer-portal.tsx`
- Modify: `src/components/summary-invoice-card.tsx`
- Modify: `src/components/item-list.tsx`
- Modify: `scripts/verify-viewports.mjs`
- Delete: `public/file.svg`, `public/globe.svg`,
  `public/next.svg`, `public/vercel.svg`,
  `public/window.svg`

- [ ] **Step 1: Pass `paymentStatus` into `DemoBar`
      and disable illegal actions**
- [ ] **Step 2: Clean collapsed label and mobile
      stage grid while keeping `layoutId`**
- [ ] **Step 3: Disable PDF controls at zero
      matches and show the Russian note**
- [ ] **Step 4: Replace repeated pending price/sum
      copy with `—`**
- [ ] **Step 5: Delete unused SVGs after confirming
      they are unreferenced**
- [ ] **Step 6: Update viewport script assertions**
- [ ] **Step 7: Run `npm test` until green**

---

### Task 5: Verify and open the pull request

- [ ] **Step 1: Run `npm run lint`, `npx tsc --noEmit`,
      `npm test`, and `npm run build`**
- [ ] **Step 2: Start `next start` and run Playwright
      at 1440×900, 768×1024, and 375×812**
- [ ] **Step 3: Commit, push, and open PR #4 into
      `main`**
