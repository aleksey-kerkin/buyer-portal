"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import {
  MOTION_DURATION,
  entranceHidden,
  entranceVisible,
  tween,
} from "@/lib/motion";

type EntranceProps = {
  children: ReactNode;
  index: number;
  className?: string;
};

export function Entrance({ children, index, className }: EntranceProps) {
  const reducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keep SSR and the first client paint layout-stable and fully visible.
  if (!mounted || reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={entranceHidden}
      animate={entranceVisible}
      transition={{
        ...tween(MOTION_DURATION.entrance),
        delay: index * MOTION_DURATION.stagger,
      }}
    >
      {children}
    </motion.div>
  );
}
