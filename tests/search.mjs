import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const baseURL = process.env.SITE || "http://127.0.0.1:3218";
for (const type of [chromium, webkit]) {
  const browser = await type.launch();
  try {
    const page = await browser.newPage({
      baseURL,
      locale: "ru-RU",
      viewport: { width: type === webkit ? 390 : 1376, height: 850 },
    });
    const errors = [],
      calls = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.url().includes("/api/search")) calls.push(r.url());
    });
    const l = (s) => page.locator(s);
    const clickVisible = async (locator) => {
      if (type !== webkit) return locator.click();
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
    page.setDefaultTimeout(9000);
    const width = async () =>
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            Math.min(innerWidth, visualViewport.width) + 1,
        ),
      );
    await page.route("**/api/live", (r) => r.abort());
    const query = "термосумка ZXQ984174";
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const input = page.getByRole("combobox", { name: "Поиск товаров" });
    await input.fill(query);
    await input.press("Enter");
    await page.waitForURL(/catalog\?q=/);
    await l(".result-count").waitFor();
    const links = l("[data-search-market]");
    await links.first().waitFor();
    assert.doesNotMatch(
      await l("main").innerText(),
      /Регистрация|Войти через PriceAPI/,
    );
    assert.equal(
      await links.count(),
      5,
      "Предложить тот же запрос на каждой выбранной площадке",
    );
    assert.equal(await l("[data-offer]").count(), 0);
    assert.match(await l("main").innerText(), /Поиск временно недоступен/i);
    await width();
    assert.deepEqual(
      (
        await links.evaluateAll((nodes) =>
          nodes.map((n) => new URL(n.href).hostname.replace(/^www\./, "")),
        )
      ).sort(),
      [
        "aliexpress.ru",
        "market.yandex.ru",
        "megamarket.ru",
        "ozon.ru",
        "wildberries.ru",
      ],
    );
    for (const a of await links.all())
      assert.deepEqual(
        [...new URL(await a.getAttribute("href")).searchParams.values()],
        [query],
      );
    await clickVisible(page.getByRole("button", { name: "Исключить Ozon" }));
    assert.equal(await links.count(), 4);
    const raw = "робот-пылесос A+B & #21";
    await page.getByLabel("Уточнить запрос").fill(raw);
    await clickVisible(
      page.getByRole("button", { name: "Уточнить", exact: true }),
    );
    await page.waitForURL((url) => url.searchParams.get("q") === raw);
    await links.first().waitFor();
    assert.equal(await links.count(), 4);
    for (const a of await links.all())
      assert.deepEqual(
        [...new URL(await a.getAttribute("href")).searchParams.values()],
        [raw],
      );
    await width();
    await page.goto("/catalog?saved=1&q=JBL+Tune520BT");
    await l("[data-offer]").first().waitFor();
    assert.equal(await l("[data-offer]").count(), 4);
    await page.goto("/catalog?saved=1&q=Casio+MRW200H7E");
    await l('[data-offer="wb72344854"]').waitFor();
    await page.goto("/catalog?q=часы&demo=1");
    await l(".demo-notice").waitFor();
    assert.equal(await links.count(), 0);
    assert.equal(calls.length, 0);
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      baseURL,
      "поиск без ключа: 5 → 4, точный запрос, модели JBL и Casio, демо, 0 вызовов поиска PriceAPI",
    );
  } finally {
    await browser.close();
  }
}
