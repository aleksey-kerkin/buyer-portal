import type { OrderRepository } from "./order-repository";
import { InMemoryOrderRepository } from "./in-memory-order-repository";

let repository: OrderRepository | null = null;

export function getOrderRepository(): OrderRepository {
  if (!repository) {
    repository = new InMemoryOrderRepository();
  }
  return repository;
}

export function resetOrderRepositoryForTests(): void {
  repository = new InMemoryOrderRepository();
}
