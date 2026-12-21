import type { PaymentStatus, ProcessingStatus } from "@/domain/types";

export type TimelineStepState = "complete" | "current" | "upcoming";

export type TimelineStep = {
  code: ProcessingStatus;
  label: string;
  state: TimelineStepState;
};

export const PROCESSING_LABELS: Record<ProcessingStatus, string> = {
  received: "Заявка принята",
  matching: "Подбор позиций",
  ready_partial: "Подобрано частично",
  ready_complete: "Все позиции подобраны",
  shipped: "Отгружено",
};

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Не оплачен",
  checking: "Проверяем оплату",
  partially_paid: "Требуется доплата",
  paid: "Оплачен",
};

const PROCESSING_ORDER: ProcessingStatus[] = [
  "received",
  "matching",
  "ready_partial",
  "ready_complete",
  "shipped",
];

export function buildTimeline(status: ProcessingStatus): TimelineStep[] {
  const currentIndex = PROCESSING_ORDER.indexOf(status);

  return PROCESSING_ORDER.map((code, index) => {
    let state: TimelineStepState;
    if (index < currentIndex) {
      state = "complete";
    } else if (index === currentIndex) {
      state = "current";
    } else {
      state = "upcoming";
    }

    return {
      code,
      label: PROCESSING_LABELS[code],
      state,
    };
  });
}
