# Dynamic Invoice PDF Layout Design

Date: 2026-12-21
Status: Approved for implementation
Product: Buyer Portal (Кабинет покупателя)
Base: `main` after PR #6 merge
`c2d5498`

## 1. Purpose

The current PDF invoice is a dense eight-column working
sheet. The archive reference is a clean one-page A4
training invoice. This change redesigns
`buildInvoicePdf` so the generated file matches that
reference layout while remaining fully dynamic from
live order state.

## 2. Goals and non-goals

### Goals

1. Match the reference header, disclaimer banner,
   parties block, five-column table, totals, notes,
   and footer.
2. Keep every amount, item, payer field, and payment
   status live from the current order snapshot.
3. Keep «без НДС» on payable totals.
4. Fit 9 and 10 matched items on a single A4 page.
5. Show surcharge lines when `paidKopecks > 0` and
   `remainingKopecks > 0`.

### Non-goals

- Changing UI layout, demo actions, or payment
  reconciliation.
- Removing or altering «без НДС».
- Adding bank details or real payment instructions.
- Rewriting historical Superpowers specs or plans.

## 3. Document structure

A4 portrait, IBM Plex Sans Regular and SemiBold.

### 3.1 Header

- Title: `УЧЕБНЫЙ СЧЁТ` in large SemiBold navy
  `#1D3557`.
- Subtitle: `{invoice.number} / Заявка №{order.number}`.
- Full-width banner, fill `#FDF6DC`, 1px border
  `#E5D28A`, bold text:
  `ВЫМЫШЛЕННЫЕ ДАННЫЕ. НЕ ДЛЯ РЕАЛЬНЫХ`
  `ПЛАТЕЖЕЙ.`

### 3.2 Parties

Compact left-aligned block:

- `Поставщик: ООО Учебный поставщик`
  `(вымышленная организация).`
- `Плательщик: {payer.name}`
- `Тестовые ИНН {payer.inn} / КПП {payer.kpp}`
- `{payer.address} / {payer.email}`
- `Банковские реквизиты не указаны:`
  `документ учебный.`

### 3.3 Table

Five columns: `№`, `Товар поставщика`, `Кол-во`,
`Цена, руб.`, `Сумма, руб.`

- Header bar fill `#EAEFF5`, bold dark labels.
- Light row dividers `#E5E7EB`.
- Supplier names wrap; quantity, price, and amount
  are right-aligned.
- Price and amount cells use grouped rubles without
  the `₽` suffix, matching the reference.
- Only `matched` items appear. Seed `ready_partial`
  lists 9 rows. `ready_complete` and `shipped` list
  10 rows.

### 3.4 Totals

Right-aligned, prominent navy SemiBold.

- Unpaid or checking, no remaining surcharge:
  `Итого к оплате: {total} без НДС`
- `paidKopecks > 0` and `remainingKopecks > 0`:
  - `Итого по заказу: {total} без НДС`
  - `Оплачено: {paid}`
  - `К доплате: {remaining} без НДС`
- Fully paid (`remainingKopecks === 0` and
  `paidKopecks > 0`):
  - `Итого: {total} без НДС`
  - `Оплачено: {paid}`

Canonical amounts:

- 9/10 unpaid: `131 786,00 ₽ без НДС`
- 10/10: `139 246,00 ₽ без НДС`
- Surcharge: paid `131 786,00 ₽`, due
  `7 460,00 ₽ без НДС`

### 3.5 Notes

- Always: `Учебная сумма, без НДС.`
- Each pending item:
  `Позиция {id}: {clientName}, {qty} {unit} —`
  `ожидает подбора, в счёт и итог не`
  `включена.`
- Partial match:
  `В счёт включены {matched} из {total} позиций.`
  `Статус оплаты: {PAYMENT_LABELS}.`
- Full match:
  `В счёт включены все {total} подобранных`
  `позиций. Статус оплаты: {PAYMENT_LABELS}.`

Payment labels come from `PAYMENT_LABELS`.

### 3.6 Footer

- Left: `Учебный документ / Вымышленные`
  `реквизиты / Не для реальных платежей`
- Right: page number `1`, or `{n} / {N}` when the
  document has more than one page.

## 4. Testing

Unit and API tests extract Cyrillic PDF text and
assert header, banner, parties, five-column table,
totals, `без НДС`, pending item 10 on
`ready_partial`, all 10 items on `ready_complete`,
and `Оплачено:` plus `К доплате:` on
`partially_paid`. Generated 9-row and 10-row files
must be one page.

Quality gates: `npm test`, `npm run lint`,
`npm run typecheck`, `npm run build`. Render
production PDFs for `ready_partial` and
`partially_paid` with `pdftoppm` and compare them
to the archive reference.
