export type ProcessingStatus =
  | "received"
  | "matching"
  | "ready_partial"
  | "ready_complete"
  | "shipped";

export type PaymentStatus =
  | "unpaid"
  | "checking"
  | "partially_paid"
  | "paid";

export type ItemStatus = "matched" | "pending";

export type OrderItem = {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: ItemStatus;
};

export type Payer = {
  name: string;
  inn: string;
  kpp: string;
  address: string;
  email: string;
  isFictional: boolean;
  note: string;
};

export type InvoiceMeta = {
  number: string;
  filename: string;
  url: string;
  isTraining: boolean;
  note: string;
};

export type Order = {
  number: string;
  processingStatus: ProcessingStatus;
  paymentStatus: PaymentStatus;
  processedCount: number;
  totalCount: number;
  currency: "RUB";
  totalKopecks: number;
  paidKopecks: number;
  payer: Payer;
  invoice: InvoiceMeta;
  items: OrderItem[];
  processingNote: string;
};
