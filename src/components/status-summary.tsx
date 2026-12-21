import { OrderTimeline } from "@/components/order-timeline";
import type { OrderStatusView, TimelineStep } from "@/domain/order-view";

type StatusSummaryProps = {
  status: OrderStatusView;
  timeline: TimelineStep[];
  fadeGuidance?: boolean;
};

export function StatusSummary({
  status,
  timeline,
  fadeGuidance = false,
}: StatusSummaryProps) {
  return (
    <section className="border border-border bg-card p-3.5">
      <h2 className="text-sm font-semibold text-ink">Статус заказа</h2>
      <dl
        className={`mt-2.5 grid gap-2.5 sm:grid-cols-2 ${
          fadeGuidance ? "status-guidance-fade" : ""
        }`}
      >
        <div>
          <dt className="text-[11px] font-medium tracking-wide text-muted">
            Сейчас
          </dt>
          <dd className="mt-0.5 text-sm leading-snug text-ink">{status.now}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium tracking-wide text-muted">
            Сделано
          </dt>
          <dd className="mt-0.5 text-sm leading-snug text-ink">{status.done}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium tracking-wide text-muted">
            Дальше
          </dt>
          <dd className="mt-0.5 text-sm leading-snug text-ink">{status.next}</dd>
        </div>
        <div
          className={
            status.buyerActionRequired
              ? "border border-ochre bg-ochre-tint px-2 py-1.5"
              : ""
          }
        >
          <dt className="text-[11px] font-medium tracking-wide text-muted">
            Действие
          </dt>
          <dd
            className={`mt-0.5 text-sm leading-snug ${
              status.buyerActionRequired ? "font-medium text-ink" : "text-ink"
            }`}
          >
            {status.action}
          </dd>
        </div>
      </dl>

      <div className="mt-3 border-t border-border pt-2.5">
        <OrderTimeline steps={timeline} />
      </div>
    </section>
  );
}
