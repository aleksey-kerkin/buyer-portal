/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  cleanup,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BuyerPortal } from "@/components/buyer-portal";
import { buildOrderView } from "@/domain/order-view";
import type { Order } from "@/domain/types";

const SEED_NOW =
  "Подобрано 9 из 10 позиций. Одна позиция ещё в подборе.";
const MATCHING_NOW = "Идёт подбор позиций у поставщиков.";

function mockMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function loadSeedOrder(): Order {
  return JSON.parse(
    readFileSync(resolve("src/data/order-853933.json"), "utf8"),
  ) as Order;
}

function loadSeedView() {
  return buildOrderView(loadSeedOrder());
}

function matchingView() {
  const order = loadSeedOrder();
  order.processingStatus = "matching";
  order.processedCount = 0;
  order.totalKopecks = 0;
  order.items = order.items.map((item) => ({
    ...item,
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    status: "pending" as const,
  }));
  return buildOrderView(order);
}

function paidView() {
  const order = loadSeedOrder();
  order.paymentStatus = "paid";
  order.paidKopecks = order.totalKopecks;
  return buildOrderView(order);
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("BuyerPortal mount sync", () => {
  beforeEach(() => {
    mockMatchMedia();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reconciles SSR state with the live API view on mount", async () => {
    let resolveMount: ((value: Response) => void) | undefined;
    const mountPromise = new Promise<Response>((resolve) => {
      resolveMount = resolve;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/orders/853933") {
          return mountPromise;
        }
        throw new Error(`unexpected fetch: ${url}`);
      }),
    );

    render(<BuyerPortal initialOrder={loadSeedView()} />);

    expect(screen.getByText(SEED_NOW)).toBeInTheDocument();

    resolveMount?.(jsonResponse(matchingView()));

    await waitFor(() => {
      expect(screen.getByText(MATCHING_NOW)).toBeInTheDocument();
    });
    expect(screen.queryByText(SEED_NOW)).not.toBeInTheDocument();
  });

  it("ignores a stale mount sync after a demo action", async () => {
    const user = userEvent.setup();
    let resolveMount: ((value: Response) => void) | undefined;
    const mountPromise = new Promise<Response>((resolve) => {
      resolveMount = resolve;
    });
    const nextPaidView = paidView();
    let orderGets = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url === "/api/orders/853933" && method === "GET") {
          orderGets += 1;
          if (orderGets === 1) {
            return mountPromise;
          }
          return jsonResponse(nextPaidView);
        }
        if (url === "/api/orders/853933" && method === "PATCH") {
          return jsonResponse(nextPaidView);
        }
        throw new Error(`unexpected fetch: ${method} ${url}`);
      }),
    );

    render(<BuyerPortal initialOrder={loadSeedView()} />);
    await user.click(screen.getByRole("button", { name: "Отметить оплату" }));

    await waitFor(() => {
      expect(screen.getAllByText("Оплачен").length).toBeGreaterThan(0);
    });

    resolveMount?.(jsonResponse(matchingView()));

    await waitFor(() => {
      expect(screen.getAllByText("Оплачен").length).toBeGreaterThan(0);
    });
    expect(screen.queryByText(MATCHING_NOW)).not.toBeInTheDocument();
    expect(screen.getByText(SEED_NOW)).toBeInTheDocument();
  });
});
