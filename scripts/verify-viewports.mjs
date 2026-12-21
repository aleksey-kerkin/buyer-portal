import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const OUT = "/tmp/buyer-portal-shots";
const ARTIFACTS = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });
mkdirSync(ARTIFACTS, { recursive: true });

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
  "Все 10",
  "Подобрано 9",
  "В подборе 1",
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

async function ensureDemoOpen(page) {
  const expand = page.getByRole("button", { name: "Развернуть" });
  if (await expand.isVisible()) {
    await expand.click();
  }
  await page.getByRole("button", { name: "Завершить подбор №10" }).waitFor();
  await page.waitForFunction(() => {
    const panel = document.querySelector(".demo-collapse");
    return Boolean(panel && panel.getBoundingClientRect().height > 24);
  });
  await page.waitForTimeout(350);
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

async function headerOffset(page) {
  return page.evaluate(() => {
    const header = document.querySelector("header");
    if (!header) {
      return null;
    }
    return header.getBoundingClientRect().top + window.scrollY;
  });
}

async function assertAboveFoldCta(page, viewport) {
  if (viewport.name !== "desktop") {
    return;
  }
  const cta = page.getByRole("link", { name: "Скачать счёт PDF" });
  const box = await cta.boundingBox();
  if (!box) {
    fail("desktop invoice CTA has no box");
  }
  if (box.y + box.height > viewport.height) {
    fail(
      `desktop invoice CTA is below the fold: bottom=${box.y + box.height}`,
    );
  }
}

function attachPageGuards(page, label, bucket) {
  page.on("console", (message) => {
    if (message.type() === "error") {
      bucket.push(`${label} console: ${message.text()}`);
    }
    if (/hydrat/i.test(message.text())) {
      bucket.push(`${label} hydration: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    bucket.push(`${label} pageerror: ${error.message}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      bucket.push(
        `${label} failed request: ${response.status()} ${response.url()}`,
      );
    }
  });
}

async function assertInViewport(page, locator, viewport, label) {
  const box = await locator.boundingBox();
  if (!box) {
    fail(`${label} has no box`);
  }
  if (box.y < 0 || box.y + box.height > viewport.height + 1) {
    fail(
      `${label} is outside the viewport: y=${box.y} bottom=${box.y + box.height} height=${viewport.height}`,
    );
  }
  return box;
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
    const pageErrors = [];
    attachPageGuards(page, viewport.name, pageErrors);
    let mountSyncGets = 0;
    page.on("request", (request) => {
      if (
        request.method() === "GET" &&
        request.url().includes("/api/orders/853933") &&
        !request.url().includes("/invoice")
      ) {
        mountSyncGets += 1;
      }
    });
    await reset(page);
    await page.goto(BASE, { waitUntil: "networkidle" });
    if (mountSyncGets < 1) {
      fail(`${viewport.name} client did not sync GET /api/orders/853933 on load`);
    }
    await page.getByText("Кабинет покупателя").waitFor();
    await page.waitForTimeout(450);

    if (viewport.width < 1024) {
      const collapsed = await page.locator("body").innerText();
      if (!collapsed.includes("Демо-режим · Подобрано частично")) {
        fail(`${viewport.name} demo bar is not collapsed by default`);
      }
      if (collapsed.includes("Подобрано частично · Развернуть")) {
        fail(`${viewport.name} collapsed demo bar still duplicates Развернуть`);
      }
      const panelBox = await page.locator(".demo-collapse").boundingBox();
      if (!panelBox || panelBox.height > 2) {
        fail(
          `${viewport.name} demo panel is not collapsed: height=${panelBox?.height}`,
        );
      }
    }

    if (await page.locator(".update-highlight").count()) {
      fail(`${viewport.name} highlighted content on initial load`);
    }
    if (await page.locator(".status-guidance-fade").count()) {
      fail(`${viewport.name} status fade on initial load`);
    }

    await assertNoOverflow(page, `${viewport.name}-default`);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-default-fold.png`,
      fullPage: false,
    });

    if (viewport.name === "desktop") {
      await page.screenshot({
        path: `${ARTIFACTS}/desktop-above-fold.png`,
        fullPage: false,
      });
      await page.screenshot({
        path: `${ARTIFACTS}/desktop-full.png`,
        fullPage: true,
      });
    }
    if (viewport.name === "tablet") {
      await page.screenshot({
        path: `${ARTIFACTS}/tablet-full.png`,
        fullPage: true,
      });
    }
    if (viewport.name === "mobile") {
      await page.screenshot({
        path: `${ARTIFACTS}/mobile-above-fold.png`,
        fullPage: false,
      });
    }

    await ensureDemoOpen(page);
    await assertNeedles(page, seedNeedles, `${viewport.name}-seed`);
    const seedMetrics = await assertNoOverflow(page, `${viewport.name}-seed`);
    await assertAboveFoldCta(page, viewport);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-seed.png`,
      fullPage: true,
    });
    await page.screenshot({
      path: `${OUT}/${viewport.name}-seed-fold.png`,
      fullPage: false,
    });

    const headerBefore = await headerOffset(page);
    const stages = page.getByRole("group", { name: "Этапы" });
    const fadeSeen = page.locator(".status-guidance-fade").waitFor();
    await stages.getByRole("button", { name: "Подбор позиций" }).click();
    await fadeSeen;
    await page.getByText("Идёт подбор позиций у поставщиков.").waitFor();
    await page.waitForTimeout(320);
    await page.screenshot({
      path: `${ARTIFACTS}/${viewport.name}-stage-switch.png`,
      fullPage: false,
    });
    if (viewport.width < 1024) {
      const stillOpen = await page
        .getByRole("button", { name: "Завершить подбор №10" })
        .isVisible();
      if (!stillOpen) {
        fail(`${viewport.name} demo bar collapsed after a stage preset`);
      }
    }
    const headerAfterStage = await headerOffset(page);
    if (
      headerBefore === null ||
      headerAfterStage === null ||
      Math.abs(headerAfterStage - headerBefore) > 1
    ) {
      fail(`${viewport.name} header shifted after stage switch`);
    }
    await ensureDemoOpen(page);
    const completeOnMatching = page.getByRole("button", {
      name: "Завершить подбор №10",
    });
    if (!(await completeOnMatching.isDisabled())) {
      fail(`${viewport.name} complete item stayed enabled on matching`);
    }
    if (await page.getByRole("link", { name: "Скачать счёт PDF" }).count()) {
      fail(`${viewport.name} PDF download stayed active with 0 matches`);
    }
    await page.getByText("Счёт сформируется после подбора позиций").waitFor();
    const checkingOnMatching = page.getByRole("button", {
      name: "Проверяем оплату",
    });
    const paidOnMatching = page.getByRole("button", {
      name: "Отметить оплату",
    });
    if (
      !(await checkingOnMatching.isDisabled()) ||
      !(await paidOnMatching.isDisabled())
    ) {
      fail(`${viewport.name} payment buttons stayed enabled on matching`);
    }
    if (
      (await checkingOnMatching.getAttribute("aria-disabled")) !== "true" ||
      (await paidOnMatching.getAttribute("aria-disabled")) !== "true"
    ) {
      fail(`${viewport.name} payment buttons missing aria-disabled on matching`);
    }
    await page.screenshot({
      path: `${ARTIFACTS}/${viewport.name}-matching-disabled.png`,
      fullPage: false,
    });

    await stages.getByRole("button", { name: "Заявка принята" }).click();
    await page.getByText("Заявка принята и поставлена в очередь на подбор.").waitFor();
    await ensureDemoOpen(page);
    const checkingOnReceived = page.getByRole("button", {
      name: "Проверяем оплату",
    });
    const paidOnReceived = page.getByRole("button", {
      name: "Отметить оплату",
    });
    if (
      !(await checkingOnReceived.isDisabled()) ||
      !(await paidOnReceived.isDisabled())
    ) {
      fail(`${viewport.name} payment buttons stayed enabled on received`);
    }
    if (
      (await checkingOnReceived.getAttribute("aria-disabled")) !== "true" ||
      (await paidOnReceived.getAttribute("aria-disabled")) !== "true"
    ) {
      fail(`${viewport.name} payment buttons missing aria-disabled on received`);
    }
    await page.screenshot({
      path: `${ARTIFACTS}/${viewport.name}-received-disabled.png`,
      fullPage: false,
    });

    await stages.getByRole("button", { name: "Подобрано частично" }).click();
    await page.getByText("Подобрано 9 из 10 позиций.").waitFor();
    await page.getByText("131 786,00 ₽").waitFor();
    if (await completeOnMatching.isDisabled()) {
      fail(`${viewport.name} complete item stayed disabled on ready_partial`);
    }

    await page.getByRole("tab", { name: "В подборе 1" }).click();
    await page
      .getByText("Тройник DN160/110 45°")
      .filter({ visible: true })
      .waitFor();
    await page.waitForTimeout(280);
    await page.screenshot({
      path: `${ARTIFACTS}/${viewport.name}-filter-pending.png`,
      fullPage: false,
    });
    const pendingText = await page.locator("main").innerText();
    if (pendingText.includes("DEMO-001")) {
      fail(`${viewport.name} pending filter still shows matched SKU`);
    }
    await assertNoOverflow(page, `${viewport.name}-pending-filter`);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-pending.png`,
      fullPage: true,
    });

    await page.getByRole("tab", { name: "Все 10" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Скачать счёт PDF" }).click();
    const download = await downloadPromise;
    await download.saveAs(`${OUT}/${viewport.name}-invoice.pdf`);
    if (download.suggestedFilename() !== "invoice-DEMO-853933.pdf") {
      fail(
        `${viewport.name} unexpected download name: ${download.suggestedFilename()}`,
      );
    }

    await ensureDemoOpen(page);
    const totalHighlight = page
      .locator("[data-testid='order-total'].update-highlight")
      .waitFor();
    const itemHighlight = page
      .locator("[data-item-id='10'].update-highlight")
      .filter({ visible: true })
      .waitFor();
    await page.getByRole("button", { name: "Завершить подбор №10" }).click();
    await totalHighlight;
    await itemHighlight;
    await page.screenshot({
      path: `${ARTIFACTS}/${viewport.name}-complete-highlight.png`,
      fullPage: false,
    });
    await page.getByText("Все 10 позиций подобраны.").waitFor();
    await page.getByText("139 246,00 ₽").waitFor();

    if (viewport.width < 1024) {
      const stillOpen = await page
        .getByRole("button", { name: "Завершить подбор №10" })
        .isVisible();
      if (!stillOpen) {
        fail(`${viewport.name} demo bar collapsed after complete_pending_item`);
      }
      const panelBox = await page.locator(".demo-collapse").boundingBox();
      if (!panelBox || panelBox.height <= 2) {
        fail(
          `${viewport.name} demo panel closed after API action: height=${panelBox?.height}`,
        );
      }
      await page.screenshot({
        path: `${ARTIFACTS}/${viewport.name}-complete-open.png`,
        fullPage: false,
      });
    }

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

    await ensureDemoOpen(page);
    await page.getByRole("button", { name: "Отметить оплату" }).click();
    await page.getByText("Оплачен", { exact: true }).first().waitFor();
    if (viewport.width < 1024) {
      const stillOpenAfterPay = await page
        .getByRole("button", { name: "Отметить оплату" })
        .isVisible();
      if (!stillOpenAfterPay) {
        fail(`${viewport.name} demo bar collapsed after mark_paid`);
      }
    }
    await ensureDemoOpen(page);
    await page
      .getByText("Передаём заказ на комплектацию и отгрузку.")
      .waitFor();
    await page
      .getByText("Оплата получена. Ожидайте комплектацию и отгрузку.")
      .waitFor();
    const paidText = await page.locator("body").innerText();
    if (
      paidText.includes("После оплаты заказ можно комплектовать к отгрузке.")
    ) {
      fail(`${viewport.name} paid ready_complete still asks for payment`);
    }
    if (
      !(await page
        .getByRole("button", { name: "Проверяем оплату" })
        .isDisabled())
    ) {
      fail(`${viewport.name} checking payment stayed enabled after paid`);
    }
    if (
      !(await page.getByRole("button", { name: "Отметить оплату" }).isDisabled())
    ) {
      fail(`${viewport.name} mark paid stayed enabled after paid`);
    }
    await page.screenshot({
      path: `${ARTIFACTS}/${viewport.name}-ready-complete-paid.png`,
      fullPage: false,
    });
    await assertNoOverflow(page, `${viewport.name}-paid`);

    await ensureDemoOpen(page);
    await page
      .getByRole("button", { name: "Сбросить к исходным данным" })
      .click();
    await page.getByText("Подобрано 9 из 10 позиций.").waitFor();
    await page.getByText("131 786,00 ₽").waitFor();
    await ensureDemoOpen(page);
    await assertNeedles(page, seedNeedles, `${viewport.name}-reset`);
    await assertNoOverflow(page, `${viewport.name}-reset`);
    await page.screenshot({
      path: `${OUT}/${viewport.name}-reset.png`,
      fullPage: true,
    });

    await page.getByRole("button", { name: "Отметить оплату" }).click();
    await page.getByText("Оплачен", { exact: true }).first().waitFor();
    await ensureDemoOpen(page);
    await page.getByRole("button", { name: "Завершить подбор №10" }).click();
    await page.getByText("Требуется доплата").first().waitFor();
    await page.getByText("139 246,00 ₽").waitFor();
    await page.getByText("Оплачено: 131 786,00 ₽").waitFor();
    await page.getByText("К доплате: 7 460,00 ₽ без НДС").waitFor();
    await page.waitForTimeout(400);
    await page
      .getByText(
        "Позиция №10 добавлена в счёт. Нужно доплатить 7 460,00 ₽ без НДС.",
      )
      .waitFor();
    if (
      (await page
        .getByRole("button", { name: "Проверяем оплату" })
        .isDisabled()) ||
      (await page.getByRole("button", { name: "Отметить оплату" }).isDisabled())
    ) {
      fail(`${viewport.name} surcharge payment buttons stayed disabled`);
    }
    if (viewport.width < 1024) {
      const openAfterSurcharge = await page
        .getByRole("button", { name: "Отметить оплату" })
        .isVisible();
      if (!openAfterSurcharge) {
        fail(`${viewport.name} demo bar collapsed during surcharge flow`);
      }
    }
    await assertNoOverflow(page, `${viewport.name}-surcharge`);
    await page.screenshot({
      path: `${ARTIFACTS}/${viewport.name}-partially-paid.png`,
      fullPage: viewport.name !== "desktop",
    });
    if (viewport.name === "desktop") {
      await page.screenshot({
        path: `${ARTIFACTS}/desktop-partially-paid.png`,
        fullPage: false,
      });
    }
    await page.getByRole("button", { name: "Отметить оплату" }).click();
    await page.getByText("Оплачен", { exact: true }).first().waitFor();
    await page.getByText("139 246,00 ₽").waitFor();

    if (pageErrors.length > 0) {
      fail(pageErrors.join("\n"));
    }

    results.push({
      viewport: viewport.name,
      seedMetrics,
      download: download.suggestedFilename(),
    });
    await context.close();
  }

  const reduced = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const reducedPage = await reduced.newPage();
  const reducedErrors = [];
  attachPageGuards(reducedPage, "reduced", reducedErrors);
  await reset(reducedPage);
  await reducedPage.goto(BASE, { waitUntil: "networkidle" });
  await reducedPage.getByText("Кабинет покупателя").waitFor();
  const motion = await reducedPage.evaluate(() => {
    const marker = document.querySelector("ol[aria-label] span");
    const panel = document.querySelector(".demo-collapse");
    return {
      marker: marker ? getComputedStyle(marker).transitionDuration : null,
      panel: panel ? getComputedStyle(panel).transitionDuration : null,
    };
  });
  if (motion.marker !== "0s" || motion.panel !== "0s") {
    fail(`reduced motion still animates: ${JSON.stringify(motion)}`);
  }
  await reducedPage.getByRole("button", { name: "Завершить подбор №10" }).click();
  await reducedPage.getByText("139 246,00 ₽").waitFor();
  if (await reducedPage.locator(".update-highlight").count()) {
    const highlightAnim = await reducedPage.evaluate(() => {
      const node = document.querySelector(".update-highlight");
      return node ? getComputedStyle(node).animationDuration : null;
    });
    if (highlightAnim && highlightAnim !== "0s") {
      fail(`reduced motion still highlights: ${highlightAnim}`);
    }
  }
  if (reducedErrors.length > 0) {
    fail(reducedErrors.join("\n"));
  }
  await reset(reducedPage);
  await reduced.close();

  const invoiceResponse = await fetch(`${BASE}/api/orders/853933/invoice`);
  const cacheControl = invoiceResponse.headers.get("cache-control");
  if (cacheControl !== "private, no-store") {
    fail(`invoice Cache-Control was ${cacheControl}`);
  }
  const downloadResponse = await fetch(
    `${BASE}/api/orders/853933/invoice?download=1`,
  );
  if (downloadResponse.headers.get("cache-control") !== "private, no-store") {
    fail("download invoice Cache-Control missing private, no-store");
  }

  const orderGet = await fetch(`${BASE}/api/orders/853933`);
  if (orderGet.headers.get("cache-control") !== "private, no-store") {
    fail(
      `order GET Cache-Control was ${orderGet.headers.get("cache-control")}`,
    );
  }

  await fetch(`${BASE}/api/orders/853933/reset`, { method: "POST" });
  const homeHtml = await fetch(BASE).then((response) => response.text());
  for (const needle of [
    "853933",
    "131",
    "Учебный покупатель",
    "Скачать",
    "без НДС",
  ]) {
    if (!homeHtml.includes(needle)) {
      fail(`GET / HTML missing ${needle}`);
    }
  }

  async function patchOrder(body) {
    return fetch(`${BASE}/api/orders/853933`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  await fetch(`${BASE}/api/orders/853933/reset`, { method: "POST" });
  for (const preset of ["received", "matching"]) {
    await fetch(`${BASE}/api/orders/853933/reset`, { method: "POST" });
    const presetResponse = await patchOrder({
      action: "set_lifecycle",
      preset,
    });
    if (!presetResponse.ok) {
      fail(`set_lifecycle ${preset} failed: ${presetResponse.status}`);
    }
    for (const action of ["mark_payment_checking", "mark_paid"]) {
      const conflict = await patchOrder({ action });
      if (conflict.status !== 409) {
        fail(`${action} on ${preset} returned ${conflict.status}, expected 409`);
      }
    }
  }

  await fetch(`${BASE}/api/orders/853933/reset`, { method: "POST" });
  const paidResponse = await patchOrder({ action: "mark_paid" });
  if (!paidResponse.ok) {
    fail(`first mark_paid failed: ${paidResponse.status}`);
  }
  const paidAgain = await patchOrder({ action: "mark_paid" });
  if (paidAgain.status !== 409) {
    fail(`repeat mark_paid returned ${paidAgain.status}, expected 409`);
  }

  for (const preset of ["received", "matching"]) {
    await fetch(`${BASE}/api/orders/853933/reset`, { method: "POST" });
    const marked = await patchOrder({ action: "mark_paid" });
    if (!marked.ok) {
      fail(`mark_paid before ${preset} failed: ${marked.status}`);
    }
    const rewound = await patchOrder({ action: "set_lifecycle", preset });
    const rewoundBody = await rewound.json();
    if (rewoundBody.order.paymentStatus !== "unpaid") {
      fail(
        `set_lifecycle ${preset} left payment ${rewoundBody.order.paymentStatus}`,
      );
    }
  }

  await fetch(`${BASE}/api/orders/853933/reset`, { method: "POST" });
  const paidPartial = await patchOrder({ action: "mark_paid" });
  if (!paidPartial.ok) {
    fail(`mark_paid at ready_partial failed: ${paidPartial.status}`);
  }
  const completedAfterPay = await patchOrder({
    action: "complete_pending_item",
  });
  const surchargeBody = await completedAfterPay.json();
  if (
    surchargeBody.order.paymentStatus !== "partially_paid" ||
    surchargeBody.order.paidKopecks !== 13178600 ||
    surchargeBody.summary.remainingKopecks !== 746000
  ) {
    fail(
      `surcharge state mismatch: ${JSON.stringify({
        paymentStatus: surchargeBody.order.paymentStatus,
        paidKopecks: surchargeBody.order.paidKopecks,
        remainingKopecks: surchargeBody.summary.remainingKopecks,
      })}`,
    );
  }
  const surchargeInvoice = await fetch(
    `${BASE}/api/orders/853933/invoice`,
  );
  const surchargePdf = new Uint8Array(await surchargeInvoice.arrayBuffer());
  if (
    surchargeInvoice.status !== 200 ||
    new TextDecoder("ascii").decode(surchargePdf.slice(0, 4)) !== "%PDF"
  ) {
    fail("partially_paid invoice PDF was not a valid PDF");
  }

  await fetch(`${BASE}/api/orders/853933/reset`, { method: "POST" });

  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ ok: true, results, cacheControl }, null, 2));
} finally {
  await browser.close();
}
