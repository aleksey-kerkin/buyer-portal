"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DemoBar, type DemoAction } from "@/components/demo-bar";
import { Entrance } from "@/components/entrance";
import { ItemList } from "@/components/item-list";
import { MotionProvider } from "@/components/motion-provider";
import { OrderHeader } from "@/components/order-header";
import { PayerCard } from "@/components/payer-card";
import { StatusSummary } from "@/components/status-summary";
import { SummaryInvoiceCard } from "@/components/summary-invoice-card";
import type { OrderView } from "@/domain/order-view";
import { HIGHLIGHT_DURATION_MS } from "@/lib/motion";
import { shouldApplyMountSync } from "@/lib/order-sync";
import { useChangePulse } from "@/lib/use-change-pulse";

const ORDER_NUMBER = "853933";
const ORDER_URL = `/api/orders/${ORDER_NUMBER}`;

type ApiErrorBody = {
  error?: {
    message?: string;
  };
};

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (body.error?.message) {
      return body.error.message;
    }
  } catch {
    // Fall through to the generic mutation error.
  }
  return "Не удалось выполнить действие.";
}

async function fetchOrderView(signal?: AbortSignal): Promise<OrderView> {
  const response = await fetch(ORDER_URL, { cache: "no-store", signal });
  if (!response.ok) {
    throw new Error("load-failed");
  }
  return (await response.json()) as OrderView;
}

export function BuyerPortal({
  initialOrder,
}: {
  initialOrder: OrderView | null;
}) {
  const [view, setView] = useState<OrderView | null>(initialOrder);
  const [loading, setLoading] = useState(initialOrder === null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const item10 = view?.order.items.find((item) => item.id === 10);
  const highlightTotal = useChangePulse(
    view ? String(view.summary.totalKopecks) : null,
    HIGHLIGHT_DURATION_MS,
  );
  const highlightItem10 = useChangePulse(
    item10
      ? `${item10.status}:${item10.unitPriceKopecks}:${item10.lineTotalKopecks}`
      : null,
    HIGHLIGHT_DURATION_MS,
  );
  const fadeGuidance = useChangePulse(
    view
      ? `${view.status.processing.code}:${view.status.payment.code}`
      : null,
    560,
  );
  const syncGenerationRef = useRef(0);
  const mountAbortRef = useRef<AbortController | null>(null);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const nextView = await fetchOrderView();
      setView(nextView);
    } catch {
      setView(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const startedGeneration = syncGenerationRef.current;
    const controller = new AbortController();
    mountAbortRef.current = controller;

    void (async () => {
      try {
        const nextView = await fetchOrderView(controller.signal);
        if (
          !shouldApplyMountSync(
            startedGeneration,
            syncGenerationRef.current,
          )
        ) {
          return;
        }
        setView(nextView);
        setLoadError(false);
        setLoading(false);
      } catch {
        if (controller.signal.aborted) {
          return;
        }
        if (
          !shouldApplyMountSync(
            startedGeneration,
            syncGenerationRef.current,
          )
        ) {
          return;
        }
        if (!initialOrder) {
          setView(null);
          setLoadError(true);
          setLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [initialOrder]);

  const reloadAfterMutation = useCallback(async () => {
    const nextView = await fetchOrderView();
    setView(nextView);
  }, []);

  const handleAction = useCallback(
    async (action: DemoAction): Promise<boolean> => {
      syncGenerationRef.current += 1;
      mountAbortRef.current?.abort();
      setBusy(true);
      setActionError(null);
      try {
        let response: Response;
        if (action.type === "reset") {
          response = await fetch(`${ORDER_URL}/reset`, { method: "POST" });
        } else if (action.type === "preset") {
          response = await fetch(ORDER_URL, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "set_lifecycle",
              preset: action.preset,
            }),
          });
        } else {
          response = await fetch(ORDER_URL, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: action.type }),
          });
        }

        if (!response.ok) {
          setActionError(await readErrorMessage(response));
          return false;
        }

        await reloadAfterMutation();
        return true;
      } catch {
        setActionError("Не удалось выполнить действие.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [reloadAfterMutation],
  );

  if (loading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-6xl items-center px-4 py-16">
        <p className="text-base text-muted">Загружаем заказ…</p>
      </main>
    );
  }

  if (loadError || !view) {
    return (
      <main className="mx-auto flex min-h-screen max-w-6xl flex-col items-start justify-center gap-4 px-4 py-16">
        <p className="text-base text-ink">Не удалось загрузить заказ.</p>
        <button
          type="button"
          className="inline-flex min-h-11 items-center bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
          onClick={() => void loadOrder()}
        >
          Повторить
        </button>
      </main>
    );
  }

  return (
    <MotionProvider>
      <div className="min-h-screen bg-canvas">
        <DemoBar
          busy={busy}
          error={actionError}
          processingStatus={view.order.processingStatus}
          paymentStatus={view.order.paymentStatus}
          processingLabel={view.status.processing.label}
          onAction={handleAction}
        />
        <main className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:py-4">
          <Entrance index={0}>
            <OrderHeader
              orderNumber={view.order.number}
              payerName={view.order.payer.name}
              status={view.status}
              summary={view.summary}
            />
          </Entrance>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <div className="order-2 lg:order-1">
              <Entrance index={1}>
                <StatusSummary
                  status={view.status}
                  timeline={view.timeline}
                  fadeGuidance={fadeGuidance}
                />
              </Entrance>
            </div>

            <aside className="order-1 flex flex-col gap-3 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:order-2">
              <Entrance index={2}>
                <SummaryInvoiceCard
                  orderNumber={view.order.number}
                  summary={view.summary}
                  payment={view.status.payment}
                  paymentNote={view.status.paymentNote}
                  invoice={view.order.invoice}
                  highlightTotal={highlightTotal}
                />
              </Entrance>
              <div className="hidden lg:block">
                <PayerCard payer={view.order.payer} />
              </div>
            </aside>

            <div className="order-3 lg:col-start-1">
              <Entrance index={3}>
                <ItemList
                  items={view.order.items}
                  summary={view.summary}
                  highlightItemId={highlightItem10 ? 10 : null}
                />
              </Entrance>
            </div>

            <div className="order-4 lg:hidden">
              <PayerCard payer={view.order.payer} />
            </div>
          </div>
        </main>
      </div>
    </MotionProvider>
  );
}
