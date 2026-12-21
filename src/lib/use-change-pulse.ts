"use client";

import { useEffect, useRef, useState } from "react";

export function useChangePulse(
  value: string | null,
  durationMs: number,
): boolean {
  const [active, setActive] = useState(false);
  const previous = useRef<string | null>(null);
  const primed = useRef(false);

  useEffect(() => {
    if (value === null) {
      return;
    }

    if (!primed.current) {
      primed.current = true;
      previous.current = value;
      return;
    }

    if (previous.current === value) {
      return;
    }

    previous.current = value;
    setActive(true);
    const timeoutId = window.setTimeout(() => {
      setActive(false);
    }, durationMs);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [durationMs, value]);

  return active;
}
