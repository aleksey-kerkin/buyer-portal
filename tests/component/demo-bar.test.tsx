/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoBar } from "@/components/demo-bar";
import type { PaymentStatus, ProcessingStatus } from "@/domain/types";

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

function renderBar(
  processingStatus: ProcessingStatus,
  paymentStatus: PaymentStatus,
  processingLabel = "Подобрано частично",
) {
  return render(
    <DemoBar
      busy={false}
      error={null}
      processingStatus={processingStatus}
      paymentStatus={paymentStatus}
      processingLabel={processingLabel}
      onAction={async () => true}
    />,
  );
}

describe("DemoBar hardening", () => {
  beforeEach(() => {
    mockMatchMedia();
  });

  afterEach(() => {
    cleanup();
  });

  it("enables complete pending item only on ready_partial", () => {
    const { rerender } = renderBar("ready_partial", "unpaid");
    expect(
      screen.getByRole("button", { name: "Завершить подбор №10" }),
    ).toBeEnabled();

    for (const status of [
      "received",
      "matching",
      "ready_complete",
      "shipped",
    ] as const) {
      rerender(
        <DemoBar
          busy={false}
          error={null}
          processingStatus={status}
          paymentStatus="unpaid"
          processingLabel="Заявка принята"
          onAction={async () => true}
        />,
      );
      const button = screen.getByRole("button", {
        name: "Завершить подбор №10",
      });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("aria-disabled", "true");
    }
  });

  it("disables payment checking while checking or paid", () => {
    const { rerender } = renderBar("ready_partial", "unpaid");
    expect(
      screen.getByRole("button", { name: "Проверяем оплату" }),
    ).toBeEnabled();

    rerender(
      <DemoBar
        busy={false}
        error={null}
        processingStatus="ready_partial"
        paymentStatus="checking"
        processingLabel="Подобрано частично"
        onAction={async () => true}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Проверяем оплату" }),
    ).toBeDisabled();

    rerender(
      <DemoBar
        busy={false}
        error={null}
        processingStatus="ready_partial"
        paymentStatus="paid"
        processingLabel="Подобрано частично"
        onAction={async () => true}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Проверяем оплату" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Отметить оплату" }),
    ).toBeDisabled();
  });

  it("keeps mark paid enabled until payment is paid", () => {
    renderBar("ready_complete", "checking");
    expect(
      screen.getByRole("button", { name: "Отметить оплату" }),
    ).toBeEnabled();
  });

  it("disables both payment buttons on received and matching", () => {
    for (const status of ["received", "matching"] as const) {
      const { unmount } = renderBar(status, "unpaid", "Заявка принята");
      const checking = screen.getByRole("button", {
        name: "Проверяем оплату",
      });
      const paid = screen.getByRole("button", { name: "Отметить оплату" });
      expect(checking).toBeDisabled();
      expect(paid).toBeDisabled();
      expect(checking).toHaveAttribute("aria-disabled", "true");
      expect(paid).toHaveAttribute("aria-disabled", "true");
      unmount();
    }
  });

  it("does not duplicate Развернуть in the collapsed label", () => {
    renderBar("ready_partial", "unpaid");
    expect(
      screen.getByText("Демо-режим · Подобрано частично"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Демо-режим · Подобрано частично · Развернуть"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Развернуть" }),
    ).toBeInTheDocument();
  });

  it("keeps the sliding stage indicator on the active stage", () => {
    renderBar("ready_partial", "unpaid");
    const group = screen.getByRole("group", { name: "Этапы" });
    expect(group.className).toMatch(/grid/);
    expect(
      screen.getByRole("button", { name: "Подобрано частично" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
