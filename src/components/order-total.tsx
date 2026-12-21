import { formatRubles, matchedItemsLabel } from "@/lib/format";
import type { OrderSummary } from "@/domain/order-view";

type OrderTotalProps = {
  summary: OrderSummary;
};

export function OrderTotal({ summary }: OrderTotalProps) {
  const preliminary = summary.isTotalPreliminary;

  return (
    <section className="border border-border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-ink">Итог</h2>
      {preliminary ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {matchedItemsLabel(summary.matchedCount)}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted">Итоговая сумма по всем позициям</p>
      )}
      <p className="mt-3 text-2xl font-semibold tabular-nums text-ink">
        {formatRubles(summary.totalKopecks)}
        <span className="ml-2 text-base font-normal text-muted">без НДС</span>
      </p>
      {preliminary ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Сумма изменится после подбора оставшейся позиции.
        </p>
      ) : null}
    </section>
  );
}
