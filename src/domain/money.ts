import type { OrderItem } from "@/domain/types";

export function formatRubles(kopecks: number): string {
  const sign = kopecks < 0 ? "-" : "";
  const absolute = Math.abs(kopecks);
  const rubles = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  const grouped = rubles
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const fraction = remainder.toString().padStart(2, "0");
  return `${sign}${grouped},${fraction} ₽`;
}

export function lineTotalKopecks(
  quantity: number,
  unitPriceKopecks: number,
): number {
  return quantity * unitPriceKopecks;
}

export function sumMatchedTotalKopecks(
  items: OrderItem[],
): number {
  return items.reduce((sum, item) => {
    if (item.status !== "matched") {
      return sum;
    }
    return sum + (item.lineTotalKopecks ?? 0);
  }, 0);
}

export function remainingKopecks(
  totalKopecks: number,
  paidKopecks: number,
): number {
  return Math.max(0, totalKopecks - paidKopecks);
}
