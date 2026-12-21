import { describe, expect, it } from "vitest";
import {
  isApiDemoAction,
  shouldAutoCollapseDemoBar,
} from "@/lib/demo-bar";

describe("demo bar collapse rules", () => {
  it("treats live mutations and reset as API actions", () => {
    expect(isApiDemoAction("complete_pending_item")).toBe(true);
    expect(isApiDemoAction("mark_payment_checking")).toBe(true);
    expect(isApiDemoAction("mark_paid")).toBe(true);
    expect(isApiDemoAction("reset")).toBe(true);
    expect(isApiDemoAction("preset")).toBe(false);
  });

  it("collapses on mobile after a successful API action", () => {
    expect(
      shouldAutoCollapseDemoBar({
        isDesktop: false,
        actionType: "complete_pending_item",
        succeeded: true,
      }),
    ).toBe(true);
    expect(
      shouldAutoCollapseDemoBar({
        isDesktop: false,
        actionType: "reset",
        succeeded: true,
      }),
    ).toBe(true);
  });

  it("keeps the bar open after a stage preset", () => {
    expect(
      shouldAutoCollapseDemoBar({
        isDesktop: false,
        actionType: "preset",
        succeeded: true,
      }),
    ).toBe(false);
  });

  it("does not auto-collapse on desktop or after a failed action", () => {
    expect(
      shouldAutoCollapseDemoBar({
        isDesktop: true,
        actionType: "complete_pending_item",
        succeeded: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoCollapseDemoBar({
        isDesktop: false,
        actionType: "mark_paid",
        succeeded: false,
      }),
    ).toBe(false);
  });
});
