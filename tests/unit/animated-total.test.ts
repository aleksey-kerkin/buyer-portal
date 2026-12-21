import { describe, expect, it } from "vitest";
import { interpolateKopecks } from "@/lib/animated-total";
import { formatRubles } from "@/domain/money";

describe("interpolateKopecks", () => {
  it("hits seed and completed totals at the ends", () => {
    expect(interpolateKopecks(13178600, 13924600, 0)).toBe(13178600);
    expect(interpolateKopecks(13178600, 13924600, 1)).toBe(13924600);
    expect(formatRubles(13178600)).toBe("131 786,00 ₽");
    expect(formatRubles(13924600)).toBe("139 246,00 ₽");
  });

  it("rounds intermediate frames to whole kopecks", () => {
    expect(interpolateKopecks(0, 100, 0.333)).toBe(33);
    expect(interpolateKopecks(100, 0, 0.5)).toBe(50);
  });

  it("clamps progress outside the 0..1 range", () => {
    expect(interpolateKopecks(10, 20, -1)).toBe(10);
    expect(interpolateKopecks(10, 20, 2)).toBe(20);
  });
});
