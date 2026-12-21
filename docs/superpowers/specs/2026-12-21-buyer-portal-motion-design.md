# Buyer Portal Motion Design Specification

Date: 2026-12-21
Status: Approved for implementation
Product: Buyer Portal (Кабинет покупателя)
Follows: `docs/superpowers/specs/2026-12-21-buyer-portal-design.md`

## 1. Purpose

This change adds Linear / Stripe-grade motion to the
existing Buyer Portal without changing domain rules,
API contracts, Russian copy, or the industrial
architectural layout. Motion explains state change:
entrance, stage progress, status swap, recalculated
total, filter reorder, and the mobile demo bar.

The visual language stays strict: square corners,
hairline borders, pine / ochre / navy tokens, no
spring bounce, no rubbery overshoot, no decorative
loops.

## 2. Goals and non-goals

### Goals

- Install `motion` and import from `motion/react`,
  compatible with React 19 and Next.js App Router.
- Wrap the portal in `<MotionConfig reducedMotion="user">`.
- Share one motion token module for easing, duration,
  and reduced-motion helpers.
- Cover the five motion zones in Section 5 on desktop
  and mobile.
- Keep SSR markup visible and layout-stable. Entrance
  uses opacity and transform only.
- Respect `prefers-reduced-motion: reduce` everywhere.
- Keep existing Vitest coverage green and add targeted
  tests for tokens, the total counter, highlight
  timing, and demo-bar collapse rules.
- Verify lint, typecheck, Vitest, `next build`, and
  Playwright at 1440×900, 768×1024, and 375×812.

### Non-goals

- Changing order lifecycle, money math, PDF output,
  or REST payloads.
- Adding bounce, parallax, page-level route
  transitions, or a second animation library.
- Auto-collapsing the demo bar after stage-preset
  clicks.
- Auto-collapsing the demo bar on desktop.

## 3. Architecture

Motion lives in the client UI layer. Server
components, route handlers, and domain modules stay
unchanged.

```text
Root layout (server)
  -> BuyerPortal (client)
    -> MotionProvider (MotionConfig reducedMotion="user")
      -> DemoBar, OrderHeader, StatusSummary,
         SummaryInvoiceCard, ItemList, PayerCard
```

New units:

1. `src/lib/motion.ts` — tokens, variants, reduced-
   motion helpers, highlight duration.
2. `src/lib/demo-bar.ts` — collapse decision for
   viewport and action type.
3. `src/components/motion-provider.tsx` — client
   `MotionConfig` wrapper.
4. `src/components/animated-total.tsx` — kopeck
   counter that formats with `formatRubles`.
5. `src/components/highlight-frame.tsx` — 1000ms pine
   highlight used by the total and item 10.

Existing CSS micro-animations stay as the reduced-
motion fallback path where a class is still required
by tests (`.update-highlight`, `.status-guidance-fade`,
`.demo-collapse`). Durations move to the new tokens:
highlight 1000ms, status swap ~280ms, demo collapse
~320ms.

## 4. Motion tokens

File: `src/lib/motion.ts`.

| Token | Value |
| --- | --- |
| `EASE_OUT_EXPO` | `[0.22, 1, 0.36, 1]` |
| Entrance duration | `0.32s` |
| Entrance stagger | `0.05s` |
| Entrance offset | `opacity 0→1`, `y 8→0` |
| Connector fill | `0.32s` |
| Status swap | `0.28s` |
| Status enter | `opacity 0→1`, `y 6→0` |
| Status exit | `opacity 1→0`, `y 0→-4` |
| Total counter | `0.45s` |
| Highlight flash | `1000ms` |
| Filter / list | `0.25s` |
| Demo collapse | `0.32s` |
| Badge pulse | `0.32s` |

All transitions use `EASE_OUT_EXPO` and `type: "tween"`.
Springs are forbidden.

`prefersReducedMotion()` reads
`window.matchMedia("(prefers-reduced-motion: reduce)")`
and returns `false` during SSR.

When reduced motion is on:

- transforms, counters, connector fills, sliding
  pills, and highlight flashes become instant or
  opacity-only with duration `0`;
- the total snaps to the new formatted value;
- the demo bar opens and closes without animation;
- `MotionConfig reducedMotion="user"` remains the
  library-level guard.

## 5. Motion zones

### Zone 1 — Initial page entrance

After the order view loads, four blocks enter from
top to bottom:

1. Order header
2. Status card
3. Summary / invoice card
4. Order items card

Each block uses `opacity: 0 → 1` and `y: 8 → 0` over
320ms with a 50ms stagger. The payer card may follow
the same pattern after the items card.

SSR and the first client paint render the loaded
layout in place. Entrance starts only after mount so
hydration markup matches. Transform and opacity do
not change document flow, so the entrance must not
cause layout shift. The loading and error screens
stay static.

### Zone 2 — Timeline, status guidance, header badge

Timeline connectors keep a static track. A fill layer
animates `scaleX` on the desktop horizontal timeline
and `scaleY` on the mobile vertical timeline over
320ms when a step becomes complete. Active step
markers change color over the same duration.

The status guidance block (`Статус заказа` body)
swaps with `AnimatePresence mode="wait"`. Enter:
`y: 6 → 0` plus opacity over 280ms. Exit:
`y: 0 → -4` plus opacity over 280ms. The block keeps
class `status-guidance-fade` while a swap is active
so existing viewport checks can observe the change.

Header processing and payment badges play a 320ms
border / background pulse when either status code
changes. The pulse does not run on first paint.

### Zone 3 — Recalculated total and item 10 highlight

`AnimatedTotal` interpolates `summary.totalKopecks`
over 450ms and renders every frame through
`formatRubles`, which keeps `ru-RU` grouping, comma
decimals, and the `₽` suffix (`131 786,00 ₽` ↔
`139 246,00 ₽`). Under reduced motion the value
snaps.

When the total or item 10 identity changes after
first paint, both the total block and the resolved
item 10 row / card (`Тройник DN160/110 45°`) show a
1000ms pine highlight: background `#ECF5F0` and
inset ring `#1F5E43`, fading out. The highlight
class remains `update-highlight`. Reduced motion
skips the flash.

### Zone 4 — Sliding indicator and filter list

Demo-bar stage buttons and item filter tabs
(`Все 10`, `Подобрано 9`, `В подборе 1`) share a
sliding active pill via `layoutId`. The pill uses
the existing accent fill. Inactive buttons keep
their current borders.

Changing the item filter runs `layout` plus
`AnimatePresence` over 250ms so visible rows and
cards enter, exit, and reorder without a jump.
Empty-filter copy may fade in the same window.

### Zone 5 — Mobile demo bar (`<1024px`)

The demo bar keeps a smooth expand / collapse
animation.

On viewports narrower than 1024px the bar collapses
automatically only after a successful **API action**:

- `Завершить подбор №10`
- `Проверяем оплату`
- `Отметить оплату`
- `Сбросить`

Collapse lets the updated header and recalculated
total rise into the mobile viewport so the counter
and 1000ms highlight are visible without scrolling.
On viewports narrower than 1024px the summary card
is placed directly under the header, ahead of the
status card, because the vertical timeline otherwise
pushes the total below the first screen.

Stage buttons (`Заявка принята` … `Отгружено`) do
**not** auto-collapse the bar. The reviewer can tap
stages in sequence while the header and status card
stay visible beneath the open bar.

On desktop (`>=1024px`) the bar stays open unless the
user collapses it. Failed API actions leave the bar
in its current state so the error stays visible.

`shouldAutoCollapseDemoBar({ isDesktop, actionType,
succeeded })` is the single decision function.

## 6. Accessibility and SSR

- Document language, labels, and live copy stay
  Russian.
- `MotionConfig reducedMotion="user"` is mandatory.
- Focus order and `aria-*` on tabs, stages, and the
  demo bar stay as they are today.
- Entrance must not hide SSR HTML behind
  `opacity: 0` in the server response.
- Animated numbers keep `data-testid="order-total"`
  and tabular figures.
- Highlight and counter must not be the only signal
  of a total change; the formatted amount still
  updates in text.

## 7. Testing

### Unit and component

- Motion tokens export the expo curve, durations,
  and reduced-motion helper.
- Counter interpolation reaches the target kopecks
  and formats seed / completed totals.
- Highlight duration is 1000ms.
- Demo-bar collapse: API actions collapse only on
  mobile success; presets never collapse; desktop
  never auto-collapses.
- Existing domain, API, PDF, and format tests stay
  green.

### Runtime verification

- `npm run lint`
- `npx tsc --noEmit`
- `npm test`
- `npm run build`
- Playwright against `next start` at 1440×900,
  768×1024, and 375×812:
  - zero console errors, zero hydration mismatches,
    zero horizontal overflow;
  - stage switch, filter switch, and
    `Завершить подбор №10` produce observable
    motion;
  - at 375×812, after `Завершить подбор №10`, the
    demo bar is collapsed and `139 246,00 ₽` with
    highlight is inside the viewport.

## 8. Copy and documentation

UI copy, aria-labels, PDF text, and `README.md`
remain Russian. Specs, plans, code, tests, commits,
and the pull request stay English. README notes the
motion behaviour and the reduced-motion fallback.
