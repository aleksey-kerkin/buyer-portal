import { OrderTimeline } from "@/components/order-timeline";
import type { OrderStatusView, TimelineStep } from "@/domain/order-view";

type StatusSummaryProps = {
  status: OrderStatusView;
  timeline: TimelineStep[];
};

function processingBadgeClass(code: OrderStatusView["processing"]["code"]): string {
  if (code === "ready_complete" || code === "shipped") {
    return "border-pine bg-pine-tint text-pine";
  }
  if (code === "ready_partial" || code === "matching") {
    return "border-ochre bg-ochre-tint text-ochre";
  }
  return "border-border bg-canvas text-ink";
}

function paymentBadgeClass(code: OrderStatusView["payment"]["code"]): string {
  if (code === "paid") {
    return "border-pine bg-pine-tint text-pine";
  }
  if (code === "checking") {
    return "border-ochre bg-ochre-tint text-ochre";
  }
  return "border-border bg-canvas text-ink";
}

export function StatusSummary({ status, timeline }: StatusSummaryProps) {
  return (
    <section className="border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex min-h-8 items-center border px-2.5 text-sm font-medium ${processingBadgeClass(status.processing.code)}`}
        >
          {status.processing.label}
        </span>
        <span
          className={`inline-flex min-h-8 items-center border px-2.5 text-sm font-medium ${paymentBadgeClass(status.payment.code)}`}
        >
          {status.payment.label}
        </span>
      </div>

      <dl className="mt-5 grid gap-4">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            Сейчас
          </dt>
          <dd className="mt-1 text-base leading-relaxed text-ink">{status.now}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            Сделано
          </dt>
          <dd className="mt-1 text-sm leading-relaxed text-ink">{status.done}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            Дальше
          </dt>
          <dd className="mt-1 text-sm leading-relaxed text-ink">{status.next}</dd>
        </div>
        <div
          className={
            status.buyerActionRequired
              ? "border border-ochre bg-ochre-tint px-3 py-3"
              : ""
          }
        >
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            Действие
          </dt>
          <dd
            className={`mt-1 text-sm leading-relaxed ${
              status.buyerActionRequired ? "font-medium text-ink" : "text-ink"
            }`}
          >
            {status.action}
          </dd>
        </div>
      </dl>

      <div className="mt-6 border-t border-border pt-5">
        <OrderTimeline steps={timeline} />
      </div>
    </section>
  );
}
