import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Order } from "@/domain/types";
import {
  getOrderRepository,
  resetOrderRepositoryForTests,
} from "@/server/repositories/get-order-repository";
import { InMemoryOrderRepository } from "@/server/repositories/in-memory-order-repository";
import type { OrderRepository } from "@/server/repositories/order-repository";

function loadSeedOrder(): Order {
  const raw = readFileSync(
    resolve("src/data/order-853933.json"),
    "utf8",
  );
  return JSON.parse(raw) as Order;
}

describe("in-memory order repository", () => {
  it("returns the seed order for 853933", async () => {
    const repository: OrderRepository = new InMemoryOrderRepository();
    const order = await repository.getByNumber("853933");
    expect(order).toEqual(loadSeedOrder());
  });

  it("returns null for an unknown order number", async () => {
    const repository = new InMemoryOrderRepository();
    await expect(repository.getByNumber("000")).resolves.toBeNull();
  });

  it("returns clones so mutating a read does not change later reads", async () => {
    const repository = new InMemoryOrderRepository();
    const first = await repository.getByNumber("853933");
    expect(first).not.toBeNull();
    first!.paymentStatus = "paid";
    first!.processingStatus = "shipped";
    first!.items[0]!.quantity = 999;
    first!.payer.name = "mutated";

    const second = await repository.getByNumber("853933");
    expect(second).toEqual(loadSeedOrder());
    expect(second).not.toBe(first);
  });

  it("persists a changed paymentStatus on save", async () => {
    const repository = new InMemoryOrderRepository();
    const order = await repository.getByNumber("853933");
    expect(order).not.toBeNull();
    order!.paymentStatus = "paid";

    const saved = await repository.save(order!);
    expect(saved.paymentStatus).toBe("paid");
    expect(saved).not.toBe(order);

    const loaded = await repository.getByNumber("853933");
    expect(loaded?.paymentStatus).toBe("paid");
  });

  it("does not persist later mutations of the saved argument or result", async () => {
    const repository = new InMemoryOrderRepository();
    const order = await repository.getByNumber("853933");
    expect(order).not.toBeNull();
    order!.paymentStatus = "checking";

    const saved = await repository.save(order!);
    order!.paymentStatus = "paid";
    saved.paymentStatus = "unpaid";
    saved.items[0]!.quantity = 1;

    const loaded = await repository.getByNumber("853933");
    expect(loaded?.paymentStatus).toBe("checking");
    expect(loaded?.items[0]?.quantity).toBe(loadSeedOrder().items[0]?.quantity);
  });

  it("restores unpaid and ready_partial after resetToSeed", async () => {
    const repository = new InMemoryOrderRepository();
    const order = await repository.getByNumber("853933");
    expect(order).not.toBeNull();
    order!.paymentStatus = "paid";
    order!.processingStatus = "shipped";
    await repository.save(order!);

    const reset = await repository.resetToSeed("853933");
    expect(reset).toEqual(loadSeedOrder());
    expect(reset?.paymentStatus).toBe("unpaid");
    expect(reset?.processingStatus).toBe("ready_partial");

    const loaded = await repository.getByNumber("853933");
    expect(loaded).toEqual(loadSeedOrder());
  });

  it("returns null when resetToSeed is called for an unknown order", async () => {
    const repository = new InMemoryOrderRepository();
    await expect(repository.resetToSeed("000")).resolves.toBeNull();
  });
});

describe("order repository factory", () => {
  afterEach(() => {
    resetOrderRepositoryForTests();
  });

  it("returns a process singleton from getOrderRepository", () => {
    resetOrderRepositoryForTests();
    const first = getOrderRepository();
    const second = getOrderRepository();
    expect(first).toBe(second);
  });

  it("replaces the singleton with a fresh instance on reset", async () => {
    resetOrderRepositoryForTests();
    const first = getOrderRepository();
    const order = await first.getByNumber("853933");
    expect(order).not.toBeNull();
    order!.paymentStatus = "paid";
    await first.save(order!);

    resetOrderRepositoryForTests();
    const fresh = getOrderRepository();
    expect(fresh).not.toBe(first);

    const restored = await fresh.getByNumber("853933");
    expect(restored?.paymentStatus).toBe("unpaid");
    expect(restored?.processingStatus).toBe("ready_partial");
  });
});
