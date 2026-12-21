import { describe, expect, it } from "vitest";
import {
  canCompletePendingItem,
  canMarkPaid,
  canMarkPaymentChecking,
} from "@/lib/demo-bar";
import type { ProcessingStatus } from "@/domain/types";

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

  it("enables payment checking while unpaid or partially paid", () => {
    expect(canMarkPaymentChecking("unpaid", "ready_partial")).toBe(true);
    expect(canMarkPaymentChecking("unpaid", "ready_complete")).toBe(true);
    expect(canMarkPaymentChecking("unpaid", "shipped")).toBe(true);
    expect(
      canMarkPaymentChecking("partially_paid", "ready_complete"),
    ).toBe(true);
    expect(canMarkPaymentChecking("checking", "ready_partial")).toBe(false);
    expect(canMarkPaymentChecking("paid", "ready_partial")).toBe(false);
    expect(canMarkPaymentChecking("unpaid", "received")).toBe(false);
    expect(canMarkPaymentChecking("unpaid", "matching")).toBe(false);
  });

  it("disables mark paid after payment is paid or before an invoice exists", () => {
    expect(canMarkPaid("unpaid", "ready_partial")).toBe(true);
    expect(canMarkPaid("checking", "ready_complete")).toBe(true);
    expect(canMarkPaid("partially_paid", "ready_complete")).toBe(true);
    expect(canMarkPaid("paid", "ready_partial")).toBe(false);
    expect(canMarkPaid("unpaid", "received")).toBe(false);
    expect(canMarkPaid("unpaid", "matching")).toBe(false);
    expect(canMarkPaid("checking", "matching")).toBe(false);
  });
});
