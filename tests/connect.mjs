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
    const l = (s) => p.locator(s);
    const errors = [],
      searches = [];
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
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (new URL(r.url()).pathname === "/api/search")
        searches.push(r.method());
    });
    const winter = "зимняя куртка";
    await p.goto("/catalog?" + new URLSearchParams({ saved: "1", q: winter }));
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
    await clickVisible(p.getByRole("button", { name: "Исключить Ozon" }));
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
    await clickVisible(entry);
    const dialog = p.getByRole("dialog", { name: "Настройки поиска" });
    await dialog.waitFor();
    const settingsLogin = dialog.getByRole("button", {
      name: "Войти через PriceAPI",
    });
    const mainSite = dialog.getByRole("link", {
      name: "Открыть поиск на основном сайте",
    });
    assert.ok(
      (await settingsLogin.count()) === 1 || (await mainSite.count()) === 1,
      "В настройках должен быть вход или безопасная ссылка на основной сайт",
    );
    if (await settingsLogin.count())
      assert.equal(await dialog.locator('[name="q"]').inputValue(), winter);
    else
      assert.equal(
        new URL(await mainSite.getAttribute("href")).searchParams.get("q"),
        winter,
      );
    assert.equal(await dialog.locator("[data-search-market]").count(), 4);
    if (await settingsLogin.count())
      assert.ok(
        !(await dialog.locator('[name="sources"]').inputValue()).includes(
          "Ozon",
        ),
      );
    else
      assert.ok(
        !new URL(await mainSite.getAttribute("href")).searchParams
          .get("sources")
          .split(",")
          .includes("Ozon"),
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
    await clickVisible(
      dialog.getByRole("button", { name: "Закрыть настройки поиска" }),
    );
    await dialog.waitFor({ state: "hidden" });
    await p.reload();
    await grid.waitFor();
    assert.equal(await dialog.count(), 0);
    await p.goto(
      "/catalog?" +
        new URLSearchParams({ saved: "1", q: winter, connection: "cancelled" }),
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
    await p.goto("/catalog?saved=1&q=кофемашина&sources=Wildberries");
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
