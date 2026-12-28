import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const baseURL = process.env.SITE || "http://127.0.0.1:3218";
for (const type of [chromium, webkit]) {
  const b = await type.launch();
  try {
    const mobile = type === webkit;
    const p = await b.newPage({
      baseURL,
      viewport: { width: mobile ? 390 : 1376, height: 900 },
      locale: "ru-RU",
      colorScheme: "light",
    });
    p.setDefaultTimeout(13000);
    const errors = [],
      calls = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("request", (req) => {
      const u = new URL(req.url());
      if (u.pathname === "/api/search" || u.hostname === "priceapi.ru")
        calls.push(u.pathname);
    });
    const width = async () =>
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        p.url(),
      );
    const l = (s) => p.locator(s);
    const visibleText = (s) => s.replace(/\s+/g, " ").trim();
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
    for (const q of ["кофемашина", "ноутбук", "зимняя куртка"]) {
      await p.goto("/catalog?saved=1&q=" + encodeURIComponent(q), {
        waitUntil: "domcontentloaded",
      });
      await l("[data-offer]").first().waitFor();
      assert.doesNotMatch(
        await l("main").innerText(),
        /Регистрация|Войти через PriceAPI/,
      );
      assert.equal(await l(".source-hub:visible").count(), 0);
      assert.ok(
        await l("[data-offer] .product-image-wrap img")
          .first()
          .evaluate(async (img) => {
            await img.decode();
            return (
              img.naturalWidth > 100 &&
              img.loading === "eager" &&
              img.getAttribute("fetchpriority") === "high"
            );
          }),
      );
      if (q !== "зимняя куртка")
        assert.match(await l("[data-offer] .price").first().innerText(), /₽/);
      await width();
    }
    console.log(
      type.name(),
      "✓ предложения с обложками сразу, без экрана входа",
    );
    await p.goto("/catalog?saved=1&q=506527461", {
      waitUntil: "domcontentloaded",
    });
    await l(".product-title").first().waitFor();
    const sizes = l('[data-offer="wb506527461"] select[aria-label="Размер"]');
    assert.ok(
      await sizes.isVisible(),
      "Размеры артикула должны быть доступны в плитке",
    );
    await sizes.selectOption("M");
    await p.waitForFunction(
      () => document.querySelector(".tile-size")?.value === "M",
    );
    const title = l(".product-title").first();
    await title.evaluate((a) => a.scrollIntoView({ block: "center" }));
    if (type === webkit)
      await title.evaluate((a) => {
        const box = a.getBoundingClientRect();
        if (
          document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          ) !== a
        )
          throw Error("Ссылка карточки перекрыта");
        a.click();
      });
    else await title.click();
    await l(".detail-content").waitFor();
    const chosen = l(".size-options [aria-pressed=true]");
    assert.equal(await chosen.innerText(), "M");
    assert.match(await l(".measurements").innerText(), /48/);
    await clickVisible(
      l(".size-options").getByRole("button", { name: "XL", exact: true }),
    );
    await p.reload({ waitUntil: "domcontentloaded" });
    await p
      .getByRole("button", { name: "XL", exact: true, pressed: true })
      .waitFor();
    assert.match(await l(".measurements").innerText(), /52/);
    assert.equal(await l(".thumbs button").count(), 21);
    await clickVisible(l(".thumbs button").nth(2));
    await p.waitForFunction(
      () =>
        document
          .querySelector(".main-img img")
          ?.src.includes("/506527461/images/big/3.webp") &&
        document.querySelector(".main-img img")?.naturalWidth > 0,
    );
    await width();
    const toggle = p.getByRole("button", { name: "Включить чёрную тему" });
    assert.ok(await toggle.isVisible(), "Нет переключателя чёрной темы");
    await clickVisible(toggle);
    const black = () =>
      p.waitForFunction(
        () =>
          getComputedStyle(document.body).backgroundColor === "rgb(0, 0, 0)",
      );
    await black();
    await p.waitForFunction(
      () =>
        getComputedStyle(
          document.querySelector(".size-options [aria-pressed=true]"),
        ).backgroundColor === "rgb(192, 246, 89)",
    );
    assert.equal(
      await l(".header-search input")
        .first()
        .evaluate((i) => getComputedStyle(i).backgroundColor),
      "rgba(0, 0, 0, 0)",
    );
    await p.reload({ waitUntil: "domcontentloaded" });
    await black();
    await p.goto("/catalog?saved=1&q=часы", { waitUntil: "domcontentloaded" });
    await black();
    await width();
    await clickVisible(
      p.getByRole("button", { name: "Включить светлую тему" }),
    );
    await p.waitForFunction(
      () =>
        getComputedStyle(document.body).backgroundColor ===
        "rgb(255, 255, 255)",
    );
    console.log(type.name(), "✓ чёрная тема переживает обновление и переходы");
    if (process.env.LIVE_GUEST === "1") {
      for (const [q, source] of [
        ["577312866", "Wildberries"],
        ["утюг", "Яндекс Маркет"],
        ["перчатки", "Яндекс Маркет"],
      ]) {
        const response = p.waitForResponse(
          (r) => new URL(r.url()).pathname === "/api/live",
        );
        await p.goto(
          "/catalog?" + new URLSearchParams({ q, sources: source }),
          { waitUntil: "domcontentloaded" },
        );
        const res = await response;
        assert.equal(res.status(), 200);
        const { items } = await res.json();
        assert.ok(items.length > 0, `${q}: площадка не вернула карточек`);
        const card = l("[data-offer^=online-]").first();
        await card.waitFor();
        const id = await card.getAttribute("data-offer"),
          item = items.find((r) => r.id === id);
        assert.equal(item.marketplace, source);
        assert.equal(
          await card.locator(".source-direct").getAttribute("href"),
          item.productUrl,
        );
        await card
          .locator("img")
          .first()
          .evaluate((img) => img.decode());
        await clickVisible(card.locator(".product-title"));
        await l(".detail-content").waitFor();
        await p.reload();
        await l(".detail-content").waitFor();
        assert.equal(
          visibleText(await l(".detail-content h1").innerText()),
          visibleText(item.title),
        );
        const shared = new URL(p.url());
        if (source === "Wildberries")
          assert.equal(shared.searchParams.get("guest"), `wb-${q}`);
        else assert.ok(shared.hash.startsWith("#card="));
        assert.equal(
          await l(".thumbs button").count(),
          item.images.length + (item.gallery?.length || 0),
        );
        if (item.sellerDescription)
          assert.equal(
            await l(".seller-description").textContent(),
            item.sellerDescription,
          );
        // New browser, no local storage, account, cookies or previous results.
        const receiver = await b.newPage({
          baseURL,
          viewport: p.viewportSize(),
          locale: "ru-RU",
        });
        receiver.setDefaultTimeout(13000);
        receiver.on("pageerror", (e) => errors.push(e.message));
        const guestCalls = [];
        receiver.on("request", (r) => {
          const u = new URL(r.url());
          if (u.pathname === "/api/search" || u.hostname === "priceapi.ru")
            calls.push(u.pathname);
          if (
            u.pathname.startsWith("/api/guest/") ||
            u.pathname === "/api/public-card"
          )
            guestCalls.push(u.pathname);
        });
        try {
          await receiver.goto(shared.href, { waitUntil: "domcontentloaded" });
          await receiver.locator(".detail-content h1").waitFor();
          assert.equal(
            visibleText(
              await receiver.locator(".detail-content h1").innerText(),
            ),
            visibleText(item.title),
          );
          assert.equal(
            await receiver
              .locator(".detail-content a[target=_blank]")
              .first()
              .getAttribute("href"),
            item.productUrl,
          );
          await receiver.locator(".main-img img").evaluate((i) => i.decode());
          await receiver.reload();
          await receiver.locator(".detail-content h1").waitFor();
          assert.deepEqual(guestCalls, [
            source === "Wildberries"
              ? `/api/guest/wb-${q}`
              : "/api/public-card",
          ]);
          if (q === "утюг") {
            shared.pathname =
              "/product/online-00000000000000000000000000000000";
            await receiver.goto(shared.href);
            await receiver
              .getByRole("heading", {
                name: "Не удалось загрузить это предложение",
              })
              .waitFor();
            assert.equal(await receiver.locator(".detail-content").count(), 0);
          }
        } finally {
          await receiver.close();
        }
        await width();
        console.log(
          type.name(),
          q,
          items.length,
          "без входа, переход по ссылке в другом браузере и обновление",
        );
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(calls, []);
    console.log(
      type.name(),
      "✓ сетка, замеры, размеры, сохранение, дополнительные фотографии",
    );
  } finally {
    await b.close();
  }
}
