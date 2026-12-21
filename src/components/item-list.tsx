"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { ClockIcon } from "@/components/icons";
import { formatRubles } from "@/lib/format";
import {
  MOTION_DURATION,
  listHidden,
  listVisible,
  tween,
} from "@/lib/motion";
import type { OrderItem } from "@/domain/types";
import type { OrderSummary } from "@/domain/order-view";

type FilterId = "all" | "matched" | "pending";

type ItemListProps = {
  items: OrderItem[];
  summary: OrderSummary;
  highlightItemId?: number | null;
};

const EMPTY_COPY: Record<FilterId, string> = {
  all: "В заказе нет позиций.",
  matched: "Подобранных позиций нет.",
  pending: "Позиций в подборе нет.",
};

function matchesFilter(item: OrderItem, filter: FilterId): boolean {
  if (filter === "matched") {
    return item.status === "matched";
  }
  if (filter === "pending") {
    return item.status === "pending";
  }
  return true;
}

export function ItemList({
  items,
  summary,
  highlightItemId = null,
}: ItemListProps) {
  const [filter, setFilter] = useState<FilterId>("all");
  const reducedMotion = useReducedMotion();
  const listTransition = reducedMotion
    ? { duration: 0 }
    : tween(MOTION_DURATION.list);

  const visibleItems = useMemo(
    () => items.filter((item) => matchesFilter(item, filter)),
    [items, filter],
  );

  const tabs: { id: FilterId; label: string }[] = [
    { id: "all", label: `Все ${summary.totalCount}` },
    { id: "matched", label: `Подобрано ${summary.matchedCount}` },
    { id: "pending", label: `В подборе ${summary.pendingCount}` },
  ];

  return (
    <section className="border border-border bg-card">
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-ink">Позиции заказа</h2>
        <div
          className="flex flex-wrap gap-1"
          role="tablist"
          aria-label="Фильтр позиций"
        >
          {tabs.map((tab) => {
            const selected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setFilter(tab.id)}
                className={`relative min-h-9 border px-2.5 text-xs font-medium ${
                  selected
                    ? "border-accent text-white"
                    : "border-border bg-card text-ink hover:border-accent"
                }`}
              >
                {selected ? (
                  <motion.span
                    layoutId="item-filter-pill"
                    className="absolute inset-0 bg-accent"
                    transition={listTransition}
                  />
                ) : null}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <p className="px-4 py-5 text-sm text-muted">{EMPTY_COPY[filter]}</p>
      ) : (
        <>
          <div className="hidden min-w-0 lg:block">
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <colgroup>
                <col className="w-[52%]" />
                <col className="w-[14%]" />
                <col className="w-[17%]" />
                <col className="w-[17%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-border text-[11px] tracking-wide text-muted">
                  <th className="px-4 py-2 font-medium">Позиция</th>
                  <th className="px-3 py-2 text-right font-medium">Кол-во</th>
                  <th className="px-3 py-2 text-right font-medium">Цена</th>
                  <th className="px-4 py-2 text-right font-medium">Сумма</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false} mode="popLayout">
                  {visibleItems.map((item) => (
                    <ItemTableRow
                      key={item.id}
                      item={item}
                      highlighted={item.id === highlightItemId}
                      transition={listTransition}
                    />
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          <ul className="lg:hidden">
            <AnimatePresence initial={false} mode="popLayout">
              {visibleItems.map((item) => (
                <motion.li
                  key={item.id}
                  layout={!reducedMotion}
                  initial={reducedMotion ? false : listHidden}
                  animate={listVisible}
                  exit={reducedMotion ? undefined : listHidden}
                  transition={listTransition}
                  className="border-b border-border last:border-b-0"
                >
                  <ItemCard
                    item={item}
                    highlighted={item.id === highlightItemId}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </section>
  );
}

function PendingMeta() {
  return (
    <>
      <p className="mt-1.5 inline-flex items-center gap-1 border border-ochre bg-ochre-tint px-1.5 py-0.5 text-xs font-medium text-ochre">
        <ClockIcon className="h-3.5 w-3.5" />
        Подбираем у поставщика
      </p>
      <p className="mt-1 text-xs text-ochre">Цена и срок уточняются</p>
    </>
  );
}

function ItemTableRow({
  item,
  highlighted,
  transition,
}: {
  item: OrderItem;
  highlighted: boolean;
  transition: { duration: number; ease?: readonly [number, number, number, number] };
}) {
  const highlightClass = highlighted ? "update-highlight" : "";
  const reducedMotion = useReducedMotion();
  const motionProps = {
    layout: !reducedMotion,
    initial: reducedMotion ? false : listHidden,
    animate: listVisible,
    exit: reducedMotion ? undefined : listHidden,
    transition,
  } as const;

  if (item.status === "pending") {
    return (
      <motion.tr
        className={`border-b border-border last:border-b-0 ${highlightClass}`}
        data-item-id={item.id}
        {...motionProps}
      >
        <td
          className={`border-l-4 border-l-ochre bg-ochre-tint/50 px-4 py-2.5 ${highlightClass}`}
        >
          <p className="font-medium leading-snug text-ink">{item.clientName}</p>
          <PendingMeta />
        </td>
        <td
          className={`bg-ochre-tint/50 px-3 py-2.5 text-right tabular-nums text-ink ${highlightClass}`}
        >
          {item.quantity} {item.unit}
        </td>
        <td
          className={`bg-ochre-tint/50 px-3 py-2.5 text-right text-xs text-ochre ${highlightClass}`}
        >
          Цена и срок уточняются
        </td>
        <td
          className={`bg-ochre-tint/50 px-4 py-2.5 text-right text-xs text-ochre ${highlightClass}`}
        >
          Цена и срок уточняются
        </td>
      </motion.tr>
    );
  }

  return (
    <motion.tr
      className={`border-b border-border last:border-b-0 ${highlightClass}`}
      data-item-id={item.id}
      {...motionProps}
    >
      <td className={`px-4 py-2.5 ${highlightClass}`}>
        <p className="font-medium leading-snug text-ink">{item.clientName}</p>
        {item.supplierName ? (
          <p className="mt-0.5 text-xs leading-snug text-muted">
            {item.supplierName}
            {item.supplierSku ? (
              <>
                {" · "}
                <span className="font-mono text-ink">{item.supplierSku}</span>
              </>
            ) : null}
          </p>
        ) : null}
        {item.shippingEta ? (
          <p className="mt-0.5 text-xs text-muted">{item.shippingEta}</p>
        ) : null}
      </td>
      <td className={`px-3 py-2.5 text-right tabular-nums text-ink ${highlightClass}`}>
        {item.quantity} {item.unit}
      </td>
      <td className={`px-3 py-2.5 text-right tabular-nums text-muted ${highlightClass}`}>
        {item.unitPriceKopecks === null
          ? null
          : formatRubles(item.unitPriceKopecks)}
      </td>
      <td
        className={`px-4 py-2.5 text-right font-medium tabular-nums text-ink ${highlightClass}`}
      >
        {item.lineTotalKopecks === null
          ? null
          : formatRubles(item.lineTotalKopecks)}
      </td>
    </motion.tr>
  );
}

function ItemCard({
  item,
  highlighted,
}: {
  item: OrderItem;
  highlighted: boolean;
}) {
  const highlightClass = highlighted ? "update-highlight" : "";

  if (item.status === "pending") {
    return (
      <article
        className={`border-l-4 border-l-ochre bg-ochre-tint/40 px-4 py-3 ${highlightClass}`}
        data-item-id={item.id}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium leading-snug text-ink">{item.clientName}</p>
            <PendingMeta />
          </div>
          <p className="shrink-0 text-sm tabular-nums text-ink">
            {item.quantity} {item.unit}
          </p>
        </div>
      </article>
    );
  }

  return (
    <article className={`px-4 py-3 ${highlightClass}`} data-item-id={item.id}>
      <p className="font-medium leading-snug text-ink">{item.clientName}</p>
      {item.supplierName ? (
        <p className="mt-1 text-xs leading-snug text-muted">
          {item.supplierName}
          {item.supplierSku ? (
            <>
              {" · "}
              <span className="font-mono text-ink">{item.supplierSku}</span>
            </>
          ) : null}
        </p>
      ) : null}
      {item.shippingEta ? (
        <p className="mt-1 text-xs text-muted">{item.shippingEta}</p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="tabular-nums text-ink">
          {item.quantity} {item.unit}
        </p>
        <div className="text-right">
          {item.unitPriceKopecks !== null ? (
            <p className="text-xs tabular-nums text-muted">
              {formatRubles(item.unitPriceKopecks)} за {item.unit}
            </p>
          ) : null}
          {item.lineTotalKopecks !== null ? (
            <p className="font-medium tabular-nums text-ink">
              {formatRubles(item.lineTotalKopecks)}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
