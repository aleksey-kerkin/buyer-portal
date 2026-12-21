import { formatRubles, remainingKopecks } from "@/domain/money";
import {
  buildTimeline,
  PAYMENT_LABELS,
  PROCESSING_LABELS,
  type TimelineStep,
} from "@/domain/status";
import type { Order, PaymentStatus, ProcessingStatus } from "@/domain/types";

export type { TimelineStep };

export type OrderSummary = {
  matchedCount: number;
  pendingCount: number;
  totalCount: number;
  isTotalPreliminary: boolean;
  totalKopecks: number;
  paidKopecks: number;
  remainingKopecks: number;
};

export type OrderStatusView = {
  processing: {
    code: ProcessingStatus;
    label: string;
  };
  payment: {
    code: PaymentStatus;
    label: string;
  };
  now: string;
  done: string;
  next: string;
  action: string;
  paymentNote: string;
  buyerActionRequired: boolean;
};

export type OrderView = {
  order: Order;
  status: OrderStatusView;
  summary: OrderSummary;
  timeline: TimelineStep[];
};

type StatusCopy = {
  now: string;
  done: string;
  next: string;
  action: string;
};

const PROCESSING_COPY: Record<ProcessingStatus, StatusCopy> = {
  received: {
    now: "Заявка принята и поставлена в очередь на подбор.",
    done: "Мы получили состав заказа и реквизиты плательщика.",
    next: "Менеджер начнёт подбор товаров у поставщиков.",
    action: "Сейчас от вас ничего не требуется.",
  },
  matching: {
    now: "Идёт подбор позиций у поставщиков.",
    done: "Заявка принята, состав заказа зафиксирован.",
    next: "После подбора появятся цены, сроки и счёт.",
    action: "Сейчас от вас ничего не требуется.",
  },
  ready_partial: {
    now: "Подобрано 9 из 10 позиций. Одна позиция ещё в подборе.",
    done: "Для подобранных позиций известны цена и срок отгрузки. Учебный счёт уже можно открыть.",
    next: "Когда подберём оставшуюся позицию, итог и счёт обновятся.",
    action:
      "Можно ознакомиться со счётом. Оплата станет актуальной после завершения подбора; платить сейчас не обязательно.",
  },
  ready_complete: {
    now: "Все 10 позиций подобраны.",
    done: "По каждой позиции есть товар поставщика, цена и срок отгрузки.",
    next: "После оплаты заказ можно комплектовать к отгрузке.",
    action:
      "Проверьте счёт и реквизиты. Если оплата ещё не отправлена, её нужно выполнить.",
  },
  shipped: {
    now: "Заказ отгружен.",
    done: "Все позиции подобраны и переданы в доставку.",
    next: "Ожидайте получение груза.",
    action: "Сейчас от вас ничего не требуется.",
  },
};

const PAYMENT_NOTES: Record<PaymentStatus, string> = {
  unpaid: "Оплата ещё не поступила.",
  checking: "Мы проверяем поступление оплаты.",
  partially_paid: "Часть суммы уже оплачена. Требуется доплата.",
  paid: "Оплата получена.",
};

const READY_COMPLETE_ACTION: Record<PaymentStatus, string> = {
  unpaid:
    "Проверьте счёт и реквизиты. Если оплата ещё не отправлена, её нужно выполнить.",
  checking: "Дождитесь окончания проверки оплаты.",
  partially_paid: "Доплатите оставшуюся сумму по обновлённому счёту.",
  paid: "Оплата получена. Ожидайте комплектацию и отгрузку.",
};

const READY_COMPLETE_NEXT: Record<
  Exclude<PaymentStatus, "partially_paid">,
  string
> = {
  unpaid: "После оплаты заказ можно комплектовать к отгрузке.",
  checking: "После подтверждения оплаты начнём комплектацию к отгрузке.",
  paid: "Передаём заказ на комплектацию и отгрузку.",
};

function surchargeNextCopy(remaining: number): string {
  return `Позиция №10 добавлена в счёт. Нужно доплатить ${formatRubles(remaining)} без НДС.`;
}

function buildSummary(order: Order): OrderSummary {
  const matchedCount = order.items.filter(
    (item) => item.status === "matched",
  ).length;
  const pendingCount = order.items.filter(
    (item) => item.status === "pending",
  ).length;

  return {
    matchedCount,
    pendingCount,
    totalCount: order.totalCount,
    isTotalPreliminary: pendingCount > 0,
    totalKopecks: order.totalKopecks,
    paidKopecks: order.paidKopecks,
    remainingKopecks: remainingKopecks(
      order.totalKopecks,
      order.paidKopecks,
    ),
  };
}

function buildStatus(order: Order): OrderStatusView {
  const copy = PROCESSING_COPY[order.processingStatus];
  const remaining = remainingKopecks(
    order.totalKopecks,
    order.paidKopecks,
  );
  const surchargeDue = order.paymentStatus === "partially_paid";
  const action = surchargeDue
    ? READY_COMPLETE_ACTION.partially_paid
    : order.processingStatus === "ready_complete"
      ? READY_COMPLETE_ACTION[order.paymentStatus]
      : copy.action;
  const next = surchargeDue
    ? surchargeNextCopy(remaining)
    : order.processingStatus === "ready_complete" &&
        order.paymentStatus !== "partially_paid"
      ? READY_COMPLETE_NEXT[order.paymentStatus]
      : copy.next;

  return {
    processing: {
      code: order.processingStatus,
      label: PROCESSING_LABELS[order.processingStatus],
    },
    payment: {
      code: order.paymentStatus,
      label: PAYMENT_LABELS[order.paymentStatus],
    },
    now: copy.now,
    done: copy.done,
    next,
    action,
    paymentNote: PAYMENT_NOTES[order.paymentStatus],
    buyerActionRequired:
      surchargeDue ||
      (order.processingStatus === "ready_complete" &&
        order.paymentStatus === "unpaid"),
  };
}

export function buildOrderView(order: Order): OrderView {
  return {
    order,
    status: buildStatus(order),
    summary: buildSummary(order),
    timeline: buildTimeline(order.processingStatus),
  };
}
