"use client";

import { AnimatedTotal } from "@/components/animated-total";
import { DownloadIcon, ExternalLinkIcon } from "@/components/icons";
import {
  FINAL_TOTAL_LABEL,
  formatRubles,
  matchedItemsLabel,
  remainingItemsNote,
} from "@/lib/format";
import type { OrderStatusView, OrderSummary } from "@/domain/order-view";
import type { InvoiceMeta } from "@/domain/types";

type SummaryInvoiceCardProps = {
  orderNumber: string;
  summary: OrderSummary;
  payment: OrderStatusView["payment"];
  paymentNote: string;
  invoice: InvoiceMeta;
  highlightTotal?: boolean;
};

function paymentTone(code: OrderStatusView["payment"]["code"]): string {
  if (code === "paid") {
    return "border-pine bg-pine-tint text-pine";
  }
  if (code === "checking" || code === "partially_paid") {
    return "border-ochre bg-ochre-tint text-ochre";
  }
  return "border-border bg-canvas text-ink";
}

export function SummaryInvoiceCard({
  orderNumber,
  summary,
  payment,
  paymentNote,
  invoice,
  highlightTotal = false,
}: SummaryInvoiceCardProps) {
  const preliminary = summary.pendingCount > 0;
  const remainingNote = remainingItemsNote(summary.pendingCount);
  const invoiceReady = summary.matchedCount > 0;
  const showSurcharge =
    summary.paidKopecks > 0 && summary.remainingKopecks > 0;
  const downloadHref = `/api/orders/${orderNumber}/invoice?download=1`;
  const openHref = `/api/orders/${orderNumber}/invoice`;
  const disabledPdfClass =
    "inline-flex min-h-10 cursor-not-allowed items-center justify-center gap-2 px-3 text-sm font-medium opacity-60";

  return (
    <section className="border border-border bg-card p-3.5">
      <h2 className="text-sm font-semibold text-ink">Итог и счёт</h2>
      {preliminary ? (
        <p className="mt-1.5 text-xs leading-snug text-muted">
          {matchedItemsLabel(summary.matchedCount)}
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-muted">{FINAL_TOTAL_LABEL}</p>
      )}
      <AnimatedTotal
        kopecks={summary.totalKopecks}
        className={`mt-1.5 inline-block px-1 text-[1.75rem] font-semibold leading-none tabular-nums tracking-tight text-ink ${
          highlightTotal ? "update-highlight" : ""
        }`}
      />
      <p className="mt-1 text-xs text-muted">
        {preliminary
          ? `Предварительный итог · ${summary.matchedCount} из ${summary.totalCount} позиций · без НДС`
          : "без НДС"}
      </p>
      {remainingNote ? (
        <p className="mt-2 border border-ochre bg-ochre-tint px-2 py-1.5 text-xs leading-snug text-ochre">
          {remainingNote}
        </p>
      ) : null}

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5">
        <p className="text-sm text-ink">Оплата: {payment.label}</p>
        <span
          className={`inline-flex min-h-6 items-center border px-2 text-xs font-medium ${paymentTone(payment.code)}`}
        >
          {payment.label}
        </span>
      </div>
      <p className="mt-1 text-xs leading-snug text-muted">{paymentNote}</p>
      {showSurcharge ? (
        <div className="mt-2 space-y-0.5 text-xs leading-snug text-ink">
          <p>Оплачено: {formatRubles(summary.paidKopecks)}</p>
          <p>
            К доплате: {formatRubles(summary.remainingKopecks)} без НДС
          </p>
        </div>
      ) : null}

      <p className="mt-2 font-mono text-xs text-ink">{invoice.number}</p>
      <p className="mt-0.5 text-xs leading-snug text-muted">{invoice.note}</p>
      <div className="mt-2.5 flex flex-col gap-1.5">
        {invoiceReady ? (
          <>
            <a
              href={downloadHref}
              className="inline-flex min-h-10 items-center justify-center gap-2 bg-accent px-3 text-sm font-medium text-white hover:bg-accent-hover"
            >
              <DownloadIcon className="h-4 w-4" />
              Скачать счёт PDF
            </a>
            <a
              href={openHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center justify-center gap-2 border border-accent px-3 text-sm font-medium text-accent hover:bg-canvas"
            >
              <ExternalLinkIcon className="h-4 w-4" />
              Открыть PDF
            </a>
          </>
        ) : (
          <>
            <span
              aria-disabled="true"
              className={`${disabledPdfClass} bg-accent text-white`}
            >
              <DownloadIcon className="h-4 w-4" />
              Скачать счёт PDF
            </span>
            <span
              aria-disabled="true"
              className={`${disabledPdfClass} border border-accent text-accent`}
            >
              <ExternalLinkIcon className="h-4 w-4" />
              Открыть PDF
            </span>
            <p className="text-xs leading-snug text-muted">
              Счёт сформируется после подбора позиций
            </p>
          </>
        )}
      </div>
    </section>
  );
}
