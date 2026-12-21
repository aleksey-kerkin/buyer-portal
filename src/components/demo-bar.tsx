"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { SlidersIcon } from "@/components/icons";
import { PROCESSING_LABELS } from "@/domain/status";
import type { ProcessingStatus } from "@/domain/types";
import { shouldAutoCollapseDemoBar } from "@/lib/demo-bar";
import { MOTION_DURATION, tween } from "@/lib/motion";

export type DemoAction =
  | { type: "preset"; preset: ProcessingStatus }
  | { type: "complete_pending_item" }
  | { type: "mark_paid" }
  | { type: "mark_payment_checking" }
  | { type: "reset" };

type DemoBarProps = {
  busy: boolean;
  error: string | null;
  processingStatus: ProcessingStatus;
  processingLabel: string;
  onAction: (action: DemoAction) => Promise<boolean>;
};

const PRESETS: ProcessingStatus[] = [
  "received",
  "matching",
  "ready_partial",
  "ready_complete",
  "shipped",
];

const actionClass =
  "inline-flex min-h-8 items-center justify-center border border-border bg-card px-2 text-xs font-medium text-ink transition-colors duration-150 ease-out hover:border-accent disabled:cursor-not-allowed disabled:opacity-60";

export function DemoBar({
  busy,
  error,
  processingStatus,
  processingLabel,
  onAction,
}: DemoBarProps) {
  // undefined = CSS default: collapsed below 1024px, open on desktop.
  const [userOpen, setUserOpen] = useState<boolean | undefined>(undefined);
  const [desktop, setDesktop] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const expanded = userOpen ?? desktop;

  const collapsedTitleClass =
    userOpen === true
      ? "hidden"
      : userOpen === false
        ? "inline"
        : "inline lg:hidden";
  const openTitleClass =
    userOpen === true
      ? "inline"
      : userOpen === false
        ? "hidden"
        : "hidden lg:inline";
  const expandButtonClass =
    userOpen === true
      ? "hidden"
      : userOpen === false
        ? "inline-flex"
        : "inline-flex lg:hidden";
  const collapseButtonClass =
    userOpen === true
      ? "inline-flex"
      : userOpen === false
        ? "hidden"
        : "hidden lg:inline-flex";
  const panelOpen =
    userOpen === undefined ? undefined : userOpen ? "true" : "false";

  async function runAction(action: DemoAction) {
    const succeeded = await onAction(action);
    if (
      shouldAutoCollapseDemoBar({
        isDesktop: desktop,
        actionType: action.type,
        succeeded,
      })
    ) {
      setUserOpen(false);
    }
  }

  return (
    <section className="border-b border-border bg-demo">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <SlidersIcon className="h-4 w-4 text-muted" />
          <h2 className="text-xs font-semibold leading-snug tracking-wide text-ink">
            <span className={collapsedTitleClass}>
              Демо-режим · {processingLabel} · Развернуть
            </span>
            <span className={openTitleClass}>Демо-режим для проверки</span>
          </h2>
        </div>
        <button
          type="button"
          className={`${expandButtonClass} min-h-8 items-center border border-border bg-card px-2 text-xs text-ink transition-colors duration-150 ease-out hover:border-accent`}
          aria-expanded={false}
          onClick={() => setUserOpen(true)}
        >
          Развернуть
        </button>
        <button
          type="button"
          className={`${collapseButtonClass} min-h-8 items-center border border-border bg-card px-2 text-xs text-ink transition-colors duration-150 ease-out hover:border-accent`}
          aria-expanded={true}
          onClick={() => setUserOpen(false)}
        >
          Свернуть
        </button>
      </div>

      <div
        className="demo-collapse mx-auto max-w-6xl"
        data-open={panelOpen}
        inert={!expanded}
      >
        <div className="demo-collapse-inner">
          <div className="flex flex-col gap-2 px-4 pb-2 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <p className="mb-1 text-[11px] font-medium tracking-wide text-muted">
                Этапы
              </p>
              <div
                className="flex flex-wrap border border-border bg-card"
                role="group"
                aria-label="Этапы"
              >
                {PRESETS.map((preset) => {
                  const active = preset === processingStatus;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={busy}
                      aria-pressed={active}
                      onClick={() => void runAction({ type: "preset", preset })}
                      className={`relative min-h-8 border-r border-border px-2 text-xs font-medium last:border-r-0 disabled:cursor-not-allowed disabled:opacity-60 ${
                        active
                          ? "text-white"
                          : "bg-card text-ink hover:bg-canvas"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="demo-stage-pill"
                          className="absolute inset-0 bg-accent"
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : tween(MOTION_DURATION.list)
                          }
                        />
                      ) : null}
                      <span className="relative z-10">
                        {PROCESSING_LABELS[preset]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1 text-[11px] font-medium tracking-wide text-muted">
                Действия API
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className={actionClass}
                  disabled={busy}
                  onClick={() =>
                    void runAction({ type: "complete_pending_item" })
                  }
                >
                  Завершить подбор №10
                </button>
                <button
                  type="button"
                  className={actionClass}
                  disabled={busy}
                  onClick={() =>
                    void runAction({ type: "mark_payment_checking" })
                  }
                >
                  Проверяем оплату
                </button>
                <button
                  type="button"
                  className={actionClass}
                  disabled={busy}
                  onClick={() => void runAction({ type: "mark_paid" })}
                >
                  Отметить оплату
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-8 items-center px-1.5 text-xs text-muted underline-offset-2 transition-colors duration-150 ease-out hover:text-ink hover:underline disabled:opacity-60"
                  disabled={busy}
                  aria-label="Сбросить к исходным данным"
                  onClick={() => void runAction({ type: "reset" })}
                >
                  Сбросить
                </button>
              </div>
            </div>

            {error ? (
              <p className="text-xs text-ochre lg:basis-full" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
