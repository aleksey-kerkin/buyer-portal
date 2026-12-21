import { beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/orders/[number]/invoice/route";
import { resetOrderRepositoryForTests } from "@/server/repositories/get-order-repository";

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
});
