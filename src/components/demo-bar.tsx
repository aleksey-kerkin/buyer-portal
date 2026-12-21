"use client";

import { useState } from "react";
import { PROCESSING_LABELS } from "@/domain/status";
import type { ProcessingStatus } from "@/domain/types";

export type DemoAction =
  | { type: "preset"; preset: ProcessingStatus }
  | { type: "complete_pending_item" }
  | { type: "mark_paid" }
  | { type: "mark_payment_checking" }
  | { type: "reset" };

type DemoBarProps = {
  busy: boolean;
  error: string | null;
  onAction: (action: DemoAction) => void;
};

const PRESETS: ProcessingStatus[] = [
  "received",
  "matching",
  "ready_partial",
  "ready_complete",
  "shipped",
];

const buttonClass =
  "inline-flex min-h-11 items-center justify-center border border-border bg-card px-3 text-sm font-medium text-ink hover:border-accent disabled:cursor-not-allowed disabled:opacity-60";

export function DemoBar({ busy, error, onAction }: DemoBarProps) {
  const [open, setOpen] = useState(true);

  return (
    <section className="border-b border-border bg-canvas">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">Демо-режим для проверки</h2>
        <button
          type="button"
          className="inline-flex min-h-11 items-center border border-border px-3 text-sm text-ink hover:border-accent"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Свернуть" : "Развернуть"}
        </button>
      </div>

      {open ? (
        <div className="mx-auto max-w-5xl px-4 pb-4">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={buttonClass}
                disabled={busy}
                onClick={() => onAction({ type: "preset", preset })}
              >
                {PROCESSING_LABELS[preset]}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={`${buttonClass} border-accent text-accent`}
              disabled={busy}
              onClick={() => onAction({ type: "complete_pending_item" })}
            >
              Завершить подбор №10
            </button>
            <button
              type="button"
              className={`${buttonClass} border-accent text-accent`}
              disabled={busy}
              onClick={() => onAction({ type: "mark_paid" })}
            >
              Отметить оплату
            </button>
            <button
              type="button"
              className={buttonClass}
              disabled={busy}
              onClick={() => onAction({ type: "mark_payment_checking" })}
            >
              Проверяем оплату
            </button>
            <button
              type="button"
              className={buttonClass}
              disabled={busy}
              onClick={() => onAction({ type: "reset" })}
            >
              Сбросить к исходным данным
            </button>
          </div>
          {error ? (
            <p className="mt-3 text-sm text-ochre" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
