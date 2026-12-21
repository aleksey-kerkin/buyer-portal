# Buyer Portal Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to
> implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Linear / Stripe-grade Framer Motion
across the Buyer Portal while keeping the industrial
layout, Russian copy, and existing tests.

**Architecture:** Motion stays in client components.
Shared tokens live in `src/lib/motion.ts`. Collapse
rules live in `src/lib/demo-bar.ts`. The portal is
wrapped in `MotionConfig reducedMotion="user"`.
Domain, API, and PDF code stay unchanged.

**Tech Stack:** Next.js 15 App Router, React 19,
`motion` (`motion/react`), Vitest, Playwright,
Tailwind CSS 4.

## Global Constraints

- UI copy, aria-labels, PDF text, and `README.md`
  stay Russian.
- Code, types, comments, tests, commits, spec, and
  plan stay English.
- Easing is `EASE_OUT_EXPO = [0.22, 1, 0.36, 1]`.
  Durations stay in the 250ms–450ms range, plus a
  1000ms highlight. No springs.
- `prefers-reduced-motion: reduce` disables
  transforms, counters, and highlights.
- Entrance must not block SSR or cause layout shift.
- Mobile demo bar auto-collapses only after a
  successful API action, never after a stage preset.
- Desktop demo bar stays open unless the user
  collapses it.
- Existing tests must keep passing.

---

### Task 1: Motion tokens and reduced-motion helper

**Files:**

- Create: `src/lib/motion.ts`
- Test: `tests/unit/motion.test.ts`

**Interfaces:**

- Produces: `EASE_OUT_EXPO`, `MOTION_DURATION`,
  `HIGHLIGHT_DURATION_MS`, `prefersReducedMotion()`,
  `tween()`, entrance / status / list variants.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import {
  EASE_OUT_EXPO,
  HIGHLIGHT_DURATION_MS,
  MOTION_DURATION,
} from "@/lib/motion";

describe("motion tokens", () => {
  it("uses the expo-out curve and industrial durations", () => {
    expect(EASE_OUT_EXPO).toEqual([0.22, 1, 0.36, 1]);
    expect(MOTION_DURATION.entrance).toBe(0.32);
    expect(MOTION_DURATION.counter).toBe(0.45);
    expect(HIGHLIGHT_DURATION_MS).toBe(1000);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/motion.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write `src/lib/motion.ts`**

Export the tokens from the spec, a `tween(duration)`
helper, `prefersReducedMotion()`, and variants for
entrance, status swap, and list items. SSR-safe
`prefersReducedMotion` returns `false` when `window`
is undefined.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/motion.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/motion.ts tests/unit/motion.test.ts
git commit -m "feat: add shared motion tokens"
```

---

### Task 2: Demo-bar collapse rules

**Files:**

- Create: `src/lib/demo-bar.ts`
- Test: `tests/unit/demo-bar.test.ts`

**Interfaces:**

- Consumes: demo action type names from
  `src/components/demo-bar.tsx`.
- Produces: `isApiDemoAction(type)`,
  `shouldAutoCollapseDemoBar({ isDesktop, actionType,
  succeeded })`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { shouldAutoCollapseDemoBar } from "@/lib/demo-bar";

describe("shouldAutoCollapseDemoBar", () => {
  it("collapses on mobile after a successful API action", () => {
    expect(
      shouldAutoCollapseDemoBar({
        isDesktop: false,
        actionType: "complete_pending_item",
        succeeded: true,
      }),
    ).toBe(true);
  });

  it("keeps the bar open after a stage preset", () => {
    expect(
      shouldAutoCollapseDemoBar({
        isDesktop: false,
        actionType: "preset",
        succeeded: true,
      }),
    ).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/demo-bar.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement the helper**

API types: `complete_pending_item`,
`mark_payment_checking`, `mark_paid`, `reset`.
Return true only when `!isDesktop && succeeded &&
isApiDemoAction(actionType)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/demo-bar.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/demo-bar.ts tests/unit/demo-bar.test.ts
git commit -m "feat: add mobile demo-bar collapse rules"
```

---

### Task 3: Animated total helper and component

**Files:**

- Create: `src/lib/animated-total.ts`
- Create: `src/components/animated-total.tsx`
- Modify: `vitest.config.ts`
- Modify: `package.json`
- Test: `tests/unit/animated-total.test.ts`
- Test: `tests/component/animated-total.test.tsx`

**Interfaces:**

- Consumes: `formatRubles`, `MOTION_DURATION.counter`,
  `prefersReducedMotion`.
- Produces: `interpolateKopecks(from, to, progress)`,
  `<AnimatedTotal kopecks={number} />`.

- [ ] **Step 1: Write the failing unit test**

```ts
import { describe, expect, it } from "vitest";
import { interpolateKopecks } from "@/lib/animated-total";
import { formatRubles } from "@/domain/money";

describe("interpolateKopecks", () => {
  it("hits seed and completed totals at the ends", () => {
    expect(interpolateKopecks(13178600, 13924600, 0)).toBe(
      13178600,
    );
    expect(interpolateKopecks(13178600, 13924600, 1)).toBe(
      13924600,
    );
    expect(formatRubles(13924600)).toBe("139 246,00 ₽");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/animated-total.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement interpolation and the component**

`interpolateKopecks` rounds to the nearest kopeck.
`AnimatedTotal` animates with `motion/react` over
450ms, snaps when reduced motion is on, and keeps
`data-testid="order-total"`.

Install `motion`, `@testing-library/react`, and
`@testing-library/jest-dom`. Point component tests
at jsdom.

- [ ] **Step 4: Write a component test that the seed
      total renders**

Render `<AnimatedTotal kopecks={13178600} />` and
expect `131 786,00 ₽`.

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/unit/animated-total.test.ts tests/component/animated-total.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/animated-total.ts \
  src/components/animated-total.tsx \
  tests/unit/animated-total.test.ts \
  tests/component/animated-total.test.tsx \
  vitest.config.ts package.json package-lock.json
git commit -m "feat: add animated order total counter"
```

---

### Task 4: Motion provider, highlight, and CSS tokens

**Files:**

- Create: `src/components/motion-provider.tsx`
- Create: `src/components/highlight-frame.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/components/buyer-portal.tsx`
- Test: `tests/unit/motion.test.ts`

**Interfaces:**

- Produces: `<MotionProvider>`, highlight class
  timing of 1000ms.

- [ ] **Step 1: Extend the motion unit test for
      highlight duration** (already 1000 in Task 1).

- [ ] **Step 2: Wrap BuyerPortal in MotionProvider**

`MotionProvider` renders
`<MotionConfig reducedMotion="user">{children}</MotionConfig>`.

- [ ] **Step 3: Update CSS**

Set `.update-highlight` to 1000ms pine flash.
Keep `.status-guidance-fade` and `.demo-collapse`.
Keep the reduced-motion media query that zeros
animation and transition durations.

- [ ] **Step 4: Raise highlight pulse to 1000ms in
      `buyer-portal.tsx`**

- [ ] **Step 5: Commit**

```bash
git add src/components/motion-provider.tsx \
  src/components/highlight-frame.tsx \
  src/app/globals.css \
  src/components/buyer-portal.tsx
git commit -m "feat: wrap portal in MotionConfig and lengthen highlight"
```

---

### Task 5: Zone 1 entrance and Zone 2 status motion

**Files:**

- Modify: `src/components/buyer-portal.tsx`
- Modify: `src/components/order-header.tsx`
- Modify: `src/components/status-summary.tsx`
- Modify: `src/components/order-timeline.tsx`
- Modify: `src/components/summary-invoice-card.tsx`
- Modify: `src/components/item-list.tsx`

**Interfaces:**

- Consumes: entrance variants, status swap variants,
  `useChangePulse` for badge and guidance keys.

- [ ] **Step 1: Add staggered entrance after mount**

Header, status, summary, items. Use a mounted flag
so SSR HTML stays visible.

- [ ] **Step 2: Animate timeline connector fill**

`scaleX` from `md`, `scaleY` below `md`, 320ms, only
when a connector is complete.

- [ ] **Step 3: Swap status guidance with
      AnimatePresence**

Key the block on processing + payment codes.

- [ ] **Step 4: Pulse header badges on status change**

- [ ] **Step 5: Commit**

```bash
git add src/components
git commit -m "feat: animate entrance, timeline, status, and badges"
```

---

### Task 6: Zone 3 total, Zone 4 filters, Zone 5 demo bar

**Files:**

- Modify: `src/components/summary-invoice-card.tsx`
- Modify: `src/components/item-list.tsx`
- Modify: `src/components/demo-bar.tsx`
- Modify: `src/components/buyer-portal.tsx`

- [ ] **Step 1: Use AnimatedTotal and 1000ms highlight
      on the total and item 10**

- [ ] **Step 2: Sliding layoutId pills on stage
      buttons and filter tabs**

- [ ] **Step 3: AnimatePresence + layout on the item
      list**

- [ ] **Step 4: Auto-collapse the demo bar after
      successful mobile API actions**

`handleAction` returns success. DemoBar calls
`shouldAutoCollapseDemoBar`. Stage presets leave the
bar open.

- [ ] **Step 5: Commit**

```bash
git add src/components
git commit -m "feat: animate total, filters, and mobile demo bar"
```

---

### Task 7: Verification script, README, full checks

**Files:**

- Modify: `scripts/verify-viewports.mjs`
- Modify: `README.md`

- [ ] **Step 1: Extend Playwright checks**

Keep overflow, copy, PDF, and reduced-motion
assertions. Add console / hydration listeners.
Capture stage, filter, and complete-item screenshots.
At 375×812 after `Завершить подбор №10`, assert the
demo bar is collapsed and `139 246,00 ₽` is inside
the viewport.

- [ ] **Step 2: Update the Russian README**

Describe motion, reduced-motion, and mobile demo-bar
collapse. Keep line length readable.

- [ ] **Step 3: Run the full gate**

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
npm start
node scripts/verify-viewports.mjs
```

- [ ] **Step 4: Commit**

```bash
git add scripts/verify-viewports.mjs README.md
git commit -m "test: verify motion across desktop and mobile viewports"
```
