import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function extractPdfText(bytes: Uint8Array): string {
  const directory = mkdtempSync(join(tmpdir(), "invoice-pdf-"));
  const pdfPath = join(directory, "invoice.pdf");
  writeFileSync(pdfPath, bytes);
  return execFileSync("pdftotext", ["-layout", pdfPath, "-"], {
    encoding: "utf8",
  });
}

export function normalizePdfText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
