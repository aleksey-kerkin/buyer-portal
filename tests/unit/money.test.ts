import { describe, expect, it } from "vitest";
import {
  formatRubles,
  lineTotalKopecks,
  remainingKopecks,
  sumMatchedTotalKopecks,
} from "@/domain/money";
import type { OrderItem } from "@/domain/types";

const matched = (
  lineTotalKopecks: number,
): OrderItem => ({
  id: 1,
  clientName: "A",
  supplierName: "B",
  supplierSku: "DEMO-001",
  quantity: 1,
  unit: "шт.",
  unitPriceKopecks: lineTotalKopecks,
  lineTotalKopecks,
  shippingEta: "2-3 рабочих дня после оплаты",
  status: "matched",
});

describe("money", () => {
  it("formats seed total with Russian grouping", () => {
    expect(formatRubles(13178600)).toBe("131 786,00 ₽");
  });

  it("computes a line total from quantity and price", () => {
    expect(lineTotalKopecks(4, 186500)).toBe(746000);
  });

  it("sums only matched line totals", () => {
    const pending: OrderItem = {
      ...matched(0),
      id: 10,
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
      status: "pending",
    };
    expect(
      sumMatchedTotalKopecks([matched(1630400), pending]),
    ).toBe(1630400);
  });

  it("returns the unpaid remainder and never goes negative", () => {
    expect(remainingKopecks(13924600, 13178600)).toBe(746000);
    expect(remainingKopecks(13178600, 13178600)).toBe(0);
    expect(remainingKopecks(13178600, 13924600)).toBe(0);
  });
});
