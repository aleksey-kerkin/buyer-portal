import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("order seed", () => {
  it("loads order 853933 with nine matched items", () => {
    const raw = readFileSync(
      resolve("src/data/order-853933.json"),
      "utf8",
    );
    const order = JSON.parse(raw) as {
      number: string;
      processingStatus: string;
      paymentStatus: string;
      processedCount: number;
      totalCount: number;
      totalKopecks: number;
      paidKopecks: number;
      invoice: { url: string };
      items: Array<{ id: number; status: string }>;
    };

    expect(order.number).toBe("853933");
    expect(order.processingStatus).toBe("ready_partial");
    expect(order.paymentStatus).toBe("unpaid");
    expect(order.processedCount).toBe(9);
    expect(order.totalCount).toBe(10);
    expect(order.totalKopecks).toBe(13178600);
    expect(order.paidKopecks).toBe(0);
    expect(order.items).toHaveLength(10);
    expect(
      order.items.filter((item) => item.status === "matched"),
    ).toHaveLength(9);
    expect(order.items[9]?.status).toBe("pending");
    expect(order.invoice.url).toBe("/api/orders/853933/invoice");
  });
});
