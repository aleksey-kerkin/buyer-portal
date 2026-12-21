import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildOrderView } from "@/domain/order-view";
import {
  buildTimeline,
  PAYMENT_LABELS,
  PROCESSING_LABELS,
} from "@/domain/status";
import type { Order, ProcessingStatus } from "@/domain/types";

function loadSeedOrder(): Order {
  const raw = readFileSync(
    resolve("src/data/order-853933.json"),
    "utf8",
  );
  return JSON.parse(raw) as Order;
}

function matchEveryItem(order: Order): Order {
  const next = structuredClone(order);
  const pending = next.items.find((item) => item.id === 10);
  if (!pending) {
    throw new Error("Seed order is missing item 10");
  }
  pending.supplierName =
    "Тройник ПВХ переходной для наружной канализации DN160/110, 45°";
  pending.supplierSku = "DEMO-010";
  pending.unitPriceKopecks = 186500;
  pending.lineTotalKopecks = 746000;
  pending.shippingEta = "5-7 рабочих дней после оплаты";
  pending.status = "matched";
  next.processedCount = 10;
  next.totalKopecks = 13924600;
  next.processingStatus = "ready_complete";
  next.paymentStatus = "unpaid";
  return next;
}

const PROCESSING_CODES: ProcessingStatus[] = [
  "received",
  "matching",
  "ready_partial",
  "ready_complete",
  "shipped",
];

describe("order view", () => {
  it("loads the seed file from src/data/order-853933.json", () => {
    const order = loadSeedOrder();
    expect(order.number).toBe("853933");
    expect(order.processingStatus).toBe("ready_partial");
    expect(order.paymentStatus).toBe("unpaid");
  });

  it("derives the seed summary from matched and pending items", () => {
    const view = buildOrderView(loadSeedOrder());
    expect(view.summary).toEqual({
      matchedCount: 9,
      pendingCount: 1,
      totalCount: 10,
      isTotalPreliminary: true,
      totalKopecks: 13178600,
      paidKopecks: 0,
      remainingKopecks: 13178600,
    });
  });

  it("marks seed timeline steps complete, current, and upcoming", () => {
    const view = buildOrderView(loadSeedOrder());
    expect(view.timeline.map((step) => [step.code, step.state])).toEqual([
      ["received", "complete"],
      ["matching", "complete"],
      ["ready_partial", "current"],
      ["ready_complete", "upcoming"],
      ["shipped", "upcoming"],
    ]);
  });

  it("does not require buyer action on the seed order", () => {
    const view = buildOrderView(loadSeedOrder());
    expect(view.status.buyerActionRequired).toBe(false);
  });

  it("requires buyer action only when every item is matched and unpaid", () => {
    const view = buildOrderView(matchEveryItem(loadSeedOrder()));
    expect(view.status.processing.code).toBe("ready_complete");
    expect(view.status.payment.code).toBe("unpaid");
    expect(view.status.buyerActionRequired).toBe(true);
    expect(view.summary.isTotalPreliminary).toBe(false);
    expect(view.summary.matchedCount).toBe(10);
    expect(view.summary.pendingCount).toBe(0);
    expect(view.summary.totalKopecks).toBe(13924600);
  });

  it("uses the Russian processing and payment labels from the spec", () => {
    expect(PROCESSING_LABELS).toEqual({
      received: "Заявка принята",
      matching: "Подбор позиций",
      ready_partial: "Подобрано частично",
      ready_complete: "Все позиции подобраны",
      shipped: "Отгружено",
    });
    expect(PAYMENT_LABELS).toEqual({
      unpaid: "Не оплачен",
      checking: "Проверяем оплату",
      partially_paid: "Требуется доплата",
      paid: "Оплачен",
    });

    const view = buildOrderView(loadSeedOrder());
    expect(view.status.processing).toEqual({
      code: "ready_partial",
      label: "Подобрано частично",
    });
    expect(view.status.payment).toEqual({
      code: "unpaid",
      label: "Не оплачен",
    });
    expect(view.timeline.map((step) => step.label)).toEqual([
      "Заявка принята",
      "Подбор позиций",
      "Подобрано частично",
      "Все позиции подобраны",
      "Отгружено",
    ]);
  });

  it("returns the GET /api/orders/[number] body shape", () => {
    const order = loadSeedOrder();
    const view = buildOrderView(order);
    expect(Object.keys(view).sort()).toEqual([
      "order",
      "status",
      "summary",
      "timeline",
    ]);
    expect(view.order).toEqual(order);
    expect(view.timeline).toHaveLength(5);
    expect(view.status).toMatchObject({
      now: expect.any(String),
      done: expect.any(String),
      next: expect.any(String),
      action: expect.any(String),
      paymentNote: expect.any(String),
      buyerActionRequired: expect.any(Boolean),
    });
  });

  it("fills seed now, done, next, action, and payment note from the spec", () => {
    const view = buildOrderView(loadSeedOrder());
    expect(view.status.now).toBe(
      "Подобрано 9 из 10 позиций. Одна позиция ещё в подборе.",
    );
    expect(view.status.done).toBe(
      "Для подобранных позиций известны цена и срок отгрузки. Учебный счёт уже можно открыть.",
    );
    expect(view.status.next).toBe(
      "Когда подберём оставшуюся позицию, итог и счёт обновятся.",
    );
    expect(view.status.action).toBe(
      "Можно ознакомиться со счётом. Оплата станет актуальной после завершения подбора; платить сейчас не обязательно.",
    );
    expect(view.status.paymentNote).toBe("Оплата ещё не поступила.");
  });

  it("uses canonical copy for each processing status while unpaid", () => {
    const seed = loadSeedOrder();
    const cases: Array<{
      status: ProcessingStatus;
      now: string;
      done: string;
      next: string;
      action: string;
    }> = [
      {
        status: "received",
        now: "Заявка принята и поставлена в очередь на подбор.",
        done: "Мы получили состав заказа и реквизиты плательщика.",
        next: "Менеджер начнёт подбор товаров у поставщиков.",
        action: "Сейчас от вас ничего не требуется.",
      },
      {
        status: "matching",
        now: "Идёт подбор позиций у поставщиков.",
        done: "Заявка принята, состав заказа зафиксирован.",
        next: "После подбора появятся цены, сроки и счёт.",
        action: "Сейчас от вас ничего не требуется.",
      },
      {
        status: "ready_partial",
        now: "Подобрано 9 из 10 позиций. Одна позиция ещё в подборе.",
        done: "Для подобранных позиций известны цена и срок отгрузки. Учебный счёт уже можно открыть.",
        next: "Когда подберём оставшуюся позицию, итог и счёт обновятся.",
        action:
          "Можно ознакомиться со счётом. Оплата станет актуальной после завершения подбора; платить сейчас не обязательно.",
      },
      {
        status: "ready_complete",
        now: "Все 10 позиций подобраны.",
        done: "По каждой позиции есть товар поставщика, цена и срок отгрузки.",
        next: "После оплаты заказ можно комплектовать к отгрузке.",
        action:
          "Проверьте счёт и реквизиты. Если оплата ещё не отправлена, её нужно выполнить.",
      },
      {
        status: "shipped",
        now: "Заказ отгружен.",
        done: "Все позиции подобраны и переданы в доставку.",
        next: "Ожидайте получение груза.",
        action: "Сейчас от вас ничего не требуется.",
      },
    ];

    for (const expected of cases) {
      const order = structuredClone(seed);
      order.processingStatus = expected.status;
      order.paymentStatus = "unpaid";
      const view = buildOrderView(order);
      expect(view.status.now).toBe(expected.now);
      expect(view.status.done).toBe(expected.done);
      expect(view.status.next).toBe(expected.next);
      expect(view.status.action).toBe(expected.action);
      expect(view.status.paymentNote).toBe("Оплата ещё не поступила.");
    }
  });

  it("overlays payment notes and ready_complete action lines", () => {
    const unpaid = matchEveryItem(loadSeedOrder());
    expect(buildOrderView(unpaid).status.action).toBe(
      "Проверьте счёт и реквизиты. Если оплата ещё не отправлена, её нужно выполнить.",
    );

    const checking = structuredClone(unpaid);
    checking.paymentStatus = "checking";
    const checkingView = buildOrderView(checking);
    expect(checkingView.status.paymentNote).toBe(
      "Мы проверяем поступление оплаты.",
    );
    expect(checkingView.status.action).toBe(
      "Дождитесь окончания проверки оплаты.",
    );
    expect(checkingView.status.buyerActionRequired).toBe(false);

    const paid = structuredClone(unpaid);
    paid.paymentStatus = "paid";
    const paidView = buildOrderView(paid);
    expect(paidView.status.paymentNote).toBe("Оплата получена.");
    expect(paidView.status.action).toBe(
      "Оплата получена. Ожидайте комплектацию и отгрузку.",
    );
    expect(paidView.status.buyerActionRequired).toBe(false);
  });

  it("uses payment-aware next copy on ready_complete", () => {
    const unpaid = matchEveryItem(loadSeedOrder());
    expect(buildOrderView(unpaid).status.next).toBe(
      "После оплаты заказ можно комплектовать к отгрузке.",
    );

    const checking = structuredClone(unpaid);
    checking.paymentStatus = "checking";
    expect(buildOrderView(checking).status.next).toBe(
      "После подтверждения оплаты начнём комплектацию к отгрузке.",
    );

    const paid = structuredClone(unpaid);
    paid.paymentStatus = "paid";
    const paidView = buildOrderView(paid);
    expect(paidView.status.next).toBe(
      "Передаём заказ на комплектацию и отгрузку.",
    );
    expect(paidView.status.action).toBe(
      "Оплата получена. Ожидайте комплектацию и отгрузку.",
    );
    expect(paidView.status.next).not.toBe(
      "После оплаты заказ можно комплектовать к отгрузке.",
    );
  });

  it("builds timeline states for each processing status", () => {
    for (const [currentIndex, status] of PROCESSING_CODES.entries()) {
      const timeline = buildTimeline(status);
      expect(timeline).toHaveLength(5);
      expect(timeline.map((step) => step.code)).toEqual(PROCESSING_CODES);
      timeline.forEach((step, index) => {
        if (index < currentIndex) {
          expect(step.state).toBe("complete");
        } else if (index === currentIndex) {
          expect(step.state).toBe("current");
        } else {
          expect(step.state).toBe("upcoming");
        }
      });
    }
  });

  it("keeps buyerActionRequired false outside ready_complete unpaid", () => {
    const seed = loadSeedOrder();
    for (const processingStatus of PROCESSING_CODES) {
      for (const paymentStatus of [
        "unpaid",
        "checking",
        "partially_paid",
        "paid",
      ] as const) {
        const order = structuredClone(seed);
        order.processingStatus = processingStatus;
        order.paymentStatus = paymentStatus;
        const required =
          paymentStatus === "partially_paid" ||
          (processingStatus === "ready_complete" &&
            paymentStatus === "unpaid");
        expect(buildOrderView(order).status.buyerActionRequired).toBe(
          required,
        );
      }
    }
  });

  it("explains the item 10 surcharge on partially_paid", () => {
    const order = matchEveryItem(loadSeedOrder());
    order.paidKopecks = 13178600;
    order.paymentStatus = "partially_paid";
    const view = buildOrderView(order);

    expect(view.status.payment).toEqual({
      code: "partially_paid",
      label: "Требуется доплата",
    });
    expect(view.summary.paidKopecks).toBe(13178600);
    expect(view.summary.remainingKopecks).toBe(746000);
    expect(view.status.paymentNote).toBe(
      "Часть суммы уже оплачена. Требуется доплата.",
    );
    expect(view.status.next).toBe(
      "Позиция №10 добавлена в счёт. Нужно доплатить 7 460,00 ₽ без НДС.",
    );
    expect(view.status.action).toBe(
      "Доплатите оставшуюся сумму по обновлённому счёту.",
    );
    expect(view.status.buyerActionRequired).toBe(true);
  });
});
