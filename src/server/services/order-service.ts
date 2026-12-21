import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ITEM_10_MATCH } from "@/domain/item-match";
import {
  remainingKopecks,
  sumMatchedTotalKopecks,
} from "@/domain/money";
import { buildOrderView, type OrderView } from "@/domain/order-view";
import type { Order, OrderItem, ProcessingStatus } from "@/domain/types";
import type { PatchOrderBody } from "@/server/schemas/patch-order";
import type { OrderRepository } from "@/server/repositories/order-repository";

export class OrderNotFoundError extends Error {
  constructor(message = "Order not found") {
    super(message);
    this.name = "OrderNotFoundError";
  }
}

export class OrderConflictError extends Error {
  constructor(message = "Order conflict") {
    super(message);
    this.name = "OrderConflictError";
  }
}

function loadSeedOrder(): Order {
  const raw = readFileSync(
    resolve(process.cwd(), "src/data/order-853933.json"),
    "utf8",
  );
  return JSON.parse(raw) as Order;
}

function clearItemMatch(item: OrderItem): OrderItem {
  return {
    ...item,
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    status: "pending",
  };
}

function applyItem10Match(items: OrderItem[]): OrderItem[] {
  return items.map((item) => {
    if (item.id !== 10) {
      return item;
    }

    return {
      ...item,
      supplierName: ITEM_10_MATCH.supplierName,
      supplierSku: ITEM_10_MATCH.supplierSku,
      unitPriceKopecks: ITEM_10_MATCH.unitPriceKopecks,
      quantity: ITEM_10_MATCH.quantity,
      lineTotalKopecks: ITEM_10_MATCH.lineTotalKopecks,
      shippingEta: ITEM_10_MATCH.shippingEta,
      status: ITEM_10_MATCH.status,
    };
  });
}

function recomputeTotals(order: Order): void {
  order.processedCount = order.items.filter(
    (item) => item.status === "matched",
  ).length;
  order.totalKopecks = sumMatchedTotalKopecks(order.items);
}

function clampPaidKopecks(order: Order): void {
  const paid =
    typeof order.paidKopecks === "number" ? order.paidKopecks : 0;
  order.paidKopecks = Math.min(Math.max(0, paid), order.totalKopecks);
}

function remainingOn(order: Order): number {
  return remainingKopecks(order.totalKopecks, order.paidKopecks);
}

function reconcilePayment(order: Order, previousTotal: number): void {
  if (
    order.processingStatus === "received" ||
    order.processingStatus === "matching"
  ) {
    order.paidKopecks = 0;
    order.paymentStatus = "unpaid";
    return;
  }

  clampPaidKopecks(order);

  if (order.paidKopecks > 0 && remainingOn(order) > 0) {
    order.paymentStatus = "partially_paid";
    return;
  }

  if (
    order.paidKopecks === order.totalKopecks &&
    order.totalKopecks > 0
  ) {
    order.paymentStatus = "paid";
    return;
  }

  if (
    order.paymentStatus === "checking" &&
    order.paidKopecks === 0 &&
    order.totalKopecks !== previousTotal
  ) {
    order.paymentStatus = "unpaid";
    return;
  }

  if (
    order.paymentStatus === "paid" ||
    order.paymentStatus === "partially_paid"
  ) {
    order.paymentStatus = "unpaid";
  }
}

function applyLifecyclePreset(
  order: Order,
  preset: ProcessingStatus,
  seed: Order,
): void {
  order.processingStatus = preset;

  if (preset === "received" || preset === "matching") {
    order.items = seed.items.map((item) =>
      clearItemMatch(structuredClone(item)),
    );
    order.paidKopecks = 0;
    order.paymentStatus = "unpaid";
    return;
  }

  if (preset === "ready_partial") {
    order.items = structuredClone(seed.items);
    return;
  }

  order.items = applyItem10Match(structuredClone(seed.items));
}

export class OrderService {
  private readonly seed: Order;

  constructor(private readonly repo: OrderRepository) {
    this.seed = loadSeedOrder();
  }

  async getOrderView(orderNumber: string): Promise<OrderView> {
    const order = await this.requireOrder(orderNumber);
    return buildOrderView(order);
  }

  async patchOrder(
    orderNumber: string,
    body: PatchOrderBody,
  ): Promise<OrderView> {
    const order = await this.requireOrder(orderNumber);
    const previousTotal = order.totalKopecks;

    switch (body.action) {
      case "set_lifecycle":
        applyLifecyclePreset(order, body.preset, this.seed);
        break;
      case "complete_pending_item":
        this.completePendingItem(order);
        break;
      case "mark_payment_checking":
        this.markPaymentChecking(order);
        break;
      case "mark_paid":
        this.markPaid(order);
        break;
    }

    recomputeTotals(order);
    if (body.action === "mark_paid") {
      order.paidKopecks = order.totalKopecks;
      order.paymentStatus = "paid";
    } else if (body.action !== "mark_payment_checking") {
      reconcilePayment(order, previousTotal);
    } else {
      clampPaidKopecks(order);
    }
    const saved = await this.repo.save(order);
    return buildOrderView(saved);
  }

  async resetOrder(orderNumber: string): Promise<OrderView> {
    const restored = await this.repo.resetToSeed(orderNumber);
    if (!restored) {
      throw new OrderNotFoundError();
    }
    return buildOrderView(restored);
  }

  private async requireOrder(orderNumber: string): Promise<Order> {
    const order = await this.repo.getByNumber(orderNumber);
    if (!order) {
      throw new OrderNotFoundError();
    }
    if (typeof order.paidKopecks !== "number") {
      order.paidKopecks = 0;
    }
    return order;
  }

  private completePendingItem(order: Order): void {
    const item10 = order.items.find((item) => item.id === 10);
    if (!item10 || item10.status === "matched") {
      throw new OrderConflictError();
    }

    order.items = applyItem10Match(structuredClone(this.seed.items));
    if (order.processingStatus !== "shipped") {
      order.processingStatus = "ready_complete";
    }
  }

  private assertInvoiceReady(order: Order): void {
    if (order.processedCount <= 0) {
      throw new OrderConflictError();
    }
  }

  private markPaymentChecking(order: Order): void {
    this.assertInvoiceReady(order);
    if (remainingOn(order) === 0) {
      throw new OrderConflictError();
    }
    order.paymentStatus = "checking";
  }

  private markPaid(order: Order): void {
    this.assertInvoiceReady(order);
    if (remainingOn(order) === 0) {
      throw new OrderConflictError();
    }
    order.paymentStatus = "paid";
  }
}
