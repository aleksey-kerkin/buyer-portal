import type { PaymentStatus, ProcessingStatus } from "@/domain/types";

export type DemoActionType =
  | "preset"
  | "complete_pending_item"
  | "mark_paid"
  | "mark_payment_checking"
  | "reset";

const API_DEMO_ACTIONS = new Set<DemoActionType>([
  "complete_pending_item",
  "mark_payment_checking",
  "mark_paid",
  "reset",
]);

export function isApiDemoAction(actionType: string): boolean {
  return API_DEMO_ACTIONS.has(actionType as DemoActionType);
}

export function shouldAutoCollapseDemoBar(input: {
  isDesktop: boolean;
  actionType: string;
  succeeded: boolean;
}): boolean {
  return (
    !input.isDesktop &&
    input.succeeded &&
    isApiDemoAction(input.actionType)
  );
}

export function canCompletePendingItem(
  processingStatus: ProcessingStatus,
): boolean {
  return processingStatus === "ready_partial";
}

function hasAvailableInvoice(
  processingStatus: ProcessingStatus,
): boolean {
  return (
    processingStatus !== "received" && processingStatus !== "matching"
  );
}

export function canMarkPaymentChecking(
  paymentStatus: PaymentStatus,
  processingStatus: ProcessingStatus,
): boolean {
  return (
    hasAvailableInvoice(processingStatus) && paymentStatus === "unpaid"
  );
}

export function canMarkPaid(
  paymentStatus: PaymentStatus,
  processingStatus: ProcessingStatus,
): boolean {
  return (
    hasAvailableInvoice(processingStatus) && paymentStatus !== "paid"
  );
}
