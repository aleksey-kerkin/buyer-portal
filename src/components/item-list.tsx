"use client";

import { useMemo, useState } from "react";
import { formatRubles } from "@/lib/format";
import type { OrderItem } from "@/domain/types";
import type { OrderSummary } from "@/domain/order-view";

type FilterId = "all" | "matched" | "pending";

type ItemListProps = {
  items: OrderItem[];
  summary: OrderSummary;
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

export function ItemList({ items, summary }: ItemListProps) {
  const [filter, setFilter] = useState<FilterId>("all");

  const visibleItems = useMemo(
    () => items.filter((item) => matchesFilter(item, filter)),
    [items, filter],
  );

  const tabs: { id: FilterId; label: string }[] = [
    { id: "all", label: `Все (${summary.totalCount})` },
    { id: "matched", label: `Подобрано (${summary.matchedCount})` },
    { id: "pending", label: `В подборе (${summary.pendingCount})` },
  ];

  return (
    <section className="border border-border bg-card">
      <div className="border-b border-border px-4 py-4 sm:px-6">
        <h2 className="text-lg font-semibold text-ink">Позиции заказа</h2>
        <div
          className="mt-3 flex flex-wrap gap-2"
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
                className={`min-h-11 border px-3 text-sm font-medium md:min-h-10 ${
                  selected
                    ? "border-accent bg-accent text-white"
                    : "border-border bg-card text-ink hover:border-accent"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted sm:px-6">{EMPTY_COPY[filter]}</p>
      ) : (
        <ul>
          {visibleItems.map((item) => (
            <li
              key={item.id}
              className="border-b border-border last:border-b-0"
            >
              <ItemRow item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ItemRow({ item }: { item: OrderItem }) {
  if (item.status === "pending") {
    return (
      <article className="border-l-4 border-l-ochre bg-ochre-tint/40 px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <p className="font-medium leading-snug text-ink">{item.clientName}</p>
            <p className="mt-2 inline-flex min-h-8 items-center border border-ochre bg-ochre-tint px-2 text-sm font-medium text-ochre">
              Подбираем у поставщика
            </p>
            <p className="mt-2 text-sm text-ochre">Цена и срок уточняются</p>
          </div>
          <p className="shrink-0 text-sm tabular-nums text-ink">
            {item.quantity} {item.unit}
          </p>
        </div>
      </article>
    );
  }

  const unitPrice =
    item.unitPriceKopecks === null ? null : formatRubles(item.unitPriceKopecks);
  const lineTotal =
    item.lineTotalKopecks === null ? null : formatRubles(item.lineTotalKopecks);

  return (
    <article className="px-4 py-4 sm:px-6">
      <div className="flex flex-col gap-3 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:gap-6">
        <div className="min-w-0">
          <p className="font-medium leading-snug text-ink">{item.clientName}</p>
          {item.supplierName ? (
            <p className="mt-1 text-sm leading-snug text-muted">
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
            <p className="mt-2 text-sm text-muted">{item.shippingEta}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1 text-sm md:items-end">
          <p className="tabular-nums text-ink">
            {item.quantity} {item.unit}
          </p>
          {unitPrice ? (
            <p className="tabular-nums text-muted">{unitPrice} за {item.unit}</p>
          ) : null}
          {lineTotal ? (
            <p className="font-medium tabular-nums text-ink">{lineTotal}</p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
