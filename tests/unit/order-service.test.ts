import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ITEM_10_MATCH } from "@/domain/item-match";
import type { Order, ProcessingStatus } from "@/domain/types";
import { InMemoryOrderRepository } from "@/server/repositories/in-memory-order-repository";
import {
  OrderConflictError,
  OrderNotFoundError,
  OrderService,
} from "@/server/services/order-service";

function loadSeedOrder(): Order {
  const raw = readFileSync(
    resolve("src/data/order-853933.json"),
    "utf8",
  );
  return JSON.parse(raw) as Order;
}

function createService(): OrderService {
  return new OrderService(new InMemoryOrderRepository());
}

const ITEM_10_SUPPLIER_NAME =
  "Тройник ПВХ переходной для наружной канализации DN160/110, 45°";

describe("order service", () => {
  it("returns the seed summary for order 853933", async () => {
    const service = createService();
    const view = await service.getOrderView("853933");

    expect(view.summary).toEqual({
      matchedCount: 9,
      pendingCount: 1,
      totalCount: 10,
      isTotalPreliminary: true,
      totalKopecks: 13178600,
      paidKopecks: 0,
      remainingKopecks: 13178600,
    });
    expect(view.order.paidKopecks).toBe(0);
    expect(view.order.processingStatus).toBe("ready_partial");
    expect(view.order.paymentStatus).toBe("unpaid");
    expect(view.order).toEqual(loadSeedOrder());
  });

  it("throws OrderNotFoundError for an unknown order number", async () => {
    const service = createService();
    await expect(service.getOrderView("1")).rejects.toBeInstanceOf(
      OrderNotFoundError,
    );
  });

  it("matches item 10 with DEMO-010 and completes processing", async () => {
    const service = createService();
    const view = await service.patchOrder("853933", {
      action: "complete_pending_item",
    });

    const item10 = view.order.items.find((item) => item.id === 10);
    expect(item10).toMatchObject({
      supplierName: ITEM_10_SUPPLIER_NAME,
      supplierSku: "DEMO-010",
      unitPriceKopecks: 186500,
      quantity: 4,
      lineTotalKopecks: 746000,
      shippingEta: "5-7 рабочих дней после оплаты",
      status: "matched",
    });
    expect(ITEM_10_MATCH).toEqual({
      supplierName: ITEM_10_SUPPLIER_NAME,
      supplierSku: "DEMO-010",
      unitPriceKopecks: 186500,
      quantity: 4,
      lineTotalKopecks: 746000,
      shippingEta: "5-7 рабочих дней после оплаты",
      status: "matched",
    });
    expect(view.order.processedCount).toBe(10);
    expect(view.order.totalKopecks).toBe(13924600);
    expect(view.summary.totalKopecks).toBe(13924600);
    expect(view.order.processingStatus).toBe("ready_complete");
    expect(view.summary.matchedCount).toBe(10);
    expect(view.summary.pendingCount).toBe(0);
    expect(view.summary.isTotalPreliminary).toBe(false);
  });

  it("throws OrderConflictError on a second complete_pending_item", async () => {
    const service = createService();
    await service.patchOrder("853933", {
      action: "complete_pending_item",
    });

    await expect(
      service.patchOrder("853933", {
        action: "complete_pending_item",
      }),
    ).rejects.toBeInstanceOf(OrderConflictError);
  });

  it("zeros matches and total on received and resets payment", async () => {
    const service = createService();
    await service.patchOrder("853933", { action: "mark_paid" });

    const view = await service.patchOrder("853933", {
      action: "set_lifecycle",
      preset: "received",
    });

    expect(view.order.processingStatus).toBe("received");
    expect(view.order.paymentStatus).toBe("unpaid");
    expect(view.order.paidKopecks).toBe(0);
    expect(view.order.processedCount).toBe(0);
    expect(view.order.totalKopecks).toBe(0);
    expect(view.summary.totalKopecks).toBe(0);
    expect(view.order.items).toHaveLength(10);
    for (const item of view.order.items) {
      expect(item.status).toBe("pending");
      expect(item.supplierName).toBeNull();
      expect(item.supplierSku).toBeNull();
      expect(item.unitPriceKopecks).toBeNull();
      expect(item.lineTotalKopecks).toBeNull();
      expect(item.shippingEta).toBeNull();
    }
  });

  it("restores seed items on the ready_partial preset", async () => {
    const service = createService();
    await service.patchOrder("853933", {
      action: "complete_pending_item",
    });
    await service.patchOrder("853933", { action: "mark_paid" });

    const view = await service.patchOrder("853933", {
      action: "set_lifecycle",
      preset: "ready_partial",
    });

    const seed = loadSeedOrder();
    expect(view.order.processingStatus).toBe("ready_partial");
    expect(view.order.paymentStatus).toBe("paid");
    expect(view.order.paidKopecks).toBe(13178600);
    expect(view.summary.remainingKopecks).toBe(0);
    expect(view.order.items).toEqual(seed.items);
    expect(view.order.processedCount).toBe(9);
    expect(view.order.totalKopecks).toBe(13178600);
  });

  it("moves payment from checking to paid", async () => {
    const service = createService();
    const checking = await service.patchOrder("853933", {
      action: "mark_payment_checking",
    });
    expect(checking.order.paymentStatus).toBe("checking");

    const paid = await service.patchOrder("853933", {
      action: "mark_paid",
    });
    expect(paid.order.paymentStatus).toBe("paid");
    expect(paid.order.processingStatus).toBe("ready_partial");
  });

  it("throws OrderConflictError when checking payment after paid", async () => {
    const service = createService();
    await service.patchOrder("853933", { action: "mark_paid" });

    await expect(
      service.patchOrder("853933", {
        action: "mark_payment_checking",
      }),
    ).rejects.toBeInstanceOf(OrderConflictError);
  });

  it("restores seed payment and total on reset", async () => {
    const service = createService();
    await service.patchOrder("853933", {
      action: "complete_pending_item",
    });
    await service.patchOrder("853933", { action: "mark_paid" });

    const view = await service.resetOrder("853933");
    const seed = loadSeedOrder();

    expect(view.order).toEqual(seed);
    expect(view.order.paymentStatus).toBe("unpaid");
    expect(view.order.paidKopecks).toBe(0);
    expect(view.order.processingStatus).toBe("ready_partial");
    expect(view.order.totalKopecks).toBe(13178600);
    expect(view.summary.totalKopecks).toBe(13178600);
  });

  it("clears every match on the matching preset", async () => {
    const service = createService();
    await service.patchOrder("853933", { action: "mark_paid" });

    const view = await service.patchOrder("853933", {
      action: "set_lifecycle",
      preset: "matching",
    });

    expect(view.order.processingStatus).toBe("matching");
    expect(view.order.paymentStatus).toBe("unpaid");
    expect(view.order.paidKopecks).toBe(0);
    expect(view.order.processedCount).toBe(0);
    expect(view.order.totalKopecks).toBe(0);
    expect(view.order.items.every((item) => item.status === "pending")).toBe(
      true,
    );
  });

  it("matches all 10 items on ready_complete and shipped presets", async () => {
    const service = createService();
    await service.patchOrder("853933", { action: "mark_paid" });

    const complete = await service.patchOrder("853933", {
      action: "set_lifecycle",
      preset: "ready_complete",
    });
    expect(complete.order.processingStatus).toBe("ready_complete");
    expect(complete.order.paymentStatus).toBe("partially_paid");
    expect(complete.order.paidKopecks).toBe(13178600);
    expect(complete.summary.remainingKopecks).toBe(746000);
    expect(complete.order.processedCount).toBe(10);
    expect(complete.order.totalKopecks).toBe(13924600);
    expect(
      complete.order.items.find((item) => item.id === 10),
    ).toMatchObject({
      supplierSku: "DEMO-010",
      lineTotalKopecks: 746000,
      status: "matched",
    });

    const shipped = await service.patchOrder("853933", {
      action: "set_lifecycle",
      preset: "shipped",
    });
    expect(shipped.order.processingStatus).toBe("shipped");
    expect(shipped.order.paymentStatus).toBe("partially_paid");
    expect(shipped.order.paidKopecks).toBe(13178600);
    expect(shipped.order.processedCount).toBe(10);
    expect(shipped.order.totalKopecks).toBe(13924600);
    expect(shipped.order.items.every((item) => item.status === "matched")).toBe(
      true,
    );
  });

  it("leaves shipped unchanged when item 10 is completed from a shipped order that still has a pending item", async () => {
    const repository = new InMemoryOrderRepository();
    const service = new OrderService(repository);
    const order = await repository.getByNumber("853933");
    expect(order).not.toBeNull();
    order!.processingStatus = "shipped";
    await repository.save(order!);

    const view = await service.patchOrder("853933", {
      action: "complete_pending_item",
    });

    expect(view.order.processingStatus).toBe("shipped");
    expect(view.order.processedCount).toBe(10);
    expect(view.order.totalKopecks).toBe(13924600);
    expect(
      view.order.items.find((item) => item.id === 10)?.supplierSku,
    ).toBe("DEMO-010");
  });

  it("sets ready_complete when completing item 10 from received or matching", async () => {
    const presets: ProcessingStatus[] = ["received", "matching"];
    for (const preset of presets) {
      const service = createService();
      await service.patchOrder("853933", {
        action: "set_lifecycle",
        preset,
      });

      const view = await service.patchOrder("853933", {
        action: "complete_pending_item",
      });
      const item10 = view.order.items.find((item) => item.id === 10);
      expect(item10?.status).toBe("matched");
      expect(item10?.supplierSku).toBe("DEMO-010");
      expect(view.order.processingStatus).toBe("ready_complete");
      expect(view.order.processedCount).toBe(10);
      expect(view.order.totalKopecks).toBe(13924600);
      expect(
        view.order.items.every((item) => item.status === "matched"),
      ).toBe(true);
    }
  });

  it("allows mark_payment_checking from unpaid and checking", async () => {
    const service = createService();
    const first = await service.patchOrder("853933", {
      action: "mark_payment_checking",
    });
    expect(first.order.paymentStatus).toBe("checking");

    const second = await service.patchOrder("853933", {
      action: "mark_payment_checking",
    });
    expect(second.order.paymentStatus).toBe("checking");
  });

  it("allows mark_paid from unpaid and checking", async () => {
    const unpaidService = createService();
    const fromUnpaid = await unpaidService.patchOrder("853933", {
      action: "mark_paid",
    });
    expect(fromUnpaid.order.paymentStatus).toBe("paid");
    expect(fromUnpaid.order.paidKopecks).toBe(13178600);
    expect(fromUnpaid.summary.remainingKopecks).toBe(0);

    const checkingService = createService();
    await checkingService.patchOrder("853933", {
      action: "mark_payment_checking",
    });
    const fromChecking = await checkingService.patchOrder("853933", {
      action: "mark_paid",
    });
    expect(fromChecking.order.paymentStatus).toBe("paid");
  });

  it("throws OrderConflictError on a second mark_paid", async () => {
    const service = createService();
    await service.patchOrder("853933", { action: "mark_paid" });

    await expect(
      service.patchOrder("853933", { action: "mark_paid" }),
    ).rejects.toBeInstanceOf(OrderConflictError);
  });

  it("throws OrderConflictError for payment actions with no ready positions", async () => {
    const presets: ProcessingStatus[] = ["received", "matching"];
    for (const preset of presets) {
      const checkingService = createService();
      await checkingService.patchOrder("853933", {
        action: "set_lifecycle",
        preset,
      });
      await expect(
        checkingService.patchOrder("853933", {
          action: "mark_payment_checking",
        }),
      ).rejects.toBeInstanceOf(OrderConflictError);

      const paidService = createService();
      await paidService.patchOrder("853933", {
        action: "set_lifecycle",
        preset,
      });
      await expect(
        paidService.patchOrder("853933", { action: "mark_paid" }),
      ).rejects.toBeInstanceOf(OrderConflictError);
    }
  });

  it("throws OrderNotFoundError for patch and reset of an unknown order", async () => {
    const service = createService();
    await expect(
      service.patchOrder("1", { action: "mark_paid" }),
    ).rejects.toBeInstanceOf(OrderNotFoundError);
    await expect(service.resetOrder("1")).rejects.toBeInstanceOf(
      OrderNotFoundError,
    );
  });

  it("requires a surcharge after paying at ready_partial and matching item 10", async () => {
    const service = createService();
    await service.patchOrder("853933", { action: "mark_paid" });

    const view = await service.patchOrder("853933", {
      action: "complete_pending_item",
    });

    expect(view.order.processingStatus).toBe("ready_complete");
    expect(view.order.paymentStatus).toBe("partially_paid");
    expect(view.order.totalKopecks).toBe(13924600);
    expect(view.order.paidKopecks).toBe(13178600);
    expect(view.summary.paidKopecks).toBe(13178600);
    expect(view.summary.remainingKopecks).toBe(746000);
    expect(view.status.payment.label).toBe("Требуется доплата");
  });

  it("lets checking and paid settle a remaining surcharge", async () => {
    const service = createService();
    await service.patchOrder("853933", { action: "mark_paid" });
    await service.patchOrder("853933", {
      action: "complete_pending_item",
    });

    const checking = await service.patchOrder("853933", {
      action: "mark_payment_checking",
    });
    expect(checking.order.paymentStatus).toBe("checking");
    expect(checking.order.paidKopecks).toBe(13178600);
    expect(checking.summary.remainingKopecks).toBe(746000);

    const paid = await service.patchOrder("853933", {
      action: "mark_paid",
    });
    expect(paid.order.paymentStatus).toBe("paid");
    expect(paid.order.paidKopecks).toBe(13924600);
    expect(paid.summary.remainingKopecks).toBe(0);

    await expect(
      service.patchOrder("853933", { action: "mark_paid" }),
    ).rejects.toBeInstanceOf(OrderConflictError);
  });

  it("resets checking to unpaid when the total changes and nothing was paid", async () => {
    const service = createService();
    await service.patchOrder("853933", {
      action: "mark_payment_checking",
    });

    const view = await service.patchOrder("853933", {
      action: "complete_pending_item",
    });

    expect(view.order.paymentStatus).toBe("unpaid");
    expect(view.order.paidKopecks).toBe(0);
    expect(view.summary.remainingKopecks).toBe(13924600);
  });
});
