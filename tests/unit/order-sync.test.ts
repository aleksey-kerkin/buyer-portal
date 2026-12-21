import { describe, expect, it } from "vitest";
import { shouldApplyMountSync } from "@/lib/order-sync";

describe("order mount sync guard", () => {
  it("applies the mount response when no later action started", () => {
    expect(shouldApplyMountSync(0, 0)).toBe(true);
  });

  it("ignores a stale mount response after a demo action", () => {
    expect(shouldApplyMountSync(0, 1)).toBe(false);
  });
});
