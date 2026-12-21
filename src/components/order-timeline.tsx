import { CheckIcon } from "@/components/icons";
import type { TimelineStep } from "@/domain/order-view";

const STATE_LABEL: Record<TimelineStep["state"], string> = {
  complete: "Пройден",
  current: "Текущий этап",
  upcoming: "Впереди",
};

type OrderTimelineProps = {
  steps: TimelineStep[];
};

export function OrderTimeline({ steps }: OrderTimelineProps) {
  return (
    <ol
      className="flex flex-col gap-0 md:flex-row md:items-stretch"
      aria-label="Этапы обработки заказа"
    >
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const markerClass =
          step.state === "complete"
            ? "border-pine bg-pine text-white"
            : step.state === "current"
              ? "border-accent bg-accent text-white"
              : "border-border bg-card text-muted";
        const labelClass =
          step.state === "upcoming" ? "text-muted" : "text-ink";

        return (
          <li
            key={step.code}
            className="relative flex min-w-0 flex-1 gap-3 md:flex-col md:gap-1.5"
          >
            <div className="flex flex-col items-center md:w-full md:flex-row">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center border text-[11px] font-medium transition-colors duration-200 ease-out ${markerClass}`}
                aria-hidden="true"
              >
                {step.state === "complete" ? (
                  <CheckIcon className="h-3.5 w-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              {!isLast ? (
                <span
                  className={`mt-1 w-px flex-1 transition-colors duration-200 ease-out md:mt-0 md:h-px md:w-auto md:flex-1 ${
                    step.state === "complete" ? "bg-pine" : "bg-border"
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <span className="hidden md:block md:flex-1" aria-hidden="true" />
              )}
            </div>
            <div className={`min-w-0 pb-3 md:pb-0 md:pr-2 ${isLast ? "pb-0" : ""}`}>
              <p
                className={`text-xs font-medium leading-snug transition-colors duration-200 ease-out ${labelClass}`}
              >
                {step.label}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {STATE_LABEL[step.state]}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
