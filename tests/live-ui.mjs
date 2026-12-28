import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const base = process.env.SITE || "http://127.0.0.1:3218";
const platforms = [
  "Wildberries",
  "Ozon",
  "Яндекс Маркет",
  "Мегамаркет",
  "AliExpress Россия",
].sort();
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const early = await browser.newPage({ javaScriptEnabled: false });
    const model = "Keychron K2 + Pro";
    await early.goto(base + "/", { waitUntil: "domcontentloaded" });
    const field = early.locator('input[aria-label="Поиск товаров"]');
    await field.fill(model);
    await Promise.all([
      early.waitForEvent("framenavigated"),
      field.press("Enter"),
    ]);
    assert.equal(
      new URL(early.url()).searchParams.get("q"),
      model,
      "До загрузки скриптов Enter теряет введённую модель",
    );
    assert.equal(new URL(early.url()).pathname, "/catalog");
    await early.close();
    const p = await browser.newPage({
      locale: "ru-RU",
      viewport: { width: engine === chromium ? 1366 : 390, height: 900 },
    });
    p.setDefaultTimeout(20000);
    const requests = [],
      paid = [],
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.url().endsWith("/api/live")) requests.push(r.postDataJSON());
      if (r.url().endsWith("/api/search") || r.url().includes("priceapi.ru/"))
        paid.push(r.url());
    });
    let release;
    if (!process.env.LIVE_SEARCH)
      await p.route("**/api/live", async (r) => {
        if (
          r.request().postDataJSON().marketplace === "AliExpress Россия" &&
          requests.length <= 5
        )
          await new Promise((resolve) => {
            release = resolve;
          });
        await r.abort();
      });
    for (const q of ["Logitech MX Master 3S", "часы"]) {
      requests.length = 0;
      await p.goto(base + "/catalog?q=" + encodeURIComponent(q), {
        waitUntil: "domcontentloaded",
      });
      await p.locator(".selected").waitFor();
      for (let i = 0; i < 60 && requests.length < 5; i++)
        await p.waitForTimeout(100);
      assert.deepEqual(
        requests.map((r) => r.marketplace).sort(),
        platforms,
        `Не отправлен запрос «${q}» на все площадки`,
      );
      assert.ok(requests.every((r) => r.query === q && r.page === 1));
      if (!process.env.LIVE_SEARCH) {
        await p.locator('[data-live-pending="1"]').waitFor();
        assert.equal(
          await p.locator("[data-search-market]:visible").count(),
          5,
          "Прямые ссылки доступны, пока последний источник ещё загружается",
        );
        release();
      }
      await p.locator('[data-live-pending="0"]').waitFor();
      const cards = p.locator(".product-title");
      const n = await cards.count();
      console.log(
        engine.name(),
        q,
        requests.length,
        "запросов;",
        n,
        "карточек",
        await p.locator(".selected").innerText(),
      );
      if (process.env.LIVE_SEARCH) {
        assert.ok(n > 0);
        assert.ok(
          await p
            .locator(".selected .source-pill")
            .evaluateAll((nodes) =>
              nodes.every(
                (el) => el.getBoundingClientRect().right <= innerWidth + 1,
              ),
            ),
          "Состояние каждой площадки должно быть видно без горизонтальной прокрутки",
        );
        assert.doesNotMatch(
          await p.locator("[data-offer]").first().innerText(),
          /Цена из каталога/,
        );
        await p
          .locator(".product-image-wrap img")
          .first()
          .evaluate(async (el) => {
            await el.decode();
            if (!el.naturalWidth) throw Error("Фото не открылось");
          });
        assert.ok(
          await cards.evaluateAll((els) =>
            els.every((e) =>
              e.getAttribute("href").includes("/product/online-"),
            ),
          ),
        );
      } else {
        assert.equal(n, 0);
        assert.equal(
          await p.locator(".empty-results").count(),
          0,
          "Не показывать вторую ошибку поверх первой",
        );
        assert.equal(
          await p.locator("a[data-search-market]:visible").count(),
          5,
        );
        const retry = p.getByText("Повторить поиск", { exact: true }).first();
        if (engine === webkit) {
          assert.ok(
            await retry.evaluate((el) => {
              el.scrollIntoView({ block: "center" });
              const box = el.getBoundingClientRect();
              return el.contains(
                document.elementFromPoint(
                  box.x + box.width / 2,
                  box.y + box.height / 2,
                ),
              );
            }),
          );
          await retry.press("Enter");
        } else await retry.click();
        await p.waitForFunction(() =>
          document.querySelector('[data-live-pending="0"]'),
        );
        assert.equal(requests.length, 10);
      }
      assert.deepEqual(paid, []);
      assert.deepEqual(errors, []);
    }
  } finally {
    await browser.close();
  }
}
