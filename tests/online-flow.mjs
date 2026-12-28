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
    const first = l(".product-image-wrap img").first();
    const decoded = async (target) => {
      await target.waitFor();
      assert.ok(
        await target.evaluate(async (el) => {
          await el.decode();
          return el.complete && el.naturalWidth > 0 && el.naturalHeight > 0;
        }),
      );
    };
    await decoded(first);
    assert.equal(await first.getAttribute("loading"), "eager");
    assert.equal(await first.getAttribute("fetchpriority"), "high");
    assert.match(
      await first.getAttribute("src"),
      /\/1859943327\/images\/c516x688\/1.webp$/,
    );
    await clickVisible(l(".favorite-button"));
    await clickVisible(l(".compare-button"));
    await clickVisible(l(".product-title"));
    await p.waitForURL(/product\/online-/);
    await p.reload();
    await l(".detail-content h1").waitFor();
    assert.equal(await l(".detail-content h1").innerText(), row.title);
    await decoded(l(".main-img img"));
    await clickVisible(p.getByRole("button", { name: "Следить за ценой" }));
    await p.goto("/settings");
    await decoded(l(".price-rule img"));
    await p.goto("/compare");
    await decoded(l(".compare-product img"));
    assert.ok((await l("table").innerText()).includes(row.title));
    await p.goto("/favorites");
    await p.reload();
    await l("[data-offer]").waitFor();
    assert.equal(await l("[data-offer]").getAttribute("data-offer"), id);
    await decoded(first);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      "✓ только локальный пример PriceAPI: 1 ответ, 1 сбой; фото с CDN до клика, после обновления, в избранном, сравнении и пороге цены",
    );
  } finally {
    await b.close();
  }
}
