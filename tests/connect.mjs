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
    const winter = "зимняя куртка";
    await p.goto("/catalog?" + new URLSearchParams({ q: winter }));
    const grid = p.locator(".product-grid");
    await grid.waitFor();
    await p.waitForLoadState("networkidle");
    const gap = await grid.evaluate(
      (g) =>
        g.getBoundingClientRect().top -
        document.querySelector(".selected").getBoundingClientRect().bottom,
    );
    assert.ok(
      Math.abs(gap) <= 8,
      `Между фильтрами и товарами лишние ${gap} px`,
    );
    assert.ok(
      await grid
        .locator("img")
        .first()
        .evaluate(async (img) => {
          await img.decode();
          return (
            img.naturalWidth > 0 &&
            img.getBoundingClientRect().bottom < innerHeight
          );
        }),
    );
    assert.equal(await p.locator("[data-search-market]:visible").count(), 0);
    assert.doesNotMatch(
      await p.locator("main").innerText(),
      /Регистрация|Войти через PriceAPI|Показаны товары из/,
    );
    assert.match(await p.locator(".result-count").innerText(), /подборк/);
    await p.getByRole("button", { name: "Исключить Ozon" }).click();
    const before = p.url();
    const entry = p.locator(".access-entry");
    assert.equal(await entry.innerText(), "Настройки поиска");
    assert.ok(
      await entry.evaluate(
        (a) => a.getBoundingClientRect().right <= innerWidth,
      ),
    );
    const categories = p.getByRole("link", {
      name: "Все категории",
      exact: true,
    });
    assert.ok(
      await categories.evaluate(
        (a) => a.getBoundingClientRect().right <= innerWidth,
      ),
      "Меню не должно вытеснять категории за край экрана",
    );
    await entry.click();
    const dialog = p.getByRole("dialog", { name: "Настройки поиска" });
    await dialog.waitFor();
    assert.ok(
      await dialog
        .getByRole("button", { name: "Войти через PriceAPI" })
        .isVisible(),
    );
    assert.equal(await dialog.locator('[name="q"]').inputValue(), winter);
    assert.equal(await dialog.locator("[data-search-market]").count(), 4);
    assert.ok(
      !(await dialog.locator('[name="sources"]').inputValue()).includes("Ozon"),
    );
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(p.url(), before);
    assert.equal(
      await p.getByRole("button", { name: "Исключить Ozon" }).count(),
      0,
    );
    await p.goto("/catalog#connect");
    await dialog.waitFor();
    await dialog
      .getByRole("button", { name: "Закрыть настройки поиска" })
      .click();
    await dialog.waitFor({ state: "hidden" });
    await p.reload();
    await grid.waitFor();
    assert.equal(await dialog.count(), 0);
    await p.goto(
      "/catalog?" + new URLSearchParams({ q: winter, connection: "cancelled" }),
    );
    await dialog.waitFor();
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await p.reload();
    await grid.waitFor();
    await p.waitForLoadState("networkidle");
    assert.equal(
      await dialog.count(),
      0,
      "Закрытое окно не должно появляться при обновлении",
    );
    assert.equal(new URL(p.url()).searchParams.get("q"), winter);
    await p.goto("/catalog?q=кофемашина&sources=Wildberries");
    await p.locator(".result-count").waitFor();
    await p.waitForLoadState("networkidle");
    const login = p.getByRole("button", { name: "Войти через PriceAPI" });
    assert.equal(
      await login.count(),
      0,
      "Не требовать вход, даже когда совпадений нет",
    );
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
      `✓ фото сразу под фильтрами (${gap} px), настройки по запросу, фильтры сохранены, нет вызовов поиска`,
    );
  } finally {
    await b.close();
  }
}
