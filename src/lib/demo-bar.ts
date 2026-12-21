import type { PaymentStatus, ProcessingStatus } from "@/domain/types";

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
    hasAvailableInvoice(processingStatus) &&
    (paymentStatus === "unpaid" || paymentStatus === "partially_paid")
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
