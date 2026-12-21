/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ItemList } from "@/components/item-list";
import { MotionProvider } from "@/components/motion-provider";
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

describe("ItemList pending desktop row", () => {
  beforeEach(() => {
    mockMatchMedia();
  });

  afterEach(() => {
    cleanup();
  });

  it("shows the pending phrase once and em dashes in price columns", () => {
    const order = JSON.parse(
      readFileSync(resolve("src/data/order-853933.json"), "utf8"),
    ) as Order;
    const view = buildOrderView(order);

    render(
      <MotionProvider>
        <ItemList items={view.order.items} summary={view.summary} />
      </MotionProvider>,
    );

    const table = screen.getByRole("table");
    const row = table.querySelector("[data-item-id='10']");
    expect(row).not.toBeNull();
    const pendingRow = within(row as HTMLElement);
    expect(
      pendingRow.getAllByText("Цена и срок уточняются"),
    ).toHaveLength(1);

    const cells = (row as HTMLElement).querySelectorAll("td");
    expect(cells[2]).toHaveTextContent("—");
    expect(cells[3]).toHaveTextContent("—");
    expect(cells[2]).not.toHaveTextContent("Цена и срок уточняются");
    expect(cells[3]).not.toHaveTextContent("Цена и срок уточняются");
  });
});
