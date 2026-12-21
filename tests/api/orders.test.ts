import { beforeEach, describe, expect, it } from "vitest";
import { GET, PATCH } from "@/app/api/orders/[number]/route";
import { POST } from "@/app/api/orders/[number]/reset/route";
import { resetOrderRepositoryForTests } from "@/server/repositories/get-order-repository";

const ORDER_NUMBER = "853933";
const UNKNOWN_NUMBER = "000000";

type RouteContext = {
  params: Promise<{ number: string }>;
};

function routeContext(number: string): RouteContext {
  return { params: Promise.resolve({ number }) };
}

function jsonRequest(
  url: string,
  method: string,
  body?: unknown,
): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function readJson(response: Response): Promise<unknown> {
  return response.json();
}

describe("order API routes", () => {
  beforeEach(() => {
    resetOrderRepositoryForTests();
  });

  it("GET /api/orders/853933 returns the seed summary total", async () => {
    const response = await GET(
      new Request(`http://localhost/api/orders/${ORDER_NUMBER}`),
      routeContext(ORDER_NUMBER),
    );
    const body = (await readJson(response)) as {
      summary: { totalKopecks: number };
      order: {
        number: string;
        processingStatus: string;
        invoice: { url: string };
      };
      timeline: unknown[];
    };

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(
      "private, no-store",
    );
    expect(body.summary.totalKopecks).toBe(13178600);
    expect(body.order.number).toBe(ORDER_NUMBER);
    expect(body.order.processingStatus).toBe("ready_partial");
    expect(body.order.invoice.url).toBe(
      "/api/orders/853933/invoice",
    );
    expect(body.timeline).toHaveLength(5);
  });

  it("GET unknown order returns 404 ORDER_NOT_FOUND", async () => {
    const response = await GET(
      new Request(`http://localhost/api/orders/${UNKNOWN_NUMBER}`),
      routeContext(UNKNOWN_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: "ORDER_NOT_FOUND",
        message: "Заказ не найден.",
      },
    });
  });

  it("PATCH invalid body returns 400 VALIDATION_ERROR", async () => {
    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "nope" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Некорректный запрос.",
      },
    });
  });

  it("PATCH invalid JSON returns 400 VALIDATION_ERROR", async () => {
    const response = await PATCH(
      new Request(`http://localhost/api/orders/${ORDER_NUMBER}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{",
      }),
      routeContext(ORDER_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Некорректный запрос.",
      },
    });
  });

  it("PATCH complete_pending_item returns total 13924600", async () => {
    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "complete_pending_item" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = (await readJson(response)) as {
      summary: { totalKopecks: number; pendingCount: number };
      order: { processingStatus: string; processedCount: number };
    };

    expect(response.status).toBe(200);
    expect(body.summary.totalKopecks).toBe(13924600);
    expect(body.summary.pendingCount).toBe(0);
    expect(body.order.processedCount).toBe(10);
    expect(body.order.processingStatus).toBe("ready_complete");
  });

  it("PATCH complete_pending_item twice returns 409 CONFLICT", async () => {
    await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "complete_pending_item" },
      ),
      routeContext(ORDER_NUMBER),
    );

    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "complete_pending_item" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(409);
    expect(body).toEqual({
      error: {
        code: "CONFLICT",
        message: "Действие сейчас недоступно.",
      },
    });
  });

  it("PATCH mark_payment_checking after paid still returns 409", async () => {
    await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );

    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_payment_checking" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(409);
    expect(body).toEqual({
      error: {
        code: "CONFLICT",
        message: "Действие сейчас недоступно.",
      },
    });
  });

  it("PATCH set_lifecycle applies each processing preset", async () => {
    const presets = [
      "received",
      "matching",
      "ready_partial",
      "ready_complete",
      "shipped",
    ] as const;

    for (const preset of presets) {
      resetOrderRepositoryForTests();
      const response = await PATCH(
        jsonRequest(
          `http://localhost/api/orders/${ORDER_NUMBER}`,
          "PATCH",
          { action: "set_lifecycle", preset },
        ),
        routeContext(ORDER_NUMBER),
      );
      const body = (await readJson(response)) as {
        order: { processingStatus: string };
      };

      expect(response.status).toBe(200);
      expect(body.order.processingStatus).toBe(preset);
    }
  });

  it("PATCH mark_payment_checking sets payment to checking", async () => {
    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_payment_checking" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = (await readJson(response)) as {
      order: { paymentStatus: string };
      status: { payment: { code: string } };
    };

    expect(response.status).toBe(200);
    expect(body.order.paymentStatus).toBe("checking");
    expect(body.status.payment.code).toBe("checking");
  });

  it("PATCH mark_paid sets payment to paid", async () => {
    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = (await readJson(response)) as {
      order: { paymentStatus: string };
      status: { payment: { code: string } };
    };

    expect(response.status).toBe(200);
    expect(body.order.paymentStatus).toBe("paid");
    expect(body.status.payment.code).toBe("paid");
  });

  it("PATCH pay then complete item 10 returns partially_paid surcharge", async () => {
    await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );

    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "complete_pending_item" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = (await readJson(response)) as {
      order: {
        paymentStatus: string;
        paidKopecks: number;
        totalKopecks: number;
      };
      summary: { remainingKopecks: number; paidKopecks: number };
      status: { payment: { code: string; label: string } };
    };

    expect(response.status).toBe(200);
    expect(body.order.paymentStatus).toBe("partially_paid");
    expect(body.order.paidKopecks).toBe(13178600);
    expect(body.order.totalKopecks).toBe(13924600);
    expect(body.summary.paidKopecks).toBe(13178600);
    expect(body.summary.remainingKopecks).toBe(746000);
    expect(body.status.payment.label).toBe("Требуется доплата");

    const checking = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_payment_checking" },
      ),
      routeContext(ORDER_NUMBER),
    );
    expect(checking.status).toBe(200);

    const paid = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const paidBody = (await readJson(paid)) as {
      order: { paymentStatus: string; paidKopecks: number };
      summary: { remainingKopecks: number };
    };
    expect(paid.status).toBe(200);
    expect(paidBody.order.paymentStatus).toBe("paid");
    expect(paidBody.order.paidKopecks).toBe(13924600);
    expect(paidBody.summary.remainingKopecks).toBe(0);

    const repeat = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );
    expect(repeat.status).toBe(409);
  });

  it("PATCH paid 10/10 back to ready_partial clamps paidKopecks", async () => {
    await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "complete_pending_item" },
      ),
      routeContext(ORDER_NUMBER),
    );
    await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );

    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "set_lifecycle", preset: "ready_partial" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = (await readJson(response)) as {
      order: {
        paymentStatus: string;
        paidKopecks: number;
        totalKopecks: number;
      };
    };

    expect(response.status).toBe(200);
    expect(body.order.totalKopecks).toBe(13178600);
    expect(body.order.paidKopecks).toBe(13178600);
    expect(body.order.paymentStatus).toBe("paid");
  });

  it("PATCH mark_paid twice returns 409 CONFLICT", async () => {
    await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );

    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(ORDER_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(409);
    expect(body).toEqual({
      error: {
        code: "CONFLICT",
        message: "Действие сейчас недоступно.",
      },
    });
  });

  it("PATCH payment actions return 409 on received and matching", async () => {
    const presets = ["received", "matching"] as const;
    const actions = ["mark_payment_checking", "mark_paid"] as const;

    for (const preset of presets) {
      for (const action of actions) {
        resetOrderRepositoryForTests();
        await PATCH(
          jsonRequest(
            `http://localhost/api/orders/${ORDER_NUMBER}`,
            "PATCH",
            { action: "set_lifecycle", preset },
          ),
          routeContext(ORDER_NUMBER),
        );

        const response = await PATCH(
          jsonRequest(
            `http://localhost/api/orders/${ORDER_NUMBER}`,
            "PATCH",
            { action },
          ),
          routeContext(ORDER_NUMBER),
        );
        const body = await readJson(response);

        expect(response.status).toBe(409);
        expect(body).toEqual({
          error: {
            code: "CONFLICT",
            message: "Действие сейчас недоступно.",
          },
        });
      }
    }
  });

  it("PATCH set_lifecycle to received or matching resets payment to unpaid", async () => {
    const presets = ["received", "matching"] as const;

    for (const preset of presets) {
      resetOrderRepositoryForTests();
      await PATCH(
        jsonRequest(
          `http://localhost/api/orders/${ORDER_NUMBER}`,
          "PATCH",
          { action: "mark_paid" },
        ),
        routeContext(ORDER_NUMBER),
      );

      const response = await PATCH(
        jsonRequest(
          `http://localhost/api/orders/${ORDER_NUMBER}`,
          "PATCH",
          { action: "set_lifecycle", preset },
        ),
        routeContext(ORDER_NUMBER),
      );
      const body = (await readJson(response)) as {
        order: {
          processingStatus: string;
          paymentStatus: string;
          paidKopecks: number;
          processedCount: number;
        };
        summary: { totalKopecks: number };
      };

      expect(response.status).toBe(200);
      expect(body.order.processingStatus).toBe(preset);
      expect(body.order.paymentStatus).toBe("unpaid");
      expect(body.order.paidKopecks).toBe(0);
      expect(body.order.processedCount).toBe(0);
      expect(body.summary.totalKopecks).toBe(0);
    }
  });

  it("PATCH unknown order returns 404 ORDER_NOT_FOUND", async () => {
    const response = await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${UNKNOWN_NUMBER}`,
        "PATCH",
        { action: "mark_paid" },
      ),
      routeContext(UNKNOWN_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: "ORDER_NOT_FOUND",
        message: "Заказ не найден.",
      },
    });
  });

  it("POST reset restores seed total and pending item 10", async () => {
    await PATCH(
      jsonRequest(
        `http://localhost/api/orders/${ORDER_NUMBER}`,
        "PATCH",
        { action: "complete_pending_item" },
      ),
      routeContext(ORDER_NUMBER),
    );

    const response = await POST(
      new Request(`http://localhost/api/orders/${ORDER_NUMBER}/reset`, {
        method: "POST",
      }),
      routeContext(ORDER_NUMBER),
    );
    const body = (await readJson(response)) as {
      summary: { totalKopecks: number };
      order: {
        processingStatus: string;
        paymentStatus: string;
        paidKopecks: number;
        invoice: { url: string };
        items: Array<{ id: number; status: string }>;
      };
    };
    const item10 = body.order.items.find((item) => item.id === 10);

    expect(response.status).toBe(200);
    expect(body.summary.totalKopecks).toBe(13178600);
    expect(body.order.processingStatus).toBe("ready_partial");
    expect(body.order.paymentStatus).toBe("unpaid");
    expect(body.order.paidKopecks).toBe(0);
    expect(body.order.invoice.url).toBe(
      "/api/orders/853933/invoice",
    );
    expect(item10?.status).toBe("pending");
  });

  it("POST reset unknown order returns 404 ORDER_NOT_FOUND", async () => {
    const response = await POST(
      new Request(`http://localhost/api/orders/${UNKNOWN_NUMBER}/reset`, {
        method: "POST",
      }),
      routeContext(UNKNOWN_NUMBER),
    );
    const body = await readJson(response);

    expect(response.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: "ORDER_NOT_FOUND",
        message: "Заказ не найден.",
      },
    });
  });
});
