import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Order } from "@/domain/types";
import type { OrderRepository } from "./order-repository";

function loadSeedOrder(): Order {
  const raw = readFileSync(
    resolve(process.cwd(), "src/data/order-853933.json"),
    "utf8",
  );
  return JSON.parse(raw) as Order;
}

export class InMemoryOrderRepository implements OrderRepository {
  private readonly seed: Order;
  private readonly orders = new Map<string, Order>();

  constructor() {
    this.seed = loadSeedOrder();
    this.orders.set(this.seed.number, structuredClone(this.seed));
  }

  async getByNumber(orderNumber: string): Promise<Order | null> {
    const stored = this.orders.get(orderNumber);
    return stored ? structuredClone(stored) : null;
  }

  async save(order: Order): Promise<Order> {
    const stored = structuredClone(order);
    this.orders.set(stored.number, stored);
    return structuredClone(stored);
  }

  async resetToSeed(orderNumber: string): Promise<Order | null> {
    if (orderNumber !== this.seed.number) {
      return null;
    }

    const restored = structuredClone(this.seed);
    this.orders.set(this.seed.number, restored);
    return structuredClone(restored);
  }
}
