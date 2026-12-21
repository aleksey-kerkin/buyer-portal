"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { OrderTimeline } from "@/components/order-timeline";
import type { OrderStatusView, TimelineStep } from "@/domain/order-view";
import {
  MOTION_DURATION,
  statusCenter,
  statusEnter,
  statusExit,
  tween,
} from "@/lib/motion";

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
  const reducedMotion = useReducedMotion();
  const guidanceKey = `${status.processing.code}:${status.payment.code}`;

  return (
    <section className="border border-border bg-card p-3.5">
      <h2 className="text-sm font-semibold text-ink">Статус заказа</h2>
      <div
        className={`relative mt-2.5 overflow-hidden ${
          fadeGuidance ? "status-guidance-fade" : ""
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.dl
            key={guidanceKey}
            className="grid gap-2.5 sm:grid-cols-2"
            initial={reducedMotion ? false : statusEnter}
            animate={statusCenter}
            exit={reducedMotion ? { opacity: 1 } : statusExit}
            transition={
              reducedMotion ? { duration: 0 } : tween(MOTION_DURATION.status)
            }
          >
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-muted">
                Сейчас
              </dt>
              <dd className="mt-0.5 text-sm leading-snug text-ink">
                {status.now}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-muted">
                Сделано
              </dt>
              <dd className="mt-0.5 text-sm leading-snug text-ink">
                {status.done}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-muted">
                Дальше
              </dt>
              <dd className="mt-0.5 text-sm leading-snug text-ink">
                {status.next}
              </dd>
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
                  status.buyerActionRequired
                    ? "font-medium text-ink"
                    : "text-ink"
                }`}
              >
                {status.action}
              </dd>
            </div>
          </motion.dl>
        </AnimatePresence>
      </div>

      <div className="mt-3 border-t border-border pt-2.5">
        <OrderTimeline steps={timeline} />
      </div>
    </section>
  );
}
