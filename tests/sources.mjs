import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const data = JSON.parse(readFileSync("lib/snapshot.json", "utf8"));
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
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const checkWidth = async () =>
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        page.url(),
      );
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
    const cards = l("[data-offer]");
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await checkWidth();
    assert.equal(await cards.count(), 10);
    assert.equal(await l('[data-offer] img[src^="/offers/"]').count(), 10);
    for (const row of data
      .filter((r) => r.category === "Часы")
      .filter(
        (r, i, rows) =>
          rows.findIndex((o) => o.marketplace === r.marketplace) === i,
      )) {
      await page.goto("/catalog?saved=1&q=" + row.sourceId);
      await page.waitForLoadState("networkidle");
      assert.equal(await cards.count(), 1, row.id);
      assert.equal(await cards.first().getAttribute("data-offer"), row.id);
      assert.equal(await l(".product-title").first().textContent(), row.title);
      assert.equal(
        await l(".product-image-wrap img").first().getAttribute("src"),
        `/offers/${row.id}-0.webp`,
      );
      assert.ok(
        await l(".product-image-wrap img")
          .first()
          .evaluate((i) => i.naturalWidth > 100),
      );
      assert.equal(
        await l(".source-direct").first().getAttribute("href"),
        row.productUrl,
      );
      await clickVisible(l(".product-title").first());
      await l(".detail-content").waitFor();
      await checkWidth();
      assert.equal(await l(".detail-content h1").textContent(), row.title);
      assert.equal(
        await l('.detail-content a[target="_blank"]')
          .first()
          .getAttribute("href"),
        row.productUrl,
      );
      assert.ok(
        (await l(".detail-content").textContent()).includes(row.sourceId),
      );
      assert.ok(
        !(await l(".detail-content").textContent()).includes("Примеры отзывов"),
      );
      if (row.price == null)
        assert.ok(!(await l(".price").innerText()).includes("₽"));
    }
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");
    const rendered = await cards.evaluateAll((els) =>
      els.map((card) => ({
        id: card.dataset.offer,
        title: card.querySelector(".product-title")?.textContent,
        url: card.querySelector(".source-direct")?.getAttribute("href"),
        photo: card.querySelector("img")?.getAttribute("src"),
        market: card.querySelector(".marketplace-badge")?.textContent,
        price: card
          .querySelector(".price strong")
          ?.textContent?.replace(/\s/g, ""),
      })),
    );
    const byId = (a, b) => a.id.localeCompare(b.id);
    assert.deepEqual(
      rendered.sort(byId),
      data
        .map((p) => ({
          id: p.id,
          title: p.title,
          url: p.productUrl,
          photo: `/offers/${p.id}-0.webp`,
          market: p.marketplace,
          price: p.price == null ? "Ценанаплощадке" : `${p.price}₽`,
        }))
        .sort(byId),
    );
    await page.goto("/catalog?saved=1&q=JBL+Tune+520BT");
    await page.waitForLoadState("networkidle");
    assert.deepEqual(
      (
        await cards.evaluateAll((els) => els.map((e) => e.dataset.offer))
      ).sort(),
      data
        .filter((p) => /JBL Tune 520BT/i.test(p.title))
        .map((p) => p.id)
        .sort(),
    );
    assert.ok((await cards.count()) >= 4);
    assert.equal(
      new Set(await l(".marketplace-badge").allTextContents()).size,
      2,
    );
    await checkWidth();
    await page.goto("/catalog?demo=1&q=часы");
    await l(".demo-notice").waitFor();
    assert.equal(await cards.count(), 60);
    await page.goto("/catalog?saved=1&q=часы");
    await page.waitForLoadState("networkidle");
    const ids = await cards.evaluateAll((els) =>
      els.map((e) => e.dataset.offer),
    );
    assert.deepEqual(
      ids.sort(),
      data
        .filter((p) => p.category === "Часы")
        .map((p) => p.id)
        .sort(),
    );
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      baseURL,
      ids.length,
      "часов, 5 площадок, артикул → фото → карточка → URL, демо отдельно",
    );
  } finally {
    await browser.close();
  }
}
