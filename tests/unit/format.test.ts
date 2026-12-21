import { describe, expect, it } from "vitest";
import {
  FINAL_TOTAL_LABEL,
  matchedItemsLabel,
  remainingItemsNote,
} from "@/lib/format";

describe("order total copy", () => {
  it("keeps the seed preliminary label and remaining-item sentence", () => {
    expect(matchedItemsLabel(9)).toBe(
      "Предварительный итог по 9 подобранным позициям",
    );
    expect(remainingItemsNote(1)).toBe(
      "Сумма изменится после подбора оставшейся позиции.",
    );
  });

  it("uses the singular dative form for one matched item", () => {
    expect(matchedItemsLabel(1)).toBe(
      "Предварительный итог по 1 подобранной позиции",
    );
  });

  it("uses the dative plural form for two to four matched items", () => {
    expect(matchedItemsLabel(2)).toBe(
      "Предварительный итог по 2 подобранным позициям",
    );
    expect(matchedItemsLabel(4)).toBe(
      "Предварительный итог по 4 подобранным позициям",
    );
  });

  it("does not invent a matched total when nothing is matched yet", () => {
    expect(matchedItemsLabel(0)).toBe(
      "Предварительный итог: позиции ещё не подобраны",
    );
  });

  it("uses a plural remaining-item sentence when more than one item is pending", () => {
    expect(remainingItemsNote(10)).toBe(
      "Сумма изменится после подбора оставшихся позиций.",
    );
  });

  it("omits the remaining-item sentence and uses the final label when nothing is pending", () => {
    expect(remainingItemsNote(0)).toBeNull();
    expect(FINAL_TOTAL_LABEL).toBe("Итоговая сумма по всем позициям");
  });
});
