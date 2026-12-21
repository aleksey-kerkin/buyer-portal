/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionProvider } from "@/components/motion-provider";
import { SummaryInvoiceCard } from "@/components/summary-invoice-card";
import type { OrderSummary } from "@/domain/order-view";
import type { InvoiceMeta } from "@/domain/types";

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

const invoice: InvoiceMeta = {
  number: "DEMO-853933",
  filename: "invoice-demo.pdf",
  url: "/api/orders/853933/invoice",
  isTraining: true,
  note: "Учебный счёт. Не для реальных платежей.",
};

function summary(matchedCount: number): OrderSummary {
  return {
    matchedCount,
    pendingCount: 10 - matchedCount,
    totalCount: 10,
    isTotalPreliminary: matchedCount < 10,
    totalKopecks: matchedCount === 0 ? 0 : 13178600,
    paidKopecks: 0,
    remainingKopecks: matchedCount === 0 ? 0 : 13178600,
  };
}

function renderCard(matchedCount: number) {
  return render(
    <MotionProvider>
      <SummaryInvoiceCard
        orderNumber="853933"
        summary={summary(matchedCount)}
        payment={{ code: "unpaid", label: "Не оплачен" }}
        paymentNote="Оплата ещё не поступила."
        invoice={invoice}
      />
    </MotionProvider>,
  );
}

describe("SummaryInvoiceCard PDF controls", () => {
  beforeEach(() => {
    mockMatchMedia();
  });

  afterEach(() => {
    cleanup();
  });

  it("disables PDF controls when no items are matched", () => {
    renderCard(0);

    expect(
      screen.queryByRole("link", { name: "Скачать счёт PDF" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Открыть PDF" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Скачать счёт PDF")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByText("Открыть PDF")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(
      screen.getByText("Счёт сформируется после подбора позиций"),
    ).toBeInTheDocument();
  });

  it("keeps PDF links active after matching starts", () => {
    renderCard(9);

    expect(
      screen.getByRole("link", { name: "Скачать счёт PDF" }),
    ).toHaveAttribute(
      "href",
      "/api/orders/853933/invoice?download=1",
    );
    expect(
      screen.getByRole("link", { name: "Открыть PDF" }),
    ).toHaveAttribute("href", "/api/orders/853933/invoice");
    expect(
      screen.queryByText("Счёт сформируется после подбора позиций"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Оплачено:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/К доплате:/)).not.toBeInTheDocument();
    expect(screen.getByText(/без НДС/)).toBeInTheDocument();
  });

  it("shows paid and remaining amounts when a surcharge is due", () => {
    render(
      <MotionProvider>
        <SummaryInvoiceCard
          orderNumber="853933"
          summary={{
            matchedCount: 10,
            pendingCount: 0,
            totalCount: 10,
            isTotalPreliminary: false,
            totalKopecks: 13924600,
            paidKopecks: 13178600,
            remainingKopecks: 746000,
          }}
          payment={{
            code: "partially_paid",
            label: "Требуется доплата",
          }}
          paymentNote="Часть суммы уже оплачена. Требуется доплата."
          invoice={invoice}
        />
      </MotionProvider>,
    );

    expect(screen.getByText("Оплачено: 131 786,00 ₽")).toBeInTheDocument();
    expect(
      screen.getByText("К доплате: 7 460,00 ₽ без НДС"),
    ).toBeInTheDocument();
    expect(screen.getByText("Требуется доплата")).toBeInTheDocument();
  });
});
