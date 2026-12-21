import type { OrderStatusView } from "@/domain/order-view";

type PaymentPanelProps = {
  payment: OrderStatusView["payment"];
  paymentNote: string;
};

function paymentTone(code: OrderStatusView["payment"]["code"]): string {
  if (code === "paid") {
    return "border-pine bg-pine-tint text-pine";
  }
  if (code === "checking") {
    return "border-ochre bg-ochre-tint text-ochre";
  }
  return "border-border bg-canvas text-ink";
}

export function PaymentPanel({ payment, paymentNote }: PaymentPanelProps) {
  return (
    <section className="border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Оплата</h2>
          <p className="mt-1 text-sm text-muted">
            Статус оплаты не зависит от этапа обработки заказа.
          </p>
        </div>
        <span
          className={`inline-flex min-h-8 items-center border px-2.5 text-sm font-medium ${paymentTone(payment.code)}`}
        >
          {payment.label}
        </span>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-ink">{paymentNote}</p>
    </section>
  );
}
