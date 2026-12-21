import type { InvoiceMeta } from "@/domain/types";

type InvoicePanelProps = {
  orderNumber: string;
  invoice: InvoiceMeta;
};

export function InvoicePanel({ orderNumber, invoice }: InvoicePanelProps) {
  const openHref = `/api/orders/${orderNumber}/invoice`;
  const downloadHref = `/api/orders/${orderNumber}/invoice?download=1`;

  return (
    <section className="border border-border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-ink">Счёт</h2>
      <p className="mt-2 font-mono text-sm text-ink">{invoice.number}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">{invoice.note}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <a
          href={downloadHref}
          className="inline-flex min-h-11 items-center justify-center bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Скачать счёт PDF
        </a>
        <a
          href={openHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center border border-accent px-4 text-sm font-medium text-accent hover:bg-canvas"
        >
          Открыть PDF
        </a>
      </div>
    </section>
  );
}
