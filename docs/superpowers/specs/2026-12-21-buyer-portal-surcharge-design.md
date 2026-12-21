# Buyer Portal Paid Amount and Surcharge Design

Date: 2026-12-21
Status: Approved for implementation
Product: Buyer Portal (Кабинет покупателя)
Base: `main` after PR #5 merge
`437dd4bb7d6506fbfa092f1d84579471d964ac88`

## 1. Purpose

If a reviewer marks the seed order paid at
`ready_partial` (`131 786,00 ₽`, 9 of 10 items) and
then completes item 10, the total becomes
`139 246,00 ₽`. The current UI still shows
«Оплачен» even though `7 460,00 ₽` is unpaid.

This change tracks the paid amount, introduces
`partially_paid`, and keeps the mobile demo bar
open after API actions. The two items below are
the entire scope.

## 2. Goals and non-goals

### Goals

1. Store `paidKopecks` and expose `paidKopecks` and
   `remainingKopecks` on the order view.
2. Add payment status `partially_paid` with the
   Russian label `Требуется доплата`.
3. Reconcile payment after every total change so
   paid never exceeds total and a remaining
   balance is visible in UI and PDF.
4. Keep the initial `ready_partial` unpaid view
   unchanged.
5. Stop auto-collapsing the mobile demo bar after
   API actions.

### Non-goals

- Changing the «без НДС» wording in the UI, PDF,
  or README.
- Adding a real payment provider or persistent
  storage.
- Rewriting historical Superpowers specs or plans.

## 3. Domain model

### 3.1 Stored fields

`Order` gains `paidKopecks: number` (integer
kopecks, default `0`). The seed file stores
`paidKopecks: 0`.

`remainingKopecks` is derived:

```ts
Math.max(0, totalKopecks - paidKopecks)
```

`OrderView.summary` exposes both `paidKopecks` and
`remainingKopecks`. `order.paidKopecks` is the
stored value.

### 3.2 Payment status

| Code             | Buyer label           |
| ---------------- | --------------------- |
| `unpaid`         | Не оплачен            |
| `checking`       | Проверяем оплату      |
| `partially_paid` | Требуется доплата     |
| `paid`           | Оплачен               |

Payment note for `partially_paid`:
`Часть суммы уже оплачена. Требуется доплата.`

## 4. Payment transitions

### 4.1 mark_paid

Allowed when an invoice exists and
`remainingKopecks > 0`. Sets
`paidKopecks = totalKopecks` and
`paymentStatus = "paid"`.

A repeat `mark_paid` when
`remainingKopecks === 0` returns `409 Conflict`.

### 4.2 mark_payment_checking

Allowed from `unpaid`, `checking`, and
`partially_paid` when an invoice exists. Sets
`paymentStatus` to `checking` and leaves
`paidKopecks` unchanged.

From `paid` (`remainingKopecks === 0`) it returns
`409 Conflict`.

### 4.3 Total increase after a recorded payment

When `complete_pending_item` or `set_lifecycle`
raises `totalKopecks` above `paidKopecks`:

- If `paidKopecks > 0` and
  `paidKopecks < totalKopecks`, set
  `paymentStatus` to `partially_paid`.
- Canonical demo path: pay at `ready_partial`
  (`paidKopecks = 13178600`), complete item 10
  (`totalKopecks = 13924600`). Result:
  `partially_paid`, `remainingKopecks = 746000`.

### 4.4 Checking with no recorded payment

Rule: if the invoice total changes and
`paidKopecks === 0` and `paymentStatus` is
`checking`, reset `paymentStatus` to `unpaid`.
The billed amount changed and no money was
recorded, so the previous check is stale.

If the total does not change, `checking` is
preserved.

If `paidKopecks === 0` and the status is
`unpaid`, it stays `unpaid`.

### 4.5 Clamp when the total falls

After every mutation, clamp:

```ts
paidKopecks = Math.min(paidKopecks, totalKopecks)
```

Then derive status from the amounts, except when
the current action is `mark_payment_checking`.

If `paidKopecks === totalKopecks` and
`totalKopecks > 0`, status is `paid`.

Canonical demo path: pay at `ready_complete`
(`139 246,00 ₽`), then `set_lifecycle` to
`ready_partial` (`131 786,00 ₽`). Result:
`paidKopecks = 13178600`, `paymentStatus = paid`.

### 4.6 Reset to received or matching

`set_lifecycle` to `received` or `matching` sets
`paidKopecks = 0` and `paymentStatus = unpaid`.
Payment actions stay disabled and return `409`.

### 4.7 POST reset

`POST /api/orders/[number]/reset` restores the
seed: `paidKopecks = 0`, `paymentStatus = unpaid`,
`processingStatus = ready_partial`.

### 4.8 Surcharge actions

When `paymentStatus === "partially_paid"`:

- `canMarkPaymentChecking` is `true`
- `canMarkPaid` is `true`

Paying the surcharge sets `paidKopecks` to
`13924600`, `remainingKopecks` to `0`, and
`paymentStatus` to `paid`.

## 5. Buyer-facing copy

The seed `ready_partial` unpaid copy stays
unchanged.

When `partially_paid` and processing is
`ready_complete`:

- Next: `Позиция №10 добавлена в счёт. Нужно
  доплатить 7 460,00 ₽ без НДС.`
- Action: `Доплатите оставшуюся сумму по
  обновлённому счёту.`

The remaining amount is formatted from
`remainingKopecks`, not hardcoded, so the same
rule works if the remainder differs.

`buyerActionRequired` is `true` when processing
is `ready_complete` and payment is `unpaid`, and
also whenever payment is `partially_paid`.

## 6. User interface

- Style the `partially_paid` badge with the
  existing ochre / amber warning tokens.
- In the summary / invoice card, when
  `paidKopecks > 0` and `remainingKopecks > 0`,
  show:
  - `Оплачено: 131 786,00 ₽`
  - `К доплате: 7 460,00 ₽` with «без НДС»
    kept on the card.
- Keep the initial unpaid `ready_partial` card
  free of paid / remaining lines.
- «Дальше» for `partially_paid` explains that
  item 10 was added and a surcharge is due.

## 7. PDF invoice

When `paidKopecks > 0` and `remainingKopecks > 0`,
the PDF summary adds:

- `Оплачено: 131 786,00 ₽`
- `К доплате: 7 460,00 ₽ без НДС`

The existing total line
`Итого: … без НДС` stays. Layout and Cyrillic
fonts stay intact.

## 8. Demo bar

Remove automatic collapse of the top demo panel
on viewports narrower than 1024px after API
actions (`complete_pending_item`,
`mark_payment_checking`, `mark_paid`, `reset`).
Manual expand and collapse stay as they are. The
panel stays open until the reviewer collapses it.

## 9. README

Document `partially_paid` in the payment table
and the surcharge path in the demo-actions
section. Remove the note that the mobile demo
bar auto-collapses after API actions.

## 10. Testing

Cover:

- Pay at `ready_partial`, complete item 10:
  `partially_paid`, `paidKopecks === 13178600`,
  `remainingKopecks === 746000`.
- Pay the surcharge via checking and paid:
  `paidKopecks === 13924600`,
  `remainingKopecks === 0`, `paid`; repeat
  `mark_paid` returns `409`.
- `received` / `matching` clear `paidKopecks`.
- Paid `10/10` back to `ready_partial` clamps
  `paidKopecks` to `13178600`.
- Checking with `paidKopecks === 0` resets to
  `unpaid` when the total changes.
- PDF in `partially_paid` is a valid Cyrillic
  document with surcharge lines and `без НДС`.
- Mobile demo bar stays expanded after API
  actions.

Quality gates: `npm test`, `npm run lint`,
`npm run typecheck`, `npm run build`, Playwright
at 1440×900 and 375×812.
