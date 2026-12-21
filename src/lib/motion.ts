export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

export const MOTION_DURATION = {
  entrance: 0.32,
  stagger: 0.05,
  connector: 0.32,
  status: 0.28,
  counter: 0.45,
  list: 0.25,
  collapse: 0.32,
  badge: 0.32,
} as const;

export const HIGHLIGHT_DURATION_MS = 1000;

export const entranceOffsetY = 8;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function tween(duration: number): {
  duration: number;
  ease: typeof EASE_OUT_EXPO;
} {
  return {
    duration,
    ease: EASE_OUT_EXPO,
  };
}

export const entranceHidden = { opacity: 0, y: entranceOffsetY };
export const entranceVisible = { opacity: 1, y: 0 };

export const statusEnter = { opacity: 0, y: 6 };
export const statusCenter = { opacity: 1, y: 0 };
export const statusExit = { opacity: 0, y: -4 };

export const listHidden = { opacity: 0 };
export const listVisible = { opacity: 1 };
