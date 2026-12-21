import { describe, expect, it } from "vitest";
import { patchOrderSchema } from "@/server/schemas/patch-order";

const VALID_PRESETS = [
  "received",
  "matching",
  "ready_partial",
  "ready_complete",
  "shipped",
] as const;

describe("patch order schema", () => {
  it("accepts set_lifecycle with each processing preset", () => {
    for (const preset of VALID_PRESETS) {
      const parsed = patchOrderSchema.parse({
        action: "set_lifecycle",
        preset,
      });
      expect(parsed).toEqual({ action: "set_lifecycle", preset });
    }
  });

  it("accepts complete_pending_item", () => {
    expect(
      patchOrderSchema.parse({ action: "complete_pending_item" }),
    ).toEqual({ action: "complete_pending_item" });
  });

  it("accepts mark_payment_checking", () => {
    expect(
      patchOrderSchema.parse({ action: "mark_payment_checking" }),
    ).toEqual({ action: "mark_payment_checking" });
  });

  it("accepts mark_paid", () => {
    expect(patchOrderSchema.parse({ action: "mark_paid" })).toEqual({
      action: "mark_paid",
    });
  });

  it("rejects an empty object", () => {
    expect(patchOrderSchema.safeParse({}).success).toBe(false);
  });

  it("rejects an unknown action", () => {
    expect(
      patchOrderSchema.safeParse({ action: "ship_order" }).success,
    ).toBe(false);
  });

  it("rejects set_lifecycle with preset paid", () => {
    expect(
      patchOrderSchema.safeParse({
        action: "set_lifecycle",
        preset: "paid",
      }).success,
    ).toBe(false);
  });
});
