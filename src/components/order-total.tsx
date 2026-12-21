import {
  FINAL_TOTAL_LABEL,
  formatRubles,
  matchedItemsLabel,
  remainingItemsNote,
} from "@/lib/format";
import type { OrderSummary } from "@/domain/order-view";

type OrderTotalProps = {
  summary: OrderSummary;
};

export function OrderTotal({ summary }: OrderTotalProps) {
  const preliminary = summary.pendingCount > 0;
  const remainingNote = remainingItemsNote(summary.pendingCount);

  return (
    <section className="border border-border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-ink">Итог</h2>
      {preliminary ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {matchedItemsLabel(summary.matchedCount)}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted">{FINAL_TOTAL_LABEL}</p>
      )}
      <p className="mt-3 text-2xl font-semibold tabular-nums text-ink">
        {formatRubles(summary.totalKopecks)}
        <span className="ml-2 text-base font-normal text-muted">без НДС</span>
      </p>
      {remainingNote ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">{remainingNote}</p>
      ) : null}
    </section>
  );
}
