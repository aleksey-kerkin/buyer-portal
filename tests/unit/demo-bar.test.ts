import { describe, expect, it } from "vitest";
import {
  canCompletePendingItem,
  canMarkPaid,
  canMarkPaymentChecking,
  isApiDemoAction,
  shouldAutoCollapseDemoBar,
} from "@/lib/demo-bar";
import type { PaymentStatus, ProcessingStatus } from "@/domain/types";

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

describe("demo bar API action enable rules", () => {
  const processingStatuses: ProcessingStatus[] = [
    "received",
    "matching",
    "ready_partial",
    "ready_complete",
    "shipped",
  ];

  it("enables complete pending item only on ready_partial", () => {
    for (const status of processingStatuses) {
      expect(canCompletePendingItem(status)).toBe(
        status === "ready_partial",
      );
    }
  });

  it("enables payment checking only while unpaid and an invoice exists", () => {
    expect(canMarkPaymentChecking("unpaid", "ready_partial")).toBe(true);
    expect(canMarkPaymentChecking("unpaid", "ready_complete")).toBe(true);
    expect(canMarkPaymentChecking("unpaid", "shipped")).toBe(true);
    expect(canMarkPaymentChecking("checking", "ready_partial")).toBe(false);
    expect(canMarkPaymentChecking("paid", "ready_partial")).toBe(false);
    expect(canMarkPaymentChecking("unpaid", "received")).toBe(false);
    expect(canMarkPaymentChecking("unpaid", "matching")).toBe(false);
  });

  it("disables mark paid after payment is paid or before an invoice exists", () => {
    expect(canMarkPaid("unpaid", "ready_partial")).toBe(true);
    expect(canMarkPaid("checking", "ready_complete")).toBe(true);
    expect(canMarkPaid("paid", "ready_partial")).toBe(false);
    expect(canMarkPaid("unpaid", "received")).toBe(false);
    expect(canMarkPaid("unpaid", "matching")).toBe(false);
    expect(canMarkPaid("checking", "matching")).toBe(false);
  });
});
