const { test } = require("node:test");
const assert = require("node:assert/strict");
const { markets, marketplaceSearch } = require("../lib/market-links.ts");
const q = "клавиатура Keychron K2 + G & Pro";
test("Текстовый поиск отправляет исходную модель на пять разных площадок, без кэша и авторизации", async () => {
  const { liveSearch } = require("../lib/live-search.ts");
  const seen = [];
  const get = async (url, init) => {
    seen.push([String(url), init]);
    return new Response("Недоступно", { status: 403 });
  };
  for (const m of markets) {
    const r = await liveSearch(m, q, 1, get, async (url) => {
      seen.push([url]);
      throw Error();
    });
    assert.equal(r.state, "error");
    assert.equal(r.items.length, 0);
  }
  assert.equal(seen.length, 5);
  assert.equal(new Set(seen.map(([s]) => new URL(s).hostname)).size, 5);
  for (const [url, i] of seen) {
    const u = new URL(url);
    assert.ok([...u.searchParams.values()].includes(q));
    if (i) {
      assert.equal(i.cache, "no-store");
      assert.equal(i.credentials, "omit");
      assert.equal(i.redirect, "manual");
    }
  }
});
function marketPage(title, page = 1) {
  const widgets = structuredClone(require("./fixtures/category.json"));
  if (title) {
    widgets["@light/AddToCartButton"]["/item/addToCartButton"].pendingCartItem.name = title;
    widgets["@marketfront/SearchSchemaOrg"]["/searchSchemaOrg"].items[0].name = title;
  }
  return new Response(
    `<noframes data-apiary="patch">${JSON.stringify({ widgets })}</noframes>` +
      `"itemsPerPage":8,"pageCount":30,"hasNextPage":true,"page":${page},`,
    { headers: { "content-type": "text/html" } },
  );
}

test("Категория Маркета: каждый запрос получает свежую страницу без авторизации и архива", async () => {
  const { liveSearch } = require("../lib/live-search.ts");
  const seen = [];
  const get = async (url, init) => {
    seen.push([String(url), init]);
    return marketPage();
  };
  for (const q of ["кофемашина", "Кофемашины"]) {
    const r = await liveSearch(markets[2], q, 1, get);
    assert.equal(r.scope, "category");
    assert.equal(r.state, "ok");
    assert.equal(r.items.length, 1);
    assert.equal(r.items[0].price, 38556);
    assert.ok(r.items[0].images.length);
    assert.equal(r.items[0].guestSource, undefined);
  }
  assert.equal(seen.length, 2);
  for (const [url, init] of seen) {
    assert.equal(url, "https://market.yandex.ru/category/kofemashiny");
    assert.equal(init.cache, "no-store");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "manual");
  }
  assert.equal((await liveSearch(markets[2], "кофемашина", 2, get)).state, "error");
});

test("Витрина модели строится из запроса, другая модель и аксессуары не попадают в выдачу", async () => {
  const { liveSearch } = require("../lib/live-search.ts");
  const seen = [];
  const search = (model, title) => liveSearch(markets[2], `Logitech MX Master ${model}`, 1, async (url) => {
    seen.push(String(url));
    return marketPage(title);
  });
  for (const model of ["3S", "4"]) {
    const title = `Мышь беспроводная Logitech MX Master ${model}, серый`;
    const r = await search(model, title);
    assert.deepEqual(r.items.map((p) => p.title), [title]);
    assert.equal(seen.at(-1), `https://market.yandex.ru/category/myshi-logitech-mx-master-${model.toLowerCase()}`);
  }
  for (const bad of ["Мышь Logitech MX Master 3", "Чехол для Logitech MX Master 3S", "Мышь Logitech MX Master 3SE"]) {
    assert.deepEqual((await search("3S", bad)).items, []);
  }
  assert.equal(seen.length, 5);
});

test("Новый поиск той же модели снова читает площадку, страница 2 не подменяется первой", async () => {
  const { liveSearch } = require("../lib/live-search.ts");
  const widgets = require("./fixtures/category.json");
  let count = 0;
  const get = async (url) => {
    count++;
    assert.equal(new URL(url).searchParams.get("text"), q);
    return new Response(
      '<noframes data-apiary="patch">' +
        JSON.stringify({ widgets }) +
        '</noframes>"itemsPerPage":8,"pageCount":30,"hasNextPage":true,"page":1,',
      { headers: { "content-type": "text/html" } },
    );
  };
  for (let n = 0; n < 2; n++) {
    const r = await liveSearch(markets[2], q, 1, get);
    assert.equal(r.state, "ok");
    assert.equal(r.items.length, 1);
    assert.equal(r.more, true);
    assert.ok(r.items[0].online);
  }
  assert.equal(count, 2);
  assert.equal((await liveSearch(markets[2], q, 2, get)).state, "error");
});
test("Гостевой маршрут отвергает подмену домена, токен, чужой origin и неверную страницу до сети", async () => {
  const { POST } = require("../app/api/live/route.ts");
  const req = (data, origin = "https://tovarscan.vercel.app") =>
    POST(
      new Request("https://tovarscan.vercel.app/api/live", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({
          marketplace: markets[0],
          query: q,
          page: 1,
          ...data,
        }),
      }),
    );
  for (const data of [
    { marketplace: "https://example.org/" },
    { session: "x" },
    { query: " " },
    { query: "a".repeat(161) },
    { page: 0 },
    { page: 12 },
    { page: 2.5 },
  ])
    assert.equal((await req(data)).status, 400);
  assert.equal((await req({}, "https://example.org")).status, 403);
});
test("Карточка по гостевой ссылке открывается без поискового запроса, смена артикула или подписи не принимается", async () => {
  const { publicCard, readPublicCard } = require("../lib/personal.ts");
  const { parseCategory } = require("../lib/public-catalog.ts");
  const widgets = require("./fixtures/category.json");
  const [item] = parseCategory(
    '<noframes data-apiary="patch">' +
      JSON.stringify({ widgets }) +
      "</noframes>",
    "",
  );
  const ticket = await publicCard(item);
  assert.ok(ticket.length > 0);
  assert.deepEqual(
    await readPublicCard(item.id, ticket),
    JSON.parse(JSON.stringify(item)),
  );
  assert.equal(
    await readPublicCard("online-" + "0".repeat(32), ticket),
    undefined,
  );
  assert.equal(
    await readPublicCard(item.id, "xx" + ticket.slice(2)),
    undefined,
  );
});
test("Ответ с проверкой посетителя отличается от тайм-аута и пустой выдачи, без публикации ответа площадки", async () => {
  const { liveSearch } = require("../lib/live-search.ts");
  for (const [get, reason] of [
    [async () => new Response("no", { status: 403 }), "denied"],
    [
      async () =>
        new Response("<title>Вы не робот?</title>", {
          headers: { "content-type": "text/html" },
        }),
      "challenge",
    ],
    [
      async () => {
        throw new DOMException("secret", "TimeoutError");
      },
      "timeout",
    ],
    [
      async () =>
        new Response("unknown", { headers: { "content-type": "text/html" } }),
      "unrecognized",
    ],
  ]) {
    const row = await liveSearch(markets[2], q, 1, get);
    assert.equal(row.state, "error");
    assert.equal(row.reason, reason);
    assert.equal(JSON.stringify(row).includes("secret"), false);
  }
});
