/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnimatedTotal } from "@/components/animated-total";
import { MotionProvider } from "@/components/motion-provider";

function mockMatchMedia(reduced: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: reduced && query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("AnimatedTotal", () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the seed total with Russian currency formatting", () => {
    mockMatchMedia(false);
    render(
      <MotionProvider>
        <AnimatedTotal kopecks={13178600} />
      </MotionProvider>,
    );
    expect(screen.getByTestId("order-total")).toHaveTextContent(
      "131 786,00 ₽",
    );
  });

  it("snaps to the next total when reduced motion is requested", () => {
    mockMatchMedia(true);
    const { rerender } = render(
      <MotionProvider>
        <AnimatedTotal kopecks={13178600} />
      </MotionProvider>,
    );
    rerender(
      <MotionProvider>
        <AnimatedTotal kopecks={13924600} />
      </MotionProvider>,
    );
    expect(screen.getByTestId("order-total")).toHaveTextContent(
      "139 246,00 ₽",
    );
  });
});
