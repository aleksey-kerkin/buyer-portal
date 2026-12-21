import { readFileSync } from "node:fs";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { formatRubles, remainingKopecks } from "@/domain/money";
import type { Order, OrderItem } from "@/domain/types";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 36;
const MARGIN_TOP = 40;
const MARGIN_BOTTOM = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const INK = rgb(0x16 / 255, 0x18 / 255, 0x1d / 255);
const MUTED = rgb(0x52 / 255, 0x58 / 255, 0x66 / 255);
const RULE = rgb(0xe4 / 255, 0xe2 / 255, 0xda / 255);
const DISCLAIMER = "Учебный счёт. Не для реальных платежей.";

type Fonts = {
  regular: PDFFont;
  semiBold: PDFFont;
};

type Column = {
  key: string;
  title: string;
  width: number;
  align?: "left" | "right";
};

const COL_PAD = 4;

const TABLE_COLUMNS: Column[] = [
  { key: "index", title: "№", width: 18 },
  { key: "client", title: "Покупатель", width: 96 },
  { key: "supplier", title: "Поставщик", width: 112 },
  { key: "sku", title: "Артикул", width: 48 },
  { key: "qty", title: "Кол-во", width: 38, align: "right" },
  { key: "price", title: "Цена", width: 58, align: "right" },
  { key: "total", title: "Сумма", width: 62, align: "right" },
  { key: "eta", title: "Срок", width: 91 },
];

function loadFontBytes(filename: string): Uint8Array {
  return readFileSync(join(process.cwd(), "src/fonts", filename));
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const words = text.split(/[ \t\n\r]+/).filter(Boolean);
  if (words.length === 0) {
    return [""];
  }

  const lines: string[] = [];
  let current = "";

  const pushChunkedWord = (word: string): void => {
    let chunk = "";
    for (const char of word) {
      const next = `${chunk}${char}`;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        chunk = next;
        continue;
      }
      if (chunk) {
        lines.push(chunk);
      }
      chunk = char;
    }
    current = chunk;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) {
      lines.push(current);
      current = "";
    }
    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word;
      continue;
    }
    pushChunkedWord(word);
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

function matchedItems(order: Order): OrderItem[] {
  return order.items.filter((item) => item.status === "matched");
}

function pendingItems(order: Order): OrderItem[] {
  return order.items.filter((item) => item.status === "pending");
}

export function invoiceSurchargeLines(order: Order): string[] {
  const remaining = remainingKopecks(
    order.totalKopecks,
    order.paidKopecks ?? 0,
  );
  if ((order.paidKopecks ?? 0) > 0 && remaining > 0) {
    return [
      `Оплачено: ${formatRubles(order.paidKopecks)}`,
      `К доплате: ${formatRubles(remaining)} без НДС`,
    ];
  }
  return [];
}

function pendingNote(order: Order): string | null {
  const pending = pendingItems(order);
  if (pending.length === 0) {
    return null;
  }

  const names = pending
    .map((item) => `«${item.clientName}»`)
    .join(", ");
  const subject =
    pending.length === 1
      ? `Позиция ${names} ещё в подборе.`
      : `Позиции ${names} ещё в подборе.`;

  return [
    "Счёт включает только подобранные позиции.",
    subject,
    "Итог изменится после завершения подбора.",
  ].join(" ");
}

function keepUnitsTogether(text: string): string {
  return text.replace(/(\d)\s+(мм|м|шт\.)/g, "$1\u00A0$2");
}

function itemCells(item: OrderItem): Record<string, string> {
  return {
    index: String(item.id),
    client: keepUnitsTogether(item.clientName),
    supplier: keepUnitsTogether(item.supplierName ?? ""),
    sku: item.supplierSku ?? "",
    qty: `${item.quantity}\u00A0${item.unit}`,
    price:
      item.unitPriceKopecks === null
        ? ""
        : formatRubles(item.unitPriceKopecks),
    total:
      item.lineTotalKopecks === null
        ? ""
        : formatRubles(item.lineTotalKopecks),
    eta: item.shippingEta ?? "",
  };
}

class InvoicePainter {
  private page: PDFPage;
  private y: number;

  constructor(
    private readonly document: PDFDocument,
    private readonly fonts: Fonts,
  ) {
    this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  drawInvoice(order: Order): void {
    this.drawHeader(order);
    this.drawPayer(order);
    this.drawTable(matchedItems(order));
    this.drawTotal(order);
    this.drawPendingNote(order);
    this.drawFooter();
  }

  private ensureSpace(needed: number): void {
    if (this.y - needed >= MARGIN_BOTTOM) {
      return;
    }

    this.drawFooter();
    this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  private drawText(
    text: string,
    options: {
      x?: number;
      size: number;
      font?: PDFFont;
      color?: ReturnType<typeof rgb>;
      maxWidth?: number;
      lineGap?: number;
    },
  ): void {
    const font = options.font ?? this.fonts.regular;
    const x = options.x ?? MARGIN_X;
    const maxWidth = options.maxWidth ?? CONTENT_WIDTH;
    const lineGap = options.lineGap ?? 3;
    const lines = wrapText(text, font, options.size, maxWidth);

    for (const line of lines) {
      this.ensureSpace(options.size + lineGap);
      this.page.drawText(line, {
        x,
        y: this.y - options.size,
        size: options.size,
        font,
        color: options.color ?? INK,
      });
      this.y -= options.size + lineGap;
    }
  }

  private drawHeader(order: Order): void {
    this.drawText("Учебный счёт", {
      size: 18,
      font: this.fonts.semiBold,
      lineGap: 8,
    });
    this.drawText(`Счёт № ${order.invoice.number}`, {
      size: 11,
      font: this.fonts.semiBold,
    });
    this.drawText(`Заказ № ${order.number}`, { size: 11 });
    this.drawText(DISCLAIMER, {
      size: 9,
      color: MUTED,
      lineGap: 10,
    });
  }

  private drawPayer(order: Order): void {
    this.drawText("Плательщик", {
      size: 11,
      font: this.fonts.semiBold,
      lineGap: 6,
    });
    this.drawText(order.payer.name, { size: 10 });
    this.drawText(`ИНН ${order.payer.inn}`, { size: 10 });
    this.drawText(`КПП ${order.payer.kpp}`, { size: 10 });
    this.drawText(order.payer.address, { size: 10 });
    this.drawText(order.payer.email, { size: 10, lineGap: 12 });
  }

  private columnX(index: number): number {
    return (
      MARGIN_X +
      TABLE_COLUMNS.slice(0, index).reduce(
        (sum, column) => sum + column.width,
        0,
      )
    );
  }

  private drawTableHeader(): void {
    const size = 7;
    const headerHeight = 16;
    this.ensureSpace(headerHeight + 8);
    this.page.drawLine({
      start: { x: MARGIN_X, y: this.y },
      end: { x: MARGIN_X + CONTENT_WIDTH, y: this.y },
      thickness: 0.6,
      color: RULE,
    });
    this.y -= 4;

    TABLE_COLUMNS.forEach((column, index) => {
      const x = this.columnX(index);
      const textWidth = this.fonts.semiBold.widthOfTextAtSize(
        column.title,
        size,
      );
      const textX =
        column.align === "right"
          ? x + column.width - COL_PAD - textWidth
          : x + COL_PAD;
      this.page.drawText(column.title, {
        x: textX,
        y: this.y - size,
        size,
        font: this.fonts.semiBold,
        color: MUTED,
      });
    });

    this.y -= headerHeight;
    this.page.drawLine({
      start: { x: MARGIN_X, y: this.y + 4 },
      end: { x: MARGIN_X + CONTENT_WIDTH, y: this.y + 4 },
      thickness: 0.6,
      color: RULE,
    });
  }

  private drawTable(items: OrderItem[]): void {
    this.drawText("Подобранные позиции", {
      size: 11,
      font: this.fonts.semiBold,
      lineGap: 8,
    });
    this.drawTableHeader();

    if (items.length === 0) {
      this.drawText("Подобранных позиций пока нет.", {
        size: 9,
        color: MUTED,
        lineGap: 10,
      });
      return;
    }

    const size = 7;
    const lineGap = 2;
    const rowPadding = 5;

    for (const item of items) {
      const cells = itemCells(item);
      const wrapped = TABLE_COLUMNS.map((column) =>
        wrapText(
          cells[column.key] ?? "",
          this.fonts.regular,
          size,
          column.width - COL_PAD * 2,
        ),
      );
      const lineCount = Math.max(
        ...wrapped.map((lines) => lines.length),
      );
      const rowHeight = lineCount * (size + lineGap) + rowPadding;

      if (this.y - rowHeight < MARGIN_BOTTOM) {
        this.drawFooter();
        this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        this.y = PAGE_HEIGHT - MARGIN_TOP;
        this.drawTableHeader();
      }

      wrapped.forEach((lines, columnIndex) => {
        const column = TABLE_COLUMNS[columnIndex];
        if (!column) {
          return;
        }
        const x = this.columnX(columnIndex);
        lines.forEach((line, lineIndex) => {
          const textWidth = this.fonts.regular.widthOfTextAtSize(
            line,
            size,
          );
          const textX =
            column.align === "right"
              ? x + column.width - COL_PAD - textWidth
              : x + COL_PAD;
          this.page.drawText(line, {
            x: textX,
            y:
              this.y -
              size -
              lineIndex * (size + lineGap),
            size,
            font: this.fonts.regular,
            color: INK,
          });
        });
      });

      this.y -= rowHeight;
    }

    this.y -= 8;
  }

  private drawTotal(order: Order): void {
    this.ensureSpace(28);
    this.page.drawLine({
      start: { x: MARGIN_X, y: this.y },
      end: { x: MARGIN_X + CONTENT_WIDTH, y: this.y },
      thickness: 0.6,
      color: RULE,
    });
    this.y -= 14;
    this.drawText(
      `Итого: ${formatRubles(order.totalKopecks)} без НДС`,
      {
        size: 12,
        font: this.fonts.semiBold,
        lineGap: 10,
      },
    );
    for (const line of invoiceSurchargeLines(order)) {
      this.drawText(line, {
        size: 10,
        font: this.fonts.semiBold,
        lineGap: 4,
      });
    }
  }

  private drawPendingNote(order: Order): void {
    const note = pendingNote(order);
    if (!note) {
      return;
    }

    this.drawText(note, {
      size: 9,
      color: MUTED,
      lineGap: 8,
    });
  }

  private drawFooter(): void {
    this.page.drawText(DISCLAIMER, {
      x: MARGIN_X,
      y: 24,
      size: 8,
      font: this.fonts.regular,
      color: MUTED,
    });
  }
}

export async function buildInvoicePdf(
  order: Order,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);

  const regular = await document.embedFont(
    loadFontBytes("IBMPlexSans-Regular.ttf"),
    { subset: true },
  );
  const semiBold = await document.embedFont(
    loadFontBytes("IBMPlexSans-SemiBold.ttf"),
    { subset: true },
  );

  const painter = new InvoicePainter(document, {
    regular,
    semiBold,
  });
  painter.drawInvoice(order);

  return document.save();
}
