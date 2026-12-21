export { formatRubles } from "@/domain/money";

export function matchedItemsLabel(matchedCount: number): string {
  return `Предварительный итог по ${matchedCount} подобранным позициям`;
}
