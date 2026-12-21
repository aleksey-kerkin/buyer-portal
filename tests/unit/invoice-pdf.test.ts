import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { ITEM_10_MATCH } from "@/domain/item-match";
import type { Order } from "@/domain/types";
import {
  buildInvoicePdf,
  invoiceSurchargeLines,
} from "@/server/pdf/invoice-pdf";

function loadSeedOrder(): Order {
  const raw = readFileSync(
    resolve("src/data/order-853933.json"),
    "utf8",
  );
  return JSON.parse(raw) as Order;
}

function fullyMatchedOrder(): Order {
  const order = loadSeedOrder();
  order.items = order.items.map((item) => {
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
  order.processedCount = 10;
  order.totalKopecks = 13924600;
  order.processingStatus = "ready_complete";
  return order;
}

function pdfMagic(bytes: Uint8Array): string {
  return new TextDecoder("ascii").decode(bytes.slice(0, 4));
}

describe("invoice PDF fonts", () => {
  it("bundles Cyrillic IBM Plex Sans TTF files larger than 50 KB", () => {
    const regular = statSync(
      resolve("src/fonts/IBMPlexSans-Regular.ttf"),
    );
    const semiBold = statSync(
      resolve("src/fonts/IBMPlexSans-SemiBold.ttf"),
    );

    expect(regular.size).toBeGreaterThan(50 * 1024);
    expect(semiBold.size).toBeGreaterThan(50 * 1024);
  });
});

describe("buildInvoicePdf", () => {
  it("builds a PDF for the seed order with a pending item", async () => {
    const bytes = await buildInvoicePdf(loadSeedOrder());

    expect(pdfMagic(bytes)).toBe("%PDF");
    expect(bytes.byteLength).toBeGreaterThan(1000);

    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(0);
    const { width, height } = document.getPage(0).getSize();
    expect(width).toBeCloseTo(595.28, 1);
    expect(height).toBeCloseTo(841.89, 1);
  });

  it("builds a PDF for a fully matched order", async () => {
    const bytes = await buildInvoicePdf(fullyMatchedOrder());

    expect(pdfMagic(bytes)).toBe("%PDF");
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });

  it("builds a Cyrillic PDF with surcharge lines and без НДС", async () => {
    const order = fullyMatchedOrder();
    order.paidKopecks = 13178600;
    order.paymentStatus = "partially_paid";

    expect(invoiceSurchargeLines(order)).toEqual([
      "Оплачено: 131 786,00 ₽",
      "К доплате: 7 460,00 ₽ без НДС",
    ]);

    const bytes = await buildInvoicePdf(order);
    expect(pdfMagic(bytes)).toBe("%PDF");
    expect(bytes.byteLength).toBeGreaterThan(1000);

    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(0);
  });
});
