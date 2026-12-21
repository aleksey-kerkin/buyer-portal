import type { OrderStatusView, OrderSummary } from "@/domain/order-view";

type OrderHeaderProps = {
  orderNumber: string;
  payerName: string;
  status: OrderStatusView;
  summary: OrderSummary;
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

export function OrderHeader({
  orderNumber,
  payerName,
  status,
  summary,
}: OrderHeaderProps) {
  return (
    <header className="border border-border border-t-[3px] border-t-accent bg-card px-4 py-2.5 sm:px-5">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-wide text-muted">
            Кабинет покупателя
          </p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              Заказ №{" "}
              <span className="font-mono font-medium">{orderNumber}</span>
            </h1>
            <p className="text-sm text-muted">{payerName}</p>
          </div>
          <p className="mt-1 text-sm text-ink">
            {summary.matchedCount} из {summary.totalCount} позиций подобрано
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span
            className={`inline-flex min-h-7 items-center border px-2 text-xs font-medium ${processingBadgeClass(status.processing.code)}`}
          >
            {status.processing.label}
          </span>
          <span
            className={`inline-flex min-h-7 items-center border px-2 text-xs font-medium ${paymentBadgeClass(status.payment.code)}`}
          >
            {status.payment.label}
          </span>
        </div>
      </div>
    </header>
  );
}
