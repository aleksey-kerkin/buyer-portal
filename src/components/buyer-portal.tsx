"use client";

import { useCallback, useEffect, useState } from "react";
import { DemoBar, type DemoAction } from "@/components/demo-bar";
import { InvoicePanel } from "@/components/invoice-panel";
import { ItemList } from "@/components/item-list";
import { OrderTotal } from "@/components/order-total";
import { PayerCard } from "@/components/payer-card";
import { PaymentPanel } from "@/components/payment-panel";
import { StatusSummary } from "@/components/status-summary";
import type { OrderView } from "@/domain/order-view";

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

async function fetchOrderView(): Promise<OrderView> {
  const response = await fetch(ORDER_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("load-failed");
  }
  return (await response.json()) as OrderView;
}

export function BuyerPortal() {
  const [view, setView] = useState<OrderView | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
    void loadOrder();
  }, [loadOrder]);

  const reloadAfterMutation = useCallback(async () => {
    const nextView = await fetchOrderView();
    setView(nextView);
  }, []);

  const handleAction = useCallback(
    async (action: DemoAction) => {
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
          return;
        }

        await reloadAfterMutation();
      } catch {
        setActionError("Не удалось выполнить действие.");
      } finally {
        setBusy(false);
      }
    },
    [reloadAfterMutation],
  );

  if (loading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-5xl items-center px-4 py-16">
        <p className="text-base text-muted">Загружаем заказ…</p>
      </main>
    );
  }

  if (loadError || !view) {
    return (
      <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-start justify-center gap-4 px-4 py-16">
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
    <div className="min-h-screen bg-canvas">
      <DemoBar busy={busy} error={actionError} onAction={(action) => void handleAction(action)} />
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:gap-5 sm:py-8">
        <header className="border border-border bg-card px-4 py-5 sm:px-6">
          <p className="text-sm text-muted">Заказ</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Кабинет покупателя
          </h1>
          <p className="mt-2 font-mono text-lg text-ink">{view.order.number}</p>
        </header>

        <StatusSummary status={view.status} timeline={view.timeline} />
        <PaymentPanel
          payment={view.status.payment}
          paymentNote={view.status.paymentNote}
        />
        <ItemList items={view.order.items} summary={view.summary} />
        <OrderTotal summary={view.summary} />
        <InvoicePanel
          orderNumber={view.order.number}
          invoice={view.order.invoice}
        />
        <PayerCard payer={view.order.payer} />
      </main>
    </div>
  );
}
