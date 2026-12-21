"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatRubles } from "@/lib/format";
import {
  EASE_OUT_EXPO,
  MOTION_DURATION,
  prefersReducedMotion,
} from "@/lib/motion";

type AnimatedTotalProps = {
  kopecks: number;
  className?: string;
};

export function AnimatedTotal({ kopecks, className }: AnimatedTotalProps) {
  const reducedMotion = Boolean(useReducedMotion()) || prefersReducedMotion();
  const [displayKopecks, setDisplayKopecks] = useState(kopecks);
  const displayRef = useRef(kopecks);

  useEffect(() => {
    displayRef.current = displayKopecks;
  }, [displayKopecks]);

  useEffect(() => {
    if (reducedMotion || displayRef.current === kopecks) {
      displayRef.current = kopecks;
      setDisplayKopecks(kopecks);
      return;
    }

    const controls = animate(displayRef.current, kopecks, {
      duration: MOTION_DURATION.counter,
      ease: EASE_OUT_EXPO,
      onUpdate: (value) => {
        const next = Math.round(value);
        displayRef.current = next;
        setDisplayKopecks(next);
      },
    });

    return () => {
      controls.stop();
    };
  }, [kopecks, reducedMotion]);

  return (
    <p className={className} data-testid="order-total">
      {formatRubles(displayKopecks)}
    </p>
  );
}
