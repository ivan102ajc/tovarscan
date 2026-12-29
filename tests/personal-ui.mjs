import { webkit, chromium } from "playwright";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
const sample = JSON.parse(readFileSync("tests/fixtures/search.json", "utf8"));
// In-memory routing preserves browser SameSite/Secure behaviour. The destination
// for every application request is loopback, including the fixed callback URL.
const host = "https://tovarscan.vercel.app";
function local(r, context) {
  return new Promise(async (resolve, reject) => {
    const headers = await r.allHeaders();
    delete headers["accept-encoding"];
    const url = new URL(r.url());
    // WebKit's intercepted requests do not expose Cookie in allHeaders().
    // Copy only this disposable context's test cookie to the loopback app.
    if (!headers.cookie && url.origin === host)
      headers.cookie = (await context.cookies(host))
        .filter((c) => c.name.startsWith("__Host-ts-"))
        .map((c) => c.name + "=" + c.value)
        .join("; ");
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 3221,
        method: r.method(),
        path: url.pathname + url.search,
        headers: { ...headers, host: url.host },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("error", reject);
        res.on("end", () => {
          const h = { ...res.headers };
          delete h.connection;
          delete h["transfer-encoding"];
          if (h["set-cookie"]) h["set-cookie"] = h["set-cookie"].join("\n");
          // Playwright routes only the first hop of a server redirect. Promote
          // each verified 303 to a new, intercepted browser navigation instead.
          if (res.statusCode === 303) {
            const next = new URL(h.location);
            assert.ok(
              next.origin === host || next.origin === "https://priceapi.ru",
            );
            delete h.location;
            delete h["content-length"];
            h["content-type"] = "text/html; charset=utf-8";
            resolve({
              status: 200,
              headers: h,
              body: `<script>location.replace(${JSON.stringify(next.href)})</script>`,
            });
            return;
          }
          resolve({
            status: res.statusCode,
            headers: h,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on("error", reject);
    req.end(r.postDataBuffer());
  });
}
for (const type of [chromium, webkit]) {
  const b = await type.launch();
  const pictures = [],
    requests = [],
    errors = [];
  try {
    const context = await b.newContext({
      viewport: { width: type === webkit ? 375 : 1400, height: 840 },
    });
    const p = await context.newPage();
    p.setDefaultTimeout(7500);
    p.on("pageerror", (e) => errors.push(e.message));
    let example;
    await context.route("**/*", async (route) => {
      const r = route.request(),
        u = new URL(r.url());
      if (
        u.hostname === "basket-52.wbbasket.ru" &&
        u.pathname.includes("/1859943327/images/")
      ) {
        pictures.push(r.url());
        if (u.pathname.includes("/c516x688/")) return route.abort();
        return route.continue();
      }
      if (u.hostname === "ir-20.ozone.ru" && r.resourceType() === "image")
        return route.continue();
      if (u.origin === host) {
        if (u.pathname === "/api/live") return route.abort();
        if (u.pathname === "/api/search") requests.push(r.postDataJSON());
        const reply = await local(r, context);
        if (u.pathname === "/api/search" && r.postDataJSON().query === "проверка фото")
          example = JSON.parse(reply.body.toString()).items[0];
        return route.fulfill(reply);
      }
      if (
        u.origin === "https://priceapi.ru" &&
        u.pathname === "/oauth/authorize"
      ) {
        assert.equal(
          u.searchParams.get("redirect_uri"),
          host + "/api/priceapi/callback",
        );
        const next = new URL(u.searchParams.get("redirect_uri"));
        next.searchParams.set("state", u.searchParams.get("state"));
        next.searchParams.set("code", "local-grant");
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: `<a href="${next.href.replaceAll("&", "&amp;")}">Разрешить в тесте</a>`,
        });
      }
      return route.abort();
    });
    const l = (s) => p.locator(s);
    async function activate(locator) {
      if (type !== webkit) return locator.click();
      await locator.waitFor();
      await locator.evaluate((el) => {
        el.scrollIntoView({ block: "center", inline: "center" });
        const box = el.getBoundingClientRect();
        if (
          !el.contains(
            document.elementFromPoint(
              box.x + box.width / 2,
              box.y + box.height / 2,
            ),
          )
        )
          throw Error("Кнопка перекрыта");
        el.click();
      });
    }
    const button = (name) => p.getByRole("button", { name, exact: true });
    const browse =
      host +
      "/catalog?" +
      new URLSearchParams({ q: sample.query, sources: "Wildberries,Ozon" });
    const winter =
      host +
      "/catalog?" +
      new URLSearchParams({
        saved: "1",
        q: "зимняя куртка",
        sources: "Wildberries,Ozon",
      });
    const settings = p.getByRole("dialog", { name: "Настройки поиска" });
    const openSettings = async () => {
      await activate(l(".access-entry"));
      await settings.waitFor();
    };
    // Opening the optional extension must keep the actual query and not spend quota.
    await p.goto(browse);
    await l('[data-live-pending="0"]').waitFor();
    await activate(button("Расширить поиск"));
    await settings.waitFor();
    assert.equal(await settings.getByRole("link", { name: "Регистрация" }).getAttribute("href"), "https://priceapi.ru/register");
    assert.equal(await settings.locator('input[name=q]').inputValue(), sample.query);
    assert.equal(await settings.locator('input[name=sources]').inputValue(), "Wildberries,Ozon");
    assert.equal(requests.length, 0);
    await activate(button("Закрыть настройки поиска"));
    await context.addCookies([
      {
        name: "__Host-ts-session",
        value: "expired-test-only",
        url: host + "/",
        secure: true,
        httpOnly: true,
      },
    ]);
    await p.goto(winter);
    await l(".access-entry").filter({ hasText: "Настройки поиска" }).waitFor();
    await l("[data-offer]").first().waitFor();
    assert.equal(await l(".source-hub:visible").count(), 0);
    await openSettings();
    await settings.getByText(/Сеанс завершён/).waitFor();
    assert.equal(await l(".access-entry").innerText(), "Настройки поиска");
    assert.equal(await p.getByRole("link", { name: "Регистрация" }).count(), 0);
    await activate(button("Войти через PriceAPI"));
    await activate(p.getByText("Разрешить в тесте"));
    await p.waitForURL(/connection=ready/);
    assert.equal(new URL(p.url()).searchParams.get("q"), "зимняя куртка");
    await button("Искать через PriceAPI").waitFor();
    assert.equal(await settings.count(), 0);
    await l('[data-live-pending="0"]').waitFor();
    assert.match(
      await l(".source-hub:visible").innerText(),
      /Поиск временно недоступен/,
    );
    assert.doesNotMatch(
      await l("main").innerText(),
      /Регистрация|Войти через PriceAPI|Показаны товары из/,
    );
    await openSettings();
    assert.equal(await settings.getByText(/Сеанс завершён/).count(), 0);
    assert.equal(await l(".access-entry").innerText(), "Мой PriceAPI");
    assert.equal(await p.getByRole("link", { name: "Регистрация" }).count(), 0);
    assert.ok(await button("Выйти из PriceAPI").isVisible());
    await settings.getByText(/Остаток бесплатного лимита: 100/).waitFor();
    assert.equal(requests.length, 0);
    await activate(button("Закрыть настройки поиска"));
    await p.goto(browse);
    await button("Искать через PriceAPI").waitFor();
    assert.equal(requests.length, 0);
    assert.equal(await l("[data-search-market]").count(), 2);
    await activate(button("Искать через PriceAPI"));
    await l("[data-offer]").first().waitFor();
    assert.equal(
      await l(".source-direct").first().getAttribute("href"),
      sample.items[0].url,
    );
    await l(".source-info")
      .getByText(/Нет ответа: Ozon/)
      .waitFor();
    assert.deepEqual(requests.map((r) => r.marketplace).sort(), [
      "Ozon",
      "Wildberries",
    ]);
    assert.ok(
      requests.every(
        (v) => v.session && !JSON.stringify(v).includes("local-bearer"),
      ),
    );
    assert.equal(
      await p.evaluate(
        () =>
          document.cookie.includes("ts-session") ||
          JSON.stringify(localStorage).includes("local-bearer"),
      ),
      false,
    );
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    const verifyPhoto = async (locator) => {
      await locator.waitFor();
      await p.waitForFunction(() =>
        Array.from(document.querySelectorAll(".product-image-wrap img")).some(
          (i) => i.complete && i.naturalWidth > 0,
        ),
      );
      assert.ok(
        await locator.evaluate(async (i) => {
          await i.decode();
          return i.naturalWidth > 0;
        }),
      );
    };
    await verifyPhoto(l(".product-image-wrap img").first());
    assert.ok(
      pictures.some((v) => v.includes("/big/1.webp")),
      "Нет перехода к исходному размеру WB",
    );
    await p.reload();
    await button("Искать через PriceAPI").waitFor();
    assert.equal(requests.length, 2);
    await activate(button("Исключить Ozon"));
    await activate(button("Искать через PriceAPI"));
    await l("[data-offer]").first().waitFor();
    assert.equal(requests.length, 3);
    assert.equal(requests.at(-1).marketplace, "Wildberries");
    await p.goto(
      host +
        "/catalog?" +
        new URLSearchParams({ q: "проверка фото", sources: "Ozon" }),
    );
    await activate(button("Искать через PriceAPI"));
    const firstPhoto = l("[data-offer]")
      .first()
      .locator(".product-image-wrap img");
    await verifyPhoto(firstPhoto);
    assert.match(await firstPhoto.getAttribute("src"), /8380557356.jpg$/);
    await l("[data-offer]").last().scrollIntoViewIfNeeded();
    await p.waitForLoadState("networkidle");
    const photos = requests.filter((r) => r.photo);
    assert.ok(photos.length > 0 && photos.length <= 6);
    assert.equal(new Set(photos.map((r) => r.photo)).size, photos.length);
    assert.ok(
      photos.every((r) => Object.keys(r).sort().join() === "photo,session"),
    );
    assert.ok(
      !JSON.stringify(
        await p.evaluate(() => Object.values(localStorage)),
      ).includes(photos[0].photo),
    );
    await activate(l("[data-offer]").first().locator(".favorite-button"));
    await p.goto(host + "/favorites");
    await verifyPhoto(firstPhoto);
    await p.goto(
      host +
        "/catalog?" +
        new URLSearchParams({ q: "проверка фото", sources: "Ozon" }),
    );
    await button("Искать через PriceAPI").waitFor();
    assert.equal(requests.filter((r) => !r.photo).length, 4);
    const option = p.getByRole("checkbox", { name: /Если фото нет/ });
    await openSettings();
    assert.ok(await option.isChecked());
    await activate(option);
    assert.equal(await option.isChecked(), false);
    await p.reload();
    await button("Искать через PriceAPI").waitFor();
    await openSettings();
    assert.equal(
      await option.isChecked(),
      false,
      "Отказ от запросов фото не должен сбрасываться при обновлении вкладки",
    );
    await activate(button("Закрыть настройки поиска"));
    await activate(button("Искать через PriceAPI"));
    await verifyPhoto(firstPhoto);
    await p.waitForLoadState("networkidle");
    assert.equal(requests.filter((r) => r.photo).length, photos.length);
    // Replay the complete record from the offline transport, not a raw
    // snapshot: only the missing marketplace should use the extra search.
    assert.equal(example.marketplace, "Ozon");
    const replay = async (route) => {
      if (route.request().postDataJSON().marketplace !== "Ozon") return route.abort();
      return route.fulfill({ json: { state: "ok", more: false, items: [example] } });
    };
    await context.route("**/api/live", replay);
    await p.goto(browse);
    await l('[data-live-pending="0"]').waitFor();
    await l(`[data-offer="${example.id}"]`).waitFor();
    const previous = requests.length;
    await activate(button("Искать через PriceAPI"));
    await l('[data-personal-pending="0"]').waitFor();
    assert.deepEqual(requests.slice(previous).map((r) => r.marketplace), ["Wildberries"]);
    assert.ok(await l(`[data-offer="${example.id}"]`).isVisible());
    assert.ok(await l("[data-offer]").count() > 1);
    await context.unroute("**/api/live", replay);
    await p.reload();
    await button("Искать через PriceAPI").waitFor();
    assert.equal(requests.length, previous + 1);
    // A temporary throttle is not a depleted balance. While both requests
    // are pending, keep the remaining sites queued. Resume only on a click.
    const markets = ["Wildberries", "Ozon", "Яндекс Маркет", "Мегамаркет", "AliExpress Россия"];
    const calls = [];
    let release, started;
    const gate = new Promise((resolve) => { release = resolve; });
    const running = new Promise((resolve) => { started = resolve; });
    const throttle = async (route) => {
      const info = route.request().postDataJSON();
      calls.push(info.marketplace);
      if (calls.length === 2) started();
      if (calls.length <= 2) {
        await gate;
        return route.fulfill({ json: { state: "busy", more: false, items: [] } });
      }
      return route.fulfill({ json: { state: "ok", more: false, items: [] } });
    };
    await context.route("**/api/search", throttle);
    await p.goto(host + "/catalog?" + new URLSearchParams({ q: "проверка очереди", sources: markets.join(",") }));
    await l('[data-live-pending="0"]').waitFor();
    await activate(button("Искать через PriceAPI"));
    await running;
    release();
    await l('[data-personal-pending="0"]').waitFor();
    assert.equal(calls.length, 2, "Не запускать остальные площадки после ограничения частоты");
    assert.equal(new Set(calls).size, 2);
    assert.doesNotMatch(await l(".source-info").innerText(), /лимит исчерпан/);
    await l(".source-info").getByText(/В очереди приостановлено: 3/).waitFor();
    await activate(button("Повторить через PriceAPI · бесплатный лимит"));
    await l('[data-personal-pending="0"]').waitFor();
    assert.deepEqual(calls.slice(2).sort(), [...markets].sort());
    await context.unroute("**/api/search", throttle);
    // Only the preference survives a reload, never a search authorization.
    const sent = [];
    const observe = async (route) => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({ json: { state: "ok", more: false, items: [] } });
    };
    await context.route("**/api/search", observe);
    await context.route("**/api/live", replay);
    await openSettings();
    const automatic = settings.getByRole("checkbox").first();
    assert.equal(await automatic.isChecked(), false);
    await activate(automatic);
    await activate(button("Закрыть настройки поиска"));
    await p.reload();
    await button("Искать через PriceAPI").waitFor();
    await l('[data-live-pending="0"]').waitFor();
    await openSettings();
    assert.ok(await automatic.isChecked(), "AUTOMATIC_NOT_REMEMBERED");
    assert.equal(sent.length, 0);
    await activate(button("Закрыть настройки поиска"));
    const field = l('header input[name="q"]');
    const submit = async (text) => {
      await field.fill(text);
      await activate(button("Найти"));
      await p.waitForURL((u) => u.searchParams.get("q") === text);
    };
    const expectSearch = async (query, expected) => {
      await l('[data-personal-pending="0"]').waitFor();
      console.log(`batch=${sent.length}`);
      assert.deepEqual(sent.map((r) => r.marketplace).sort(), [...expected].sort());
      assert.ok(sent.every((r) => r.query === query && r.session && r.page === 1 && !r.photo));
      assert.ok(await p.evaluate((sid) => !JSON.stringify(sessionStorage).includes(sid), sent[0].session));
      sent.length = 0;
    };
    await submit("часы");
    await expectSearch("часы", markets);
    assert.ok(await l(`[data-offer="${example.id}"]`).isVisible());
    // The URL and the previous idle marker do not change on a repeat.
    // Observe the next request before waiting for this batch to finish.
    await Promise.all([
      p.waitForRequest((r) => new URL(r.url()).pathname === "/api/search"),
      submit("часы"),
    ]);
    await expectSearch("часы", markets);
    await activate(button("Исключить Ozon"));
    await l('.refinement input[name="q"]').fill("часы Casio");
    await activate(button("Уточнить"));
    await p.waitForURL((u) => u.searchParams.get("q") === "часы Casio");
    await expectSearch("часы Casio", markets.filter((m) => m !== "Ozon"));
    await field.fill("https://www.ozon.ru/search/?text=casio&utm_source=tab-test");
    await activate(button("Найти"));
    await p.waitForURL((u) => u.searchParams.get("q") === "casio");
    await l('[data-live-pending="0"]').waitFor();
    assert.ok(!p.url().includes("tab-test"));
    assert.equal(sent.length, 0);
    await p.goto(browse);
    await l('[data-live-pending="0"]').waitFor();
    await openSettings();
    assert.ok(await automatic.isChecked());
    await activate(automatic);
    await activate(button("Закрыть настройки поиска"));
    await submit("часы");
    await l('[data-live-pending="0"]').waitFor();
    await button("Искать через PriceAPI").waitFor();
    assert.equal(sent.length, 0);
    await context.unroute("**/api/live", replay);
    await context.unroute("**/api/search", observe);
    // Exercise the real session-bound route against the offline MCP transport.
    await p.goto(browse);
    await l('[data-live-pending="0"]').waitFor();
    const consent = p.getByRole("checkbox", { name: /Искать через PriceAPI при отправке/ });
    await activate(consent);
    const manualCount = requests.length;
    await submit(sample.query);
    await l('[data-personal-pending="0"]').waitFor();
    assert.deepEqual(requests.slice(manualCount).map((r) => r.marketplace).sort(), ["Ozon", "Wildberries"]);
    assert.equal(await l(".source-direct").first().getAttribute("href"), sample.items[0].url);
    const before = requests.length;
    await openSettings();
    await activate(button("Выйти из PriceAPI"));
    await p.waitForURL(/connection=off/);
    await openSettings();
    await button("Войти через PriceAPI").waitFor();
    assert.ok(
      !(await context.cookies(host)).some((c) => c.name.includes("ts-session")),
    );
    assert.equal(await l("[data-offer]").count(), 0);
    assert.equal(requests.length, before);
    await activate(button("Войти через PriceAPI"));
    await activate(p.getByText("Разрешить в тесте"));
    await p.waitForURL(/connection=ready/);
    await consent.waitFor();
    assert.equal(await consent.isChecked(), false, "Do not inherit consent on a new login");
    assert.equal(requests.length, before);
    assert.deepEqual(errors, []);
    console.log("AUTO_OK");
    console.log(
      type.name(),
      "✓ изолированная проверка: авторизация, 2 площадки, отказ одной, перезагрузка без запроса, один источник, запасной размер WB, автоматическое фото Ozon, избранное и выход",
    );
  } finally {
    await b.close();
  }
}
