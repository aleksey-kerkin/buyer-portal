# Buyer Portal Submission Polish Design

Date: 2026-12-21
Status: Approved for implementation
Product: Buyer Portal (Кабинет покупателя)
Base: `main` after PR #2 merge
`fd82e03956347b4a828b76ba8251b19adedcf45e`

## 1. Purpose

This change is the final pre-submission polish for the
Buyer Portal. It publishes the live demo URL, renders
the seed order in the first HTML response, points
`invoice.url` at the working PDF endpoint, and
tightens the README AI section.

The four items below are the entire scope.

## 2. Goals and non-goals

### Goals

1. Replace the README demo placeholder with
   `https://buyer-portal-ashy.vercel.app`.
2. Server-render the home page with the current
   in-memory order so `curl` of `/` contains the
   Russian order content.
3. Change seed `invoice.url` from the missing
   `/materials/invoice-demo.pdf` path to
   `/api/orders/853933/invoice`.
4. Remove the README sentence that says
   `composer-2.5` was unused, and add a short
   author-review statement.

### Non-goals

- Changing the «без НДС» wording in the UI, PDF, or
  README.
- Changing layout, copy, motion tokens, or demo
  actions from PR #2.
- Adding authentication, persistence, or new pages.
- Rewriting historical Superpowers specs or plans.

## 3. README live demo URL

File: `README.md`, section 1, «Ссылка на демо».

Replace:

```text
Публичный адрес на Vercel: будет добавлена после
деплоя.
```

with a public link to
`https://buyer-portal-ashy.vercel.app`.

The health-check sentence stays. All README text
stays Russian. Lines stay within 80 characters.

## 4. Server-side rendering of `/`

### Current behaviour

`src/app/page.tsx` is a Server Component that only
renders the client `BuyerPortal`. `BuyerPortal`
starts with `view = null` and `loading = true`, so
the server HTML is the loading line
`Загружаем заказ…`. The browser then fetches
`GET /api/orders/853933`.

### Target behaviour

`src/app/page.tsx` stays a Server Component and
loads order `853933` on the server through
`OrderService` and `getOrderRepository()`. It passes
the resulting `OrderView` to `BuyerPortal` as
`initialOrder`.

The page is dynamic and uncached:

- `export const dynamic = "force-dynamic"`
- `export const revalidate = 0`

Reload must reflect live in-memory demo state in
the same Node process. A static build snapshot of
the seed is not acceptable.

### Client portal

`BuyerPortal` accepts
`initialOrder: OrderView | null`.

- When `initialOrder` is present, React state starts
  from that view, `loading` is `false`, and the
  first client render matches the server HTML.
- The mount effect does not refetch when
  `initialOrder` is present. Demo mutations still
  call the REST API and reload the view.
- When `initialOrder` is `null`, the existing
  loading, error, and retry path remains.

Hydration must produce zero React mismatches.
Framer Motion / `motion` animations from PR #2 stay
in place: `Entrance` still waits until mount before
animating, so SSR HTML stays fully visible and
layout-stable.

### Failure path

If the repository cannot return order `853933`,
the page passes `initialOrder={null}` and the
client shows the existing Russian error state.

## 5. Invoice URL

Seed file `src/data/order-853933.json`:

```json
"url": "/api/orders/853933/invoice"
```

`filename` stays `invoice-demo.pdf`. The invoice
number, training flag, and note stay unchanged.

Reset restores the seed, so reset also returns the
working URL. Lifecycle presets clone seed items and
keep the stored invoice metadata.

The UI download and open links already target
`/api/orders/853933/invoice`. After this change,
`order.invoice.url` matches that endpoint.

`GET /api/orders/853933/invoice` continues to
return HTTP 200 and `application/pdf`.

## 6. README AI section

File: `README.md`, section 8.

Remove the paragraph that says `composer-2.5` was
not used.

Keep a concise, honest account of the tools and
models used: Superpowers spec/plan workflow,
`grok-4.7` with high reasoning and fast mode off.

Add two or three short Russian sentences stating
that the author reviewed the architecture, checked
all data and calculations against the brief,
directed the design and motion specifications, and
can explain every technical decision.

## 7. Tests

Update or add Vitest coverage:

- Seed JSON `invoice.url` is
  `/api/orders/853933/invoice`.
- `GET /api/orders/853933` returns that same
  `order.invoice.url`.
- Reset restores that URL.
- Server-rendered `BuyerPortal` HTML with the seed
  `initialOrder` contains `853933`, `131 786`,
  `ООО Учебный покупатель`, and `Скачать`, and does
  not contain `Загружаем заказ…`.

Existing tests stay green.

## 8. Verification

Quality gates:

- `npm run lint`
- `npx tsc --noEmit`
- `npm test`
- `npm run build`

Against `next start`:

- `curl -s http://localhost:3000/` contains
  `853933`, `131`, `Учебный покупатель`, and
  `Скачать`.
- `curl -s http://localhost:3000/api/orders/853933`
  returns `invoice.url` =
  `/api/orders/853933/invoice`.
- Fetching that invoice URL returns HTTP 200 and
  `application/pdf`.
- Playwright at 1440×900 and 375×812 reports zero
  console errors, zero hydration warnings, and
  intact motion from PR #2.

## 9. Language

- Russian: UI copy, PDF invoice text, `README.md`.
- English: code, types, comments, tests, commits,
  this spec, and the implementation plan.
