import { describe, expect, it } from "vitest";
import {
  EASE_OUT_EXPO,
  HIGHLIGHT_DURATION_MS,
  MOTION_DURATION,
  entranceHidden,
  entranceVisible,
  prefersReducedMotion,
  statusEnter,
  statusExit,
  tween,
} from "@/lib/motion";

describe("motion tokens", () => {
  it("uses the expo-out curve and industrial durations", () => {
    expect(EASE_OUT_EXPO).toEqual([0.22, 1, 0.36, 1]);
    expect(MOTION_DURATION.entrance).toBe(0.32);
    expect(MOTION_DURATION.stagger).toBe(0.05);
    expect(MOTION_DURATION.status).toBe(0.28);
    expect(MOTION_DURATION.counter).toBe(0.45);
    expect(MOTION_DURATION.list).toBe(0.25);
    expect(HIGHLIGHT_DURATION_MS).toBe(1000);
  });

  it("builds tween transitions without springs", () => {
    expect(tween(0.32)).toEqual({
      duration: 0.32,
      ease: [0.22, 1, 0.36, 1],
    });
  });

  it("keeps entrance and status offsets subtle", () => {
    expect(entranceHidden).toEqual({ opacity: 0, y: 8 });
    expect(entranceVisible).toEqual({ opacity: 1, y: 0 });
    expect(statusEnter).toEqual({ opacity: 0, y: 6 });
    expect(statusExit).toEqual({ opacity: 0, y: -4 });
  });

  it("treats missing window as no reduced-motion preference", () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});
