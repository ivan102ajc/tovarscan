import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const baseURL = process.env.SITE || "http://127.0.0.1:3218";
for (const type of [chromium, webkit]) {
  const b = await type.launch();
  try {
    const p = await b.newPage({
      baseURL,
      locale: "ru-RU",
      viewport: { width: type === webkit ? 375 : 1376, height: 850 },
    });
    p.setDefaultTimeout(7500);
    const errors = [],
      searches = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (new URL(r.url()).pathname === "/api/search")
        searches.push(r.method());
    });
    await p.goto("/catalog?q=кофемашина&sources=Wildberries");
    await p.locator(".result-count").waitFor();
    await p.waitForLoadState("networkidle");
    const login = p.getByRole("button", { name: "Войти через PriceAPI" });
    assert.equal(
      await login.count(),
      1,
      "Нет способа подключить поиск без ручного ключа",
    );
    assert.ok(await login.isVisible());
    assert.equal(await p.locator("[data-search-market]").count(), 1);
    assert.equal(await p.locator("[data-offer]").count(), 0);
    assert.equal(searches.length, 0);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      "✓ подключение доступно, исходный запрос на одну площадку, квота не расходуется",
    );
  } finally {
    await b.close();
  }
}
