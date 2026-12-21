"use client";

import { motion, useReducedMotion } from "motion/react";
import type { OrderStatusView, OrderSummary } from "@/domain/order-view";
import { MOTION_DURATION, tween } from "@/lib/motion";
import { useChangePulse } from "@/lib/use-change-pulse";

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
  if (code === "checking" || code === "partially_paid") {
    return "border-ochre bg-ochre-tint text-ochre";
  }
  return "border-border bg-canvas text-ink";
}

function StatusBadge({
  label,
  toneClass,
  pulse,
}: {
  label: string;
  toneClass: string;
  pulse: boolean;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.span
      className={`inline-flex min-h-7 items-center border px-2 text-xs font-medium ${toneClass}`}
      animate={
        pulse && !reducedMotion
          ? {
              boxShadow: [
                "0 0 0 0 rgba(29, 53, 87, 0)",
                "0 0 0 3px rgba(29, 53, 87, 0.28)",
                "0 0 0 0 rgba(29, 53, 87, 0)",
              ],
            }
          : { boxShadow: "0 0 0 0 rgba(29, 53, 87, 0)" }
      }
      transition={tween(MOTION_DURATION.badge)}
    >
      {label}
    </motion.span>
  );
}

export function OrderHeader({
  orderNumber,
  payerName,
  status,
  summary,
}: OrderHeaderProps) {
  const pulseProcessing = useChangePulse(status.processing.code, 320);
  const pulsePayment = useChangePulse(status.payment.code, 320);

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
          <StatusBadge
            label={status.processing.label}
            toneClass={processingBadgeClass(status.processing.code)}
            pulse={pulseProcessing}
          />
          <StatusBadge
            label={status.payment.label}
            toneClass={paymentBadgeClass(status.payment.code)}
            pulse={pulsePayment}
          />
        </div>
      </div>
    </header>
  );
}
