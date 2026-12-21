import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const OUT = "/tmp/buyer-portal-shots";
mkdirSync(OUT, { recursive: true });

const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 375, height: 812 },
];

const seedNeedles = [
  "Кабинет покупателя",
  "853933",
  "Демо-режим для проверки",
  "Подобрано частично",
  "Не оплачен",
  "Подобрано 9 из 10 позиций",
  "Все (10)",
  "Подобрано (9)",
  "В подборе (1)",
  "Подбираем у поставщика",
  "Цена и срок уточняются",
  "Предварительный итог по 9 подобранным позициям",
  "131 786,00 ₽",
  "без НДС",
  "Скачать счёт PDF",
  "Открыть PDF",
  "ООО Учебный покупатель",
  "Тройник DN160/110 45°",
  "DEMO-001",
];

function fail(message) {
  throw new Error(message);
}

async function reset(page) {
  const response = await page.request.post(`${BASE}/api/orders/853933/reset`);
  if (!response.ok()) {
    fail(`reset failed: ${response.status()}`);
  }
}

async function assertNoOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (metrics.scrollWidth > metrics.clientWidth + 1) {
    fail(
      `${label} horizontal overflow: scrollWidth=${metrics.scrollWidth} clientWidth=${metrics.clientWidth}`,
    );
  }
  return metrics;
}

async function assertNeedles(page, needles, label) {
  const text = await page.locator("body").innerText();
  for (const needle of needles) {
    if (!text.includes(needle)) {
      fail(`${label} missing copy: ${needle}`);
    }
  }
  if (/(^|[^\d,])0 ₽/.test(text) || /(^|[^\d])0,00 ₽/.test(text)) {
    fail(`${label} rendered a zero price`);
  }
}

const browser = await chromium.launch({ headless: true });
const results = [];

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      acceptDownloads: true,
    });
    const page = await context.newPage();
    await reset(page);
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.getByText("Кабинет покупателя").waitFor();
    await assertNeedles(page, seedNeedles, `${viewport.name}-seed`);
    const seedMetrics = await assertNoOverflow(page, `${viewport.name}-seed`);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-seed.png`,
      fullPage: true,
    });
    await page.screenshot({
      path: `${OUT}/${viewport.name}-seed-fold.png`,
      fullPage: false,
    });

    await page.getByRole("tab", { name: "В подборе (1)" }).click();
    await page.getByText("Тройник DN160/110 45°").waitFor();
    const pendingText = await page.locator("main").innerText();
    if (pendingText.includes("DEMO-001")) {
      fail(`${viewport.name} pending filter still shows matched SKU`);
    }
    await assertNoOverflow(page, `${viewport.name}-pending-filter`);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-pending.png`,
      fullPage: true,
    });

    await page.getByRole("tab", { name: "Все (10)" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Скачать счёт PDF" }).click();
    const download = await downloadPromise;
    await download.saveAs(`${OUT}/${viewport.name}-invoice.pdf`);
    if (download.suggestedFilename() !== "invoice-DEMO-853933.pdf") {
      fail(
        `${viewport.name} unexpected download name: ${download.suggestedFilename()}`,
      );
    }

    await page.getByRole("button", { name: "Завершить подбор №10" }).click();
    await page.getByText("Все 10 позиций подобраны.").waitFor();
    await page.getByText("139 246,00 ₽").waitFor();
    const completeText = await page.locator("body").innerText();
    if (!completeText.includes("DEMO-010")) {
      fail(`${viewport.name} missing DEMO-010 after match`);
    }
    if (completeText.includes("Подбираем у поставщика")) {
      fail(`${viewport.name} pending badge still visible after match`);
    }
    await assertNoOverflow(page, `${viewport.name}-complete`);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-complete.png`,
      fullPage: true,
    });

    await page.getByRole("button", { name: "Отметить оплату" }).click();
    await page.getByText("Оплачен", { exact: true }).first().waitFor();
    await assertNoOverflow(page, `${viewport.name}-paid`);

    await page
      .getByRole("button", { name: "Сбросить к исходным данным" })
      .click();
    await page.getByText("Подобрано 9 из 10 позиций.").waitFor();
    await page.getByText("131 786,00 ₽").waitFor();
    await assertNeedles(page, seedNeedles, `${viewport.name}-reset`);
    await assertNoOverflow(page, `${viewport.name}-reset`);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-reset.png`,
      fullPage: true,
    });

    results.push({
      viewport: viewport.name,
      seedMetrics,
      download: download.suggestedFilename(),
    });
    await context.close();
  }

  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ ok: true, results }, null, 2));
} finally {
  await browser.close();
}
