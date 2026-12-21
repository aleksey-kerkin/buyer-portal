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
import { PAYMENT_LABELS } from "@/domain/status";
import type { Order, OrderItem } from "@/domain/types";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 48;
const MARGIN_TOP = 46;
const MARGIN_BOTTOM = 56;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const NAVY = rgb(0x1d / 255, 0x35 / 255, 0x57 / 255);
const INK = rgb(0x1f / 255, 0x29 / 255, 0x37 / 255);
const MUTED = rgb(0x6b / 255, 0x72 / 255, 0x80 / 255);
const BANNER_FILL = rgb(0xfd / 255, 0xf6 / 255, 0xdc / 255);
const BANNER_BORDER = rgb(0xe5 / 255, 0xd2 / 255, 0x8a / 255);
const TABLE_HEADER = rgb(0xea / 255, 0xef / 255, 0xf5 / 255);
const ROW_RULE = rgb(0xe5 / 255, 0xe7 / 255, 0xeb / 255);
const SUPPLIER_LINE =
  "Поставщик: ООО Учебный поставщик (вымышленная организация).";
const BANNER_TEXT =
  "ВЫМЫШЛЕННЫЕ ДАННЫЕ. НЕ ДЛЯ РЕАЛЬНЫХ ПЛАТЕЖЕЙ.";
const FOOTER_TEXT =
  "Учебный документ / Вымышленные реквизиты / Не для реальных платежей";
const TRAINING_NOTE = "Учебная сумма, без НДС.";
const BANK_NOTE =
  "Банковские реквизиты не указаны: документ учебный.";

type Fonts = {
  regular: PDFFont;
  semiBold: PDFFont;
};

type Column = {
  key: "index" | "supplier" | "qty" | "price" | "total";
  title: string;
  width: number;
  align?: "left" | "right";
};

const COL_PAD = 6;

const TABLE_COLUMNS: Column[] = [
  { key: "index", title: "№", width: 28 },
  { key: "supplier", title: "Товар поставщика", width: 273.28 },
  { key: "qty", title: "Кол-во", width: 58, align: "right" },
  { key: "price", title: "Цена, руб.", width: 68, align: "right" },
  { key: "total", title: "Сумма, руб.", width: 72, align: "right" },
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

function keepUnitsTogether(text: string): string {
  return text.replace(/(\d)\s+(мм|м|шт\.)/g, "$1\u00A0$2");
}

function formatAmount(kopecks: number): string {
  return formatRubles(kopecks).replace(" ₽", "");
}

function itemCells(item: OrderItem): Record<Column["key"], string> {
  return {
    index: String(item.id),
    supplier: keepUnitsTogether(item.supplierName ?? ""),
    qty: `${item.quantity}\u00A0${item.unit}`,
    price:
      item.unitPriceKopecks === null
        ? ""
        : formatAmount(item.unitPriceKopecks),
    total:
      item.lineTotalKopecks === null
        ? ""
        : formatAmount(item.lineTotalKopecks),
  };
}

function pendingNote(item: OrderItem): string {
  return [
    `Позиция ${item.id}: ${item.clientName},`,
    `${item.quantity} ${item.unit} — ожидает подбора,`,
    "в счёт и итог не включена.",
  ].join(" ");
}

function coverageNote(order: Order): string {
  const matched = matchedItems(order).length;
  const status = PAYMENT_LABELS[order.paymentStatus];
  if (pendingItems(order).length === 0) {
    return [
      `В счёт включены все ${order.totalCount} подобранных позиций.`,
      `Статус оплаты: ${status}.`,
    ].join(" ");
  }

  return [
    `В счёт включены ${matched} из ${order.totalCount} позиций.`,
    `Статус оплаты: ${status}.`,
  ].join(" ");
}

class InvoicePainter {
  private page: PDFPage;
  private y: number;
  private readonly pages: PDFPage[] = [];

  constructor(
    private readonly document: PDFDocument,
    private readonly fonts: Fonts,
  ) {
    this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.pages.push(this.page);
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  drawInvoice(order: Order): void {
    this.drawHeader(order);
    this.drawBanner();
    this.drawParties(order);
    this.drawTable(matchedItems(order));
    this.drawTotals(order);
    this.drawNotes(order);
    this.stampFooters();
  }

  private ensureSpace(needed: number): void {
    if (this.y - needed >= MARGIN_BOTTOM) {
      return;
    }

    this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.pages.push(this.page);
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  private drawHeader(order: Order): void {
    const title = "УЧЕБНЫЙ СЧЁТ";
    const titleSize = 22;
    this.page.drawText(title, {
      x: MARGIN_X,
      y: this.y - titleSize,
      size: titleSize,
      font: this.fonts.semiBold,
      color: NAVY,
    });
    this.y -= titleSize + 8;

    const subtitle = `${order.invoice.number} / Заявка №${order.number}`;
    this.page.drawText(subtitle, {
      x: MARGIN_X,
      y: this.y - 10,
      size: 10,
      font: this.fonts.regular,
      color: INK,
    });
    this.y -= 22;
  }

  private drawBanner(): void {
    const height = 28;
    const size = 10;
    this.page.drawRectangle({
      x: MARGIN_X,
      y: this.y - height,
      width: CONTENT_WIDTH,
      height,
      color: BANNER_FILL,
      borderColor: BANNER_BORDER,
      borderWidth: 1,
    });
    this.page.drawText(BANNER_TEXT, {
      x: MARGIN_X + 12,
      y: this.y - height / 2 - size / 2 + 1,
      size,
      font: this.fonts.semiBold,
      color: NAVY,
    });
    this.y -= height + 16;
  }

  private drawParties(order: Order): void {
    const lines = [
      SUPPLIER_LINE,
      `Плательщик: ${order.payer.name}`,
      `Тестовые ИНН ${order.payer.inn} / КПП ${order.payer.kpp}`,
      `${order.payer.address} / ${order.payer.email}`,
      BANK_NOTE,
    ];

    for (const line of lines) {
      this.page.drawText(line, {
        x: MARGIN_X,
        y: this.y - 10,
        size: 10,
        font: this.fonts.regular,
        color: INK,
      });
      this.y -= 15;
    }

    this.y -= 10;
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
    const size = 9;
    const headerHeight = 24;
    this.ensureSpace(headerHeight + 8);
    this.page.drawRectangle({
      x: MARGIN_X,
      y: this.y - headerHeight,
      width: CONTENT_WIDTH,
      height: headerHeight,
      color: TABLE_HEADER,
    });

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
        y: this.y - 16,
        size,
        font: this.fonts.semiBold,
        color: NAVY,
      });
    });

    this.y -= headerHeight;
  }

  private drawTable(items: OrderItem[]): void {
    this.drawTableHeader();

    if (items.length === 0) {
      this.y -= 18;
      this.page.drawText("Подобранных позиций пока нет.", {
        x: MARGIN_X,
        y: this.y,
        size: 10,
        font: this.fonts.regular,
        color: MUTED,
      });
      this.y -= 16;
      return;
    }

    const size = 9;
    const lineGap = 3;
    const rowPadding = 10;

    for (const item of items) {
      const cells = itemCells(item);
      const wrapped = TABLE_COLUMNS.map((column) =>
        wrapText(
          cells[column.key],
          this.fonts.regular,
          size,
          column.width - COL_PAD * 2,
        ),
      );
      const lineCount = Math.max(
        ...wrapped.map((lines) => lines.length),
      );
      const rowHeight =
        lineCount * size + (lineCount - 1) * lineGap + rowPadding;

      if (this.y - rowHeight < MARGIN_BOTTOM) {
        this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        this.pages.push(this.page);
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
              8 -
              size -
              lineIndex * (size + lineGap),
            size,
            font: this.fonts.regular,
            color: INK,
          });
        });
      });

      this.y -= rowHeight;
      this.page.drawLine({
        start: { x: MARGIN_X, y: this.y },
        end: { x: MARGIN_X + CONTENT_WIDTH, y: this.y },
        thickness: 0.6,
        color: ROW_RULE,
      });
    }

    this.y -= 18;
  }

  private drawRightText(
    text: string,
    size: number,
    font: PDFFont,
    color: ReturnType<typeof rgb>,
    lineGap: number,
  ): void {
    this.ensureSpace(size + lineGap);
    const textWidth = font.widthOfTextAtSize(text, size);
    this.page.drawText(text, {
      x: MARGIN_X + CONTENT_WIDTH - textWidth,
      y: this.y - size,
      size,
      font,
      color,
    });
    this.y -= size + lineGap;
  }

  private drawTotals(order: Order): void {
    const remaining = remainingKopecks(
      order.totalKopecks,
      order.paidKopecks,
    );
    const total = formatRubles(order.totalKopecks);

    if (order.paidKopecks > 0 && remaining > 0) {
      this.drawRightText(
        `Итого по заказу: ${total} без НДС`,
        13,
        this.fonts.semiBold,
        NAVY,
        6,
      );
      this.drawRightText(
        `Оплачено: ${formatRubles(order.paidKopecks)}`,
        11,
        this.fonts.regular,
        INK,
        6,
      );
      this.drawRightText(
        `К доплате: ${formatRubles(remaining)} без НДС`,
        14,
        this.fonts.semiBold,
        NAVY,
        12,
      );
      return;
    }

    if (order.paidKopecks > 0 && remaining === 0) {
      this.drawRightText(
        `Итого: ${total} без НДС`,
        14,
        this.fonts.semiBold,
        NAVY,
        6,
      );
      this.drawRightText(
        `Оплачено: ${formatRubles(order.paidKopecks)}`,
        11,
        this.fonts.regular,
        INK,
        12,
      );
      return;
    }

    this.drawRightText(
      `Итого к оплате: ${total} без НДС`,
      14,
      this.fonts.semiBold,
      NAVY,
      12,
    );
  }

  private drawNotes(order: Order): void {
    const notes = [
      TRAINING_NOTE,
      ...pendingItems(order).map(pendingNote),
      coverageNote(order),
    ];

    for (const note of notes) {
      const lines = wrapText(
        note,
        this.fonts.regular,
        9,
        CONTENT_WIDTH,
      );
      for (const line of lines) {
        this.ensureSpace(13);
        this.page.drawText(line, {
          x: MARGIN_X,
          y: this.y - 9,
          size: 9,
          font: this.fonts.regular,
          color: MUTED,
        });
        this.y -= 13;
      }
      this.y -= 3;
    }
  }

  private stampFooters(): void {
    const pageCount = this.pages.length;
    this.pages.forEach((page, index) => {
      page.drawText(FOOTER_TEXT, {
        x: MARGIN_X,
        y: 28,
        size: 8,
        font: this.fonts.regular,
        color: MUTED,
      });
      const label =
        pageCount === 1 ? "1" : `${index + 1} / ${pageCount}`;
      const labelWidth = this.fonts.regular.widthOfTextAtSize(
        label,
        8,
      );
      page.drawText(label, {
        x: MARGIN_X + CONTENT_WIDTH - labelWidth,
        y: 28,
        size: 8,
        font: this.fonts.regular,
        color: MUTED,
      });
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
