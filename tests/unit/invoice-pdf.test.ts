import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { ITEM_10_MATCH } from "@/domain/item-match";
import type { Order } from "@/domain/types";
import { buildInvoicePdf } from "@/server/pdf/invoice-pdf";
import {
  extractPdfText,
  normalizePdfText,
} from "../helpers/extract-pdf-text";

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

async function invoiceText(order: Order): Promise<string> {
  const bytes = await buildInvoicePdf(order);
  return normalizePdfText(extractPdfText(bytes));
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
    expect(document.getPageCount()).toBe(1);
    const { width, height } = document.getPage(0).getSize();
    expect(width).toBeCloseTo(595.28, 1);
    expect(height).toBeCloseTo(841.89, 1);
  });

  it("builds a one-page PDF for a fully matched order", async () => {
    const bytes = await buildInvoicePdf(fullyMatchedOrder());

    expect(pdfMagic(bytes)).toBe("%PDF");
    expect(bytes.byteLength).toBeGreaterThan(1000);

    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(1);
  });

  it("renders the reference header, banner, and parties", async () => {
    const text = await invoiceText(loadSeedOrder());

    expect(text).toContain("УЧЕБНЫЙ СЧЁТ");
    expect(text).toContain("DEMO-853933 / Заявка №853933");
    expect(text).toContain(
      "ВЫМЫШЛЕННЫЕ ДАННЫЕ. НЕ ДЛЯ РЕАЛЬНЫХ ПЛАТЕЖЕЙ.",
    );
    expect(text).toContain(
      "Поставщик: ООО Учебный поставщик (вымышленная организация).",
    );
    expect(text).toContain("Плательщик: ООО Учебный покупатель");
    expect(text).toContain(
      "Тестовые ИНН 0000000000 / КПП 000000000",
    );
    expect(text).toContain(
      "Учебный адрес, дом 0 / buyer@example.com",
    );
    expect(text).toContain(
      "Банковские реквизиты не указаны: документ учебный.",
    );
  });

  it("renders the five-column matched-item table", async () => {
    const text = await invoiceText(loadSeedOrder());

    expect(text).toContain("Товар поставщика");
    expect(text).toContain("Кол-во");
    expect(text).toContain("Цена, руб.");
    expect(text).toContain("Сумма, руб.");
    expect(text).toContain(
      "Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм",
    );
    expect(text).toContain("16 304,00");
    expect(text).not.toContain("Артикул");
    expect(text).not.toContain("Подобранные позиции");
  });

  it("shows unpaid ready_partial totals and the pending item note", async () => {
    const text = await invoiceText(loadSeedOrder());

    expect(text).toContain(
      "Итого к оплате: 131 786,00 ₽ без НДС",
    );
    expect(text).toContain("Учебная сумма, без НДС.");
    expect(text).toContain(
      "Позиция 10: Тройник DN160/110 45°, 4 шт. — ожидает подбора, в счёт и итог не включена.",
    );
    expect(text).toContain("В счёт включены 9 из 10 позиций.");
    expect(text).toContain("Статус оплаты: Не оплачен");
    expect(text).not.toContain(ITEM_10_MATCH.supplierName);
  });

  it("lists all 10 matched items on ready_complete", async () => {
    const text = await invoiceText(fullyMatchedOrder());

    expect(text).toContain(ITEM_10_MATCH.supplierName);
    expect(text).toContain(
      "Итого к оплате: 139 246,00 ₽ без НДС",
    );
    expect(text).toContain(
      "В счёт включены все 10 подобранных позиций.",
    );
    expect(text).toContain("Статус оплаты: Не оплачен");
    expect(text).not.toContain("ожидает подбора");
  });

  it("shows surcharge lines for a partially paid order", async () => {
    const order = fullyMatchedOrder();
    order.paidKopecks = 13178600;
    order.paymentStatus = "partially_paid";

    const bytes = await buildInvoicePdf(order);
    expect(pdfMagic(bytes)).toBe("%PDF");

    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(1);

    const text = normalizePdfText(extractPdfText(bytes));
    expect(text).toContain(
      "Итого по заказу: 139 246,00 ₽ без НДС",
    );
    expect(text).toContain("Оплачено: 131 786,00 ₽");
    expect(text).toContain("К доплате: 7 460,00 ₽ без НДС");
    expect(text).toContain("Статус оплаты: Требуется доплата");
    expect(text).toContain("без НДС");
  });

  it("shows paid totals after the invoice is fully paid", async () => {
    const order = fullyMatchedOrder();
    order.paidKopecks = 13924600;
    order.paymentStatus = "paid";

    const text = await invoiceText(order);
    expect(text).toContain("Итого: 139 246,00 ₽ без НДС");
    expect(text).toContain("Оплачено: 139 246,00 ₽");
    expect(text).toContain("Статус оплаты: Оплачен");
  });

  it("renders the training footer", async () => {
    const text = await invoiceText(loadSeedOrder());

    expect(text).toContain(
      "Учебный документ / Вымышленные реквизиты / Не для реальных платежей",
    );
  });
});
