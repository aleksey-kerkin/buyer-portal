import type { Order } from "@/domain/types";

export interface OrderRepository {
  getByNumber(orderNumber: string): Promise<Order | null>;
  save(order: Order): Promise<Order>;
  resetToSeed(orderNumber: string): Promise<Order | null>;
}
