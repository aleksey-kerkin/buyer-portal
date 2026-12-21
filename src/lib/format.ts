export { formatRubles } from "@/domain/money";

function russianPluralForm(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const absolute = Math.abs(count);
  const mod100 = absolute % 100;
  const mod10 = absolute % 10;

  if (mod100 >= 11 && mod100 <= 14) {
    return many;
  }
  if (mod10 === 1) {
    return one;
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return few;
  }
  return many;
}

export function matchedItemsLabel(matchedCount: number): string {
  if (matchedCount <= 0) {
    return "Предварительный итог: позиции ещё не подобраны";
  }

  const phrase = russianPluralForm(
    matchedCount,
    "подобранной позиции",
    "подобранным позициям",
    "подобранным позициям",
  );

  return `Предварительный итог по ${matchedCount} ${phrase}`;
}

export function remainingItemsNote(pendingCount: number): string | null {
  if (pendingCount <= 0) {
    return null;
  }
  if (pendingCount === 1) {
    return "Сумма изменится после подбора оставшейся позиции.";
  }
  return "Сумма изменится после подбора оставшихся позиций.";
}

export const FINAL_TOTAL_LABEL = "Итоговая сумма по всем позициям";
