import { beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/orders/[number]/invoice/route";
import { PATCH } from "@/app/api/orders/[number]/route";
import { resetOrderRepositoryForTests } from "@/server/repositories/get-order-repository";
import {
  extractPdfText,
  normalizePdfText,
} from "../helpers/extract-pdf-text";

const ORDER_NUMBER = "853933";
const UNKNOWN_NUMBER = "000000";

type RouteContext = {
  params: Promise<{ number: string }>;
};

function routeContext(number: string): RouteContext {
  return { params: Promise.resolve({ number }) };
}

describe("invoice API route", () => {
  beforeEach(() => {
    resetOrderRepositoryForTests();
  });

  it("GET invoice returns application/pdf for the seed order", async () => {
    const response = await GET(
      new Request(
        `http://localhost/api/orders/${ORDER_NUMBER}/invoice`,
      ),
      routeContext(ORDER_NUMBER),
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    const magic = new TextDecoder("ascii").decode(bytes.slice(0, 4));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/pdf",
    );
    expect(response.headers.get("Content-Disposition")).toBe("inline");
    expect(response.headers.get("Cache-Control")).toBe(
      "private, no-store",
    );
    expect(magic).toBe("%PDF");
  });

  it("GET invoice with download=1 sets attachment disposition", async () => {
    const response = await GET(
      new Request(
        `http://localhost/api/orders/${ORDER_NUMBER}/invoice?download=1`,
      ),
      routeContext(ORDER_NUMBER),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/pdf",
    );
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="invoice-DEMO-853933.pdf"',
    );
    expect(response.headers.get("Cache-Control")).toBe(
      "private, no-store",
    );
  });

  it("GET invoice for an unknown order returns 404", async () => {
    const response = await GET(
      new Request(
        `http://localhost/api/orders/${UNKNOWN_NUMBER}/invoice`,
      ),
      routeContext(UNKNOWN_NUMBER),
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: "ORDER_NOT_FOUND",
        message: "Заказ не найден.",
      },
    });
  });

  it("GET invoice extracts the seed ready_partial layout text", async () => {
    const response = await GET(
      new Request(
        `http://localhost/api/orders/${ORDER_NUMBER}/invoice`,
      ),
      routeContext(ORDER_NUMBER),
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    const text = normalizePdfText(extractPdfText(bytes));

    expect(text).toContain("УЧЕБНЫЙ СЧЁТ");
    expect(text).toContain(
      "Итого к оплате: 131 786,00 ₽ без НДС",
    );
    expect(text).toContain(
      "Позиция 10: Тройник DN160/110 45°, 4 шт.",
    );
    expect(text).toContain("без НДС");
  });

  it("GET invoice extracts surcharge lines after pay and complete", async () => {
    await PATCH(
      new Request(`http://localhost/api/orders/${ORDER_NUMBER}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_paid" }),
      }),
      routeContext(ORDER_NUMBER),
    );
    await PATCH(
      new Request(`http://localhost/api/orders/${ORDER_NUMBER}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete_pending_item" }),
      }),
      routeContext(ORDER_NUMBER),
    );

    const response = await GET(
      new Request(
        `http://localhost/api/orders/${ORDER_NUMBER}/invoice`,
      ),
      routeContext(ORDER_NUMBER),
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    const text = normalizePdfText(extractPdfText(bytes));

    expect(text).toContain(
      "Итого по заказу: 139 246,00 ₽ без НДС",
    );
    expect(text).toContain("Оплачено: 131 786,00 ₽");
    expect(text).toContain("К доплате: 7 460,00 ₽ без НДС");
  });
});
