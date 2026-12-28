import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const snapshot = JSON.parse(readFileSync("lib/snapshot.json", "utf-8"));
const watches = snapshot.filter((o) => o.category === "Часы");
const subset = watches.filter((o) =>
  ["Ozon", "Wildberries"].includes(o.marketplace),
);
const quartz = subset.filter((o) => o.characteristics.Механизм === "Кварцевые");
const baseURL = process.env.SITE || "http://127.0.0.1:3218";
for (const type of [chromium, webkit]) {
  const browser = await type.launch();
  try {
    const mobile = type === webkit;
    const page = await browser.newPage({
      baseURL,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1400, height: 940 },
      locale: "ru-RU",
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const l = (s) => page.locator(s);
    const clickVisible = async (locator) => {
      if (!mobile) return locator.click();
      await locator.evaluate((el) => {
        el.scrollIntoView({ block: "center", inline: "center" });
        const box = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        if (hit !== el && !el.contains(hit))
          throw Error("Элемент управления перекрыт");
        if (el instanceof HTMLElement) el.click();
      });
    };
    const click = async (s) => clickVisible(l(s).first());
    const toggleInput = async (locator) => {
      if (!mobile) return locator.click();
      await locator.evaluate((el) => {
        if (!(el instanceof HTMLInputElement))
          throw Error("Ожидался переключатель");
        el.click();
      });
    };
    const btn = (name) =>
      page.getByRole("button", { name, exact: true }).first();
    const checkWidth = async () =>
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        page.url(),
      );
    const count = async (n) =>
      page.waitForFunction(
        (n) => document.querySelectorAll(".product-card").length === n,
        n,
      );
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await checkWidth();
    assert.ok(
      await page.getByText("Демо-каталог", { exact: true }).isVisible(),
      "Демо-каталог",
    );
    await clickVisible(btn("На своей волне"));
    assert.equal(await l("h1").innerText(), "На своей волне");
    await clickVisible(btn("Время выбирать"));
    for (const name of ["Популярное", "Скидки", "Новинки", "Рекомендуем"]) {
      assert.ok(await btn(name).isVisible(), name);
      await clickVisible(btn(name));
    }
    await clickVisible(btn("Популярное"));
    const input = l('input[aria-label="Поиск товаров"]');
    await page.route("**/api/live", (r) => r.abort());
    await input.fill("чсаы");
    await l("[role=option]").first().waitFor();
    await input.press("Enter");
    await page.waitForURL((u) => u.searchParams.get("q") === "чсаы");
    await page.locator('[data-live-pending="0"]').waitFor();
    assert.equal(await l("[data-offer]").count(), 0);
    await page.goto("/catalog?saved=1&q=чсаы");
    await count(watches.length);
    await checkWidth();
    assert.equal(await l("h1").innerText(), "Часы");
    const sources = () => l(".marketplace-badge").allTextContents();
    assert.equal(new Set(await sources()).size, 5);
    if (mobile) await clickVisible(btn("Фильтры"));
    for (const name of ["Яндекс Маркет", "Мегамаркет", "AliExpress Россия"])
      await toggleInput(page.getByLabel(name, { exact: true }).first());
    await count(subset.length);
    assert.deepEqual([...new Set(await sources())].sort(), [
      "Ozon",
      "Wildberries",
    ]);
    const grp = l("details").filter({
      has: l("summary").filter({ hasText: /^Механизм$/ }),
    });
    await clickVisible(grp.locator("summary"));
    await toggleInput(grp.getByLabel("Кварцевые", { exact: true }));
    const size = await l(".product-card").count();
    assert.ok(size > 0 && size < subset.length);
    assert.deepEqual(
      (
        await l(".product-card").evaluateAll((els) =>
          els.map((e) => e.dataset.offer),
        )
      ).sort(),
      quartz.map((p) => p.id).sort(),
    );
    if (mobile) await click(".apply");
    await clickVisible(btn("Список"));
    await checkWidth();
    assert.equal(
      new Set(
        await l(".product-card").evaluateAll((nodes) =>
          nodes.map((el) => el.offsetLeft),
        ),
      ).size,
      1,
    );
    await click(".favorite-button");
    await click(".compare-button");
    await click(".product-title");
    await l(".detail-content").waitFor();
    await checkWidth();
    assert.ok(
      await l('a[target="_blank"]')
        .first()
        .getAttribute("href")
        .then((x) => /^https:\/\/www\.(ozon|wildberries)\.ru/.test(x)),
    );
    await clickVisible(btn("Следить за ценой"));
    await page.goto("/settings");
    await l(".price-rule").waitFor();
    await l(".price-rule input").fill("2550");
    await l(".price-rule input").blur();
    await page.reload();
    await l(".price-rule").waitFor();
    assert.equal(await l(".price-rule input").inputValue(), "2550");
    await page.goto("/catalog?saved=1&q=телефон");
    await count(snapshot.filter((p) => p.category === "Смартфоны").length);
    await click(".compare-button");
    await page.goto("/compare");
    await l(".compare-product").first().waitFor();
    assert.equal(await l(".compare-product").count(), 2);
    for (const name of ["Механизм", "Объём памяти", "Возврат"])
      assert.ok((await l("table").innerText()).includes(name));
    await checkWidth();
    await page.goto("/favorites");
    await count(1);
    await click(".favorite-button");
    await count(0);
    await page.goto("/history");
    await l(".history-row").first().waitFor();
    await page.goto("/catalog?saved=1&q=абракадабра");
    await l(".empty-state").getByText("Попробуйте другой запрос").waitFor();
    await checkWidth();
    await page.goto("/");
    await l("input[type=file]").setInputFiles(
      "public/offers/wb72344854-0.webp",
    );
    await page.waitForURL(/photo=/, { timeout: 15000 });
    await l(".product-card").first().waitFor();
    assert.equal(
      await l(".product-card").first().getAttribute("data-offer"),
      "wb72344854",
    );
    const imported = snapshot.findLast((p) => p.id.startsWith("ym-"));
    await page.goto("/");
    await l("input[type=file]").setInputFiles(
      `public/offers/${imported.id}-0.webp`,
    );
    await page.waitForURL(/photo=/);
    await l(".product-card").first().waitFor();
    assert.equal(
      await l(".product-card").first().getAttribute("data-offer"),
      imported.id,
    );
    assert.ok((await l(".product-card").count()) <= 4);
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      baseURL,
      `✓ вкладки, поиск, ${watches.length} → ${subset.length} →`,
      size,
      "список, избранное, детали, цена, сравнение, история, фото",
    );
  } finally {
    await browser.close();
  }
}
