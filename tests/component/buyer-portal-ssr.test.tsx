/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BuyerPortal } from "@/components/buyer-portal";
import { buildOrderView } from "@/domain/order-view";
import type { Order } from "@/domain/types";

function mockMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("BuyerPortal SSR HTML", () => {
  it("renders seed order copy from initialOrder", () => {
    mockMatchMedia();
    const order = JSON.parse(
      readFileSync(resolve("src/data/order-853933.json"), "utf8"),
    ) as Order;
    const html = renderToString(
      <BuyerPortal initialOrder={buildOrderView(order)} />,
    );

    expect(html).toContain("853933");
    expect(html).toContain("131");
    expect(html).toContain("Учебный покупатель");
    expect(html).toContain("Скачать");
    expect(html).toContain("без НДС");
    expect(html).not.toContain("Загружаем заказ");
  });
});
