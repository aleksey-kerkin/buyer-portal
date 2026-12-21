# Buyer Portal Submission Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** Ship the four pre-submission polish items:
live README demo URL, SSR of `/`, working
`invoice.url`, and a cleaned README AI section.

**Architecture:** The home Server Component loads the
current order from `OrderService` with dynamic
no-store rendering and passes `initialOrder` into
the client portal. Seed invoice metadata points at
the existing PDF route. README updates stay limited
to sections 1 and 8.

**Tech Stack:** Next.js App Router, TypeScript,
Vitest, React `renderToString`, Playwright, existing
`motion` animations.

## Global Constraints

- English only: code, types, identifiers, comments,
  tests, commits, this plan, and the design spec.
- Russian only: every visible UI string, PDF invoice
  text, and `README.md`.
- Keep «без НДС» unchanged in UI, PDF, and README.
- Seed order number is `853933`.
- Seed `invoice.url` is `/api/orders/853933/invoice`.
- Live demo URL is
  `https://buyer-portal-ashy.vercel.app`.
- Spec path:
  `docs/superpowers/specs/2026-12-21-buyer-portal-submission-polish-design.md`.
- Conventional commits.
- markdownlint defaults, 80-character line length, on
  every Markdown file touched.
- Do not change PR #2 motion behaviour.

---

### Task 1: Failing tests for invoice URL and SSR HTML

**Files:**

- Modify: `tests/unit/seed.test.ts`
- Modify: `tests/api/orders.test.ts`
- Create: `tests/component/buyer-portal-ssr.test.tsx`

**Interfaces:**

- Consumes: seed JSON, `GET /api/orders/[number]`,
  `POST /api/orders/[number]/reset`, `BuyerPortal`
- Produces: failing assertions for
  `invoice.url === "/api/orders/853933/invoice"` and
  SSR HTML containing seed order copy

- [ ] **Step 1: Extend the seed test**

In `tests/unit/seed.test.ts`, parse `invoice.url` and
assert:

```ts
expect(order.invoice.url).toBe(
  "/api/orders/853933/invoice",
);
```

- [ ] **Step 2: Extend the order API tests**

In the existing GET seed test, also read
`order.invoice.url` and expect
`/api/orders/853933/invoice`.

In the reset test, expect the restored
`order.invoice.url` to equal the same path.

- [ ] **Step 3: Write the SSR HTML test**

Create `tests/component/buyer-portal-ssr.test.tsx`:

```tsx
/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BuyerPortal } from "@/components/buyer-portal";
import { buildOrderView } from "@/domain/order-view";
import type { Order } from "@/domain/types";

function mockMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("BuyerPortal SSR HTML", () => {
  it("renders seed order copy from initialOrder", () => {
    mockMatchMedia();
    const order = JSON.parse(
      readFileSync(resolve("src/data/order-853933.json"), "utf8"),
    ) as Order;
    const html = renderToString(
      <BuyerPortal initialOrder={buildOrderView(order)} />,
    );

    expect(html).toContain("853933");
    expect(html).toContain("131 786");
    expect(html).toContain("ООО Учебный покупатель");
    expect(html).toContain("Скачать");
    expect(html).not.toContain("Загружаем заказ");
  });
});
```

- [ ] **Step 4: Run the new tests and confirm they fail**

Run:

```bash
npx vitest run tests/unit/seed.test.ts \
  tests/api/orders.test.ts \
  tests/component/buyer-portal-ssr.test.tsx
```

Expected: FAIL because `invoice.url` is still
`/materials/invoice-demo.pdf` and `BuyerPortal` does
not yet accept `initialOrder`.

- [ ] **Step 5: Commit**

```bash
git add tests/unit/seed.test.ts tests/api/orders.test.ts \
  tests/component/buyer-portal-ssr.test.tsx
git commit -m "test: cover invoice url and SSR order HTML"
```

---

### Task 2: Point invoice.url at the PDF route

**Files:**

- Modify: `src/data/order-853933.json`

**Interfaces:**

- Consumes: seed invoice metadata
- Produces: `invoice.url` =
  `/api/orders/853933/invoice`

- [ ] **Step 1: Update the seed URL**

Change only the `url` field:

```json
"url": "/api/orders/853933/invoice"
```

Leave `filename`, `number`, `isTraining`, and `note`
unchanged.

- [ ] **Step 2: Re-run invoice-related tests**

Run:

```bash
npx vitest run tests/unit/seed.test.ts \
  tests/api/orders.test.ts tests/api/invoice.test.ts \
  tests/unit/order-repository.test.ts
```

Expected: seed and API URL assertions PASS. SSR test
still FAIL until Task 3.

- [ ] **Step 3: Commit**

```bash
git add src/data/order-853933.json
git commit -m "fix: point invoice url at the PDF route"
```

---

### Task 3: Server-render the home page

**Files:**

- Modify: `src/app/page.tsx`
- Modify: `src/components/buyer-portal.tsx`

**Interfaces:**

- Consumes: `OrderService.getOrderView("853933")`
- Produces: `BuyerPortal({ initialOrder })` where
  `initialOrder` is `OrderView | null`

- [ ] **Step 1: Load the order on the server**

Replace `src/app/page.tsx` with:

```tsx
import { BuyerPortal } from "@/components/buyer-portal";
import { getOrderRepository } from "@/server/repositories/get-order-repository";
import { OrderService } from "@/server/services/order-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ORDER_NUMBER = "853933";

export default async function Home() {
  const service = new OrderService(getOrderRepository());

  try {
    const initialOrder = await service.getOrderView(ORDER_NUMBER);
    return <BuyerPortal initialOrder={initialOrder} />;
  } catch {
    return <BuyerPortal initialOrder={null} />;
  }
}
```

- [ ] **Step 2: Hydrate the client from initialOrder**

In `src/components/buyer-portal.tsx`:

- Change the export to accept
  `initialOrder: OrderView | null`.
- Initialise state from the prop:

```ts
const [view, setView] = useState<OrderView | null>(
  initialOrder,
);
const [loading, setLoading] = useState(
  initialOrder === null,
);
const [loadError, setLoadError] = useState(false);
```

- Fetch on mount only when there is no server view:

```ts
useEffect(() => {
  if (initialOrder) {
    return;
  }
  void loadOrder();
}, [initialOrder, loadOrder]);
```

Keep mutation reload, error UI, and all PR #2 motion
wrappers unchanged.

- [ ] **Step 3: Run the SSR and full test suite**

Run:

```bash
npx vitest run tests/component/buyer-portal-ssr.test.tsx
npm test
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/app/page.tsx src/components/buyer-portal.tsx
git commit -m "feat: server-render the home order view"
```

---

### Task 4: README demo URL and AI section

**Files:**

- Modify: `README.md`

**Interfaces:**

- Consumes: live Vercel URL and the AI-usage facts
- Produces: Russian README sections 1 and 8

- [ ] **Step 1: Replace the demo placeholder**

In section 1, set the public address to
`https://buyer-portal-ashy.vercel.app`. Keep the
health-check sentence.

- [ ] **Step 2: Rewrite section 8**

Remove the `composer-2.5` paragraph. Keep the
Superpowers and `grok-4.7` description. Add two or
three sentences that the author reviewed the
architecture, verified data and calculations against
the brief, directed design and motion, and can
explain every technical decision.

Do not change «без НДС» anywhere.

- [ ] **Step 3: Lint Markdown**

Run:

```bash
npx --yes markdownlint-cli README.md \
  docs/superpowers/specs/2026-12-21-buyer-portal-submission-polish-design.md \
  docs/superpowers/plans/2026-12-21-buyer-portal-submission-polish-plan.md
```

Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: publish demo URL and tighten AI notes"
```

---

### Task 5: Quality gates and runtime verification

**Files:**

- Modify: any file required to make gates pass

**Interfaces:**

- Consumes: production build and `next start`
- Produces: evidence that lint, types, tests, build,
  curl, and Playwright succeed

- [ ] **Step 1: Run static gates**

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Expected: each command exits 0.

- [ ] **Step 2: Start the production server**

```bash
npm start
```

- [ ] **Step 3: Verify HTML, API, and PDF**

```bash
curl -s http://localhost:3000/
curl -s http://localhost:3000/api/orders/853933
curl -sI http://localhost:3000/api/orders/853933/invoice
```

Expected: home HTML contains `853933`, `131`,
`Учебный покупатель`, and `Скачать`. Order JSON
`invoice.url` is `/api/orders/853933/invoice`.
Invoice response is HTTP 200 `application/pdf`.

- [ ] **Step 4: Run Playwright viewports**

```bash
npm run verify:viewports
```

Expected: 1440×900 and 375×812 pass with zero
console errors, zero hydration warnings, and intact
motion.

- [ ] **Step 5: Commit remaining fixes if needed**

Skip the commit if the tree is clean.

---

## Spec coverage

- README demo URL: Task 4
- SSR `/` with dynamic no-store load: Task 3
- Working `invoice.url`: Task 2
- README AI section: Task 4
- Tests for SSR HTML and `invoice.url`: Task 1
- Verification gates: Task 5
- «без НДС» untouched: Global Constraints
