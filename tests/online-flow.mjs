import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const example = JSON.parse(readFileSync("tests/fixtures/search.json", "utf8"));
const [row] = example.items;
const baseURL = "http://127.0.0.1:3220";
for (const type of [chromium, webkit]) {
  const b = await type.launch();
  try {
    const p = await b.newPage({
      baseURL,
      viewport: { width: type === webkit ? 375 : 1400, height: 840 },
    });
    p.setDefaultTimeout(5000);
    const calls = [],
      errors = [];
    p.on("request", (r) => {
      if (r.url().includes("/api/search")) calls.push(r.postDataJSON());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    const l = (s) => p.locator(s);
    await p.goto(
      "/catalog?" +
        new URLSearchParams({ q: example.query, sources: "Wildberries,Ozon" }),
    );
    await l(".product-title").first().waitFor();
    await l(".source-hub")
      .getByText(/Нет ответа: Ozon/)
      .waitFor();
    assert.equal(await l(".product-title").innerText(), row.title);
    assert.equal(await l(".source-direct").getAttribute("href"), row.url);
    assert.equal(await l("[data-offer]").count(), 1);
    assert.deepEqual(calls.map((c) => c.marketplace).sort(), [
      "Ozon",
      "Wildberries",
    ]);
    const id = await l("[data-offer]").getAttribute("data-offer");
    assert.ok(id.startsWith("online-"));
    assert.match(await l(".stars").innerText(), /182 оценки или отзыва/);
    await l(".favorite-button").click();
    await l(".compare-button").click();
    await l(".product-title").click();
    await p.waitForURL(/product\/online-/);
    await p.reload();
    await l(".detail-content h1").waitFor();
    assert.equal(await l(".detail-content h1").innerText(), row.title);
    await p.getByRole("button", { name: "Следить за ценой" }).click();
    await p.goto("/settings");
    await l(".price-rule").waitFor();
    await p.goto("/compare");
    await l(".compare-product").waitFor();
    assert.ok((await l("table").innerText()).includes(row.title));
    await p.goto("/favorites");
    await p.reload();
    await l("[data-offer]").waitFor();
    assert.equal(await l("[data-offer]").getAttribute("data-offer"), id);
    assert.ok((await l("main").innerText()).includes("Фото на площадке"));
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      "✓ только локальный пример PriceAPI: 1 ответ, 1 сбой, товар, обновление, избранное, сравнение и порог цены",
    );
  } finally {
    await b.close();
  }
}
