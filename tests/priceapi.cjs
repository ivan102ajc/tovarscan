const test = require("node:test");
const assert = require("node:assert/strict");
const { offers, marketplaces } = require("../lib/mock-data.ts");
// Selected, unmodified examples from https://priceapi.ru/docs, not a live feed.
const example = require("./fixtures/search.json");
const notes = {
  url: "https://www.wildberries.ru/catalog/2094244110/detail.aspx",
  title: "Зип худи на молнии с капюшоном",
  seller: "KALINA KRASSUS",
  details: {
    image:
      "https://basket-55.wbbasket.ru/vol20942/part2094244/2094244110/images/big/1.webp",
    brand: "KRASSUS",
    sku: "2094244110",
    categories: ["Одежда", "Толстовки"],
    specs: [{ name: "Состав", value: "хлопок; полиэстер" }],
  },
};
test("PriceAPI: карточка из примера документации, а не из подборки", () => {
  const { parsePage } = require("../lib/priceapi.ts");
  const result = parsePage("Wildberries", example.query, 1, example);
  assert.equal(result.state, "ok");
  assert.equal(result.more, true);
  assert.equal(result.items.length, 1);
  const [p] = result.items,
    [row] = example.items;
  assert.equal(p.price, row.price);
  assert.equal(p.oldPrice, row.old_price);
  assert.equal(p.title, row.title);
  assert.equal(p.seller, row.seller);
  assert.equal(p.sourceId, "1859943327");
  assert.equal(p.inStock, true);
  assert.equal(p.updatedAt, example.checked_at);
  assert.equal(p.reviewsCount, null);
  assert.equal(p.feedbackCount, row.reviews);
  assert.deepEqual(p.images, [
    "https://basket-52.wbbasket.ru/vol18599/part1859943/1859943327/images/big/1.webp",
  ]);
  assert.ok(!offers.some((o) => o.id === p.id));
  assert.ok(p.online);
  assert.equal(p.productUrl, row.url);
  for (const field of [
    { site: "ozon.ru" },
    { page: 2 },
    { query: "другой" },
    { items: null },
  ])
    assert.equal(
      parsePage("Wildberries", example.query, 1, { ...example, ...field })
        .state,
      "error",
    );
});
test("Пять сайтов: проверяем точное предложение, разные URL и продавцов, безопасное кодирование", () => {
  const {
    productNumber,
    marketplaceSearch,
    siteFor,
  } = require("../lib/market-links.ts");
  const { parsePage } = require("../lib/priceapi.ts");
  const query = "телефон A+B 128 ГБ & цвет=#2";
  for (const m of marketplaces) {
    const link = new URL(marketplaceSearch(m, query));
    assert.deepEqual([...link.searchParams.values()], [query]);
    assert.equal(link.hostname.replace(/^www\./, ""), siteFor(m));
    assert.equal(productNumber(m, link.href), undefined);
    for (const p of offers.filter((o) => o.marketplace === m))
      assert.equal(productNumber(m, p.productUrl), p.sourceId, p.id);
    const input = offers
      .filter((o) => o.marketplace === m)
      .map((o) => ({
        url: o.productUrl,
        title: o.title,
        price: o.price,
        currency: "RUB",
        seller: o.seller,
      }));
    // A real page cannot exceed 200 entries. Exercise the whole catalogue across pages.
    const ids = new Set();
    for (let i = 0; i < input.length; i += 200) {
      const output = parsePage(m, query, 1 + i / 200, {
        ...example,
        page: 1 + i / 200,
        site: siteFor(m),
        query,
        items: input.slice(i, i + 200),
      });
      output.items.forEach((o) => ids.add(o.id));
    }
    assert.equal(ids.size, input.length);
    if (input.length > 200)
      assert.equal(
        parsePage(m, query, 1, {
          ...example,
          site: siteFor(m),
          query,
          items: input.slice(0, 201),
        }).state,
        "error",
      );
  }
  const item = example.items[0];
  const run = (items) =>
    parsePage("Wildberries", example.query, 1, { ...example, items });
  const result = run([
    item,
    item,
    { ...item, seller: "Другой продавец" },
    { ...item, url: item.url + "?size=1" },
    { ...item, url: item.url.replace(".ru/", ".ru.invalid/") },
    { ...item, url: "javascript:alert(1)" },
  ]);
  assert.equal(result.items.length, 3);
  assert.equal(result.state, "partial");
  assert.equal(run([{ ...item, currency: "USD" }]).items[0].price, null);
  assert.equal(run([{ ...item, price: null }]).items[0].discount, 0);
  assert.equal(run([]).state, "ok");
  assert.equal(run([]).more, false);
});
test("Запросы только с разрешённым ключом, без утечки, с раздельными статусами", async () => {
  const { createProvider } = require("../lib/priceapi.ts");
  const config = { PRICEAPI_ENABLED: "1", PRICEAPI_KEY: "local-test-only" };
  const requests = [];
  const transport = async (url, options) => {
    requests.push([url, options]);
    return new Response(JSON.stringify(example), { status: 200 });
  };
  for (const inactive of [
    {},
    { PRICEAPI_KEY: config.PRICEAPI_KEY },
    { PRICEAPI_ENABLED: "1" },
  ]) {
    const off = createProvider(inactive, transport);
    assert.equal(off.enabled, false);
    assert.equal(
      (await off.search("Wildberries", example.query, 1)).state,
      "disabled",
    );
  }
  assert.equal(requests.length, 0);
  const api = createProvider(config, transport);
  const [a, b] = await Promise.all([
    api.search("Wildberries", example.query, 1),
    api.search("Wildberries", example.query, 1),
  ]);
  assert.equal(a.state, "ok");
  assert.equal(a.items.length, 1);
  assert.deepEqual(a, b);
  assert.deepEqual(await api.search("Wildberries", example.query, 1), a);
  assert.equal(requests.length, 1);
  const [url, opt] = requests[0];
  assert.equal(url, "https://priceapi.ru/v1/search");
  assert.equal(opt.method, "POST");
  assert.equal(opt.redirect, "error");
  assert.equal(new Headers(opt.headers).get("X-Api-Key"), config.PRICEAPI_KEY);
  const body = JSON.parse(opt.body);
  assert.equal(body.query, example.query);
  assert.equal(body.site, example.site);
  assert.equal(body.page, 1);
  assert.ok(!JSON.stringify(a).includes(config.PRICEAPI_KEY));
  assert.ok(!opt.body.includes(config.PRICEAPI_KEY));
  for (const [status, state] of [
    [401, "auth"],
    [402, "limit"],
    [429, "limit"],
    [202, "pending"],
    [503, "error"],
    [422, "error"],
  ]) {
    const source = createProvider(
      config,
      async () => new Response(null, { status }),
    );
    const result = await source.search("Ozon", "стул", 1);
    assert.equal(result.state, state);
    assert.deepEqual(result.items, []);
  }
  const failure = createProvider(config, async () => {
    throw new Error("test timeout");
  });
  assert.equal((await failure.search("Ozon", "стул", 1)).state, "error");
});
test("Фотографии и характеристики только с той же страницы, по отдельному разрешению", async () => {
  const { createProvider } = require("../lib/priceapi.ts");
  const config = { PRICEAPI_ENABLED: "1", PRICEAPI_KEY: "local-test-only" };
  const requests = [];
  const make = (details, cfg) =>
    createProvider(cfg, async (url, opt) => {
      const body = JSON.parse(opt.body);
      requests.push(body);
      return Response.json(
        url.endsWith("/details") ? details : { ...example, items: [notes] },
      );
    }).search("Wildberries", example.query, 1);
  const basic = await make(notes, config);
  assert.equal(requests.length, 1);
  assert.deepEqual(basic.items[0].images, [notes.details.image]);
  config.PRICEAPI_DETAILS_PER_PAGE = "1";
  const found = await make(notes, config);
  assert.equal(requests.length, 3);
  assert.equal(requests.at(-1).url, notes.url);
  assert.deepEqual(found.items[0].images, [notes.details.image]);
  assert.equal(found.items[0].category, "Толстовки");
  assert.equal(found.items[0].characteristics.Состав, "хлопок; полиэстер");
  for (const bad of [
    { ...notes, url: example.items[0].url },
    { ...notes, seller: "не тот" },
    { ...notes, details: { image: "https://invalid.example/photo.png" } },
    {
      ...notes,
      details: {
        image:
          "https://basket-55.wbbasket.ru/vol20942/part2094244/2094244111/images/big/1.webp",
      },
    },
  ]) {
    const result = await make(bad, config);
    assert.deepEqual(result.items[0].images, [notes.details.image]);
    assert.equal(result.items[0].category, "");
  }
});
test("Маршрут открыт только для поиска по поддерживаемой площадке, без ключа не делает платных запросов", async () => {
  const { POST } = require("../app/api/search/route.ts");
  const send = (b, origin = "https://shop.test") =>
    POST(
      new Request("https://shop.test/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin },
        body: JSON.stringify(b),
      }),
    );
  const value = { marketplace: "Wildberries", query: "кофемашина", page: 1 };
  for (const bad of [
    { marketplace: "other.test" },
    { query: "   " },
    { query: "x".repeat(161) },
    { page: 51 },
    { page: 0 },
    { page: 1.6 },
    { page: "1" },
    { query: [] },
    { query: "a".repeat(5000) },
  ])
    assert.ok([400, 413].includes((await send({ ...value, ...bad })).status));
  assert.equal((await send(value, "https://other.test")).status, 403);
  const forwarded = new Request("http://localhost:3220/api/search", {
    method: "POST",
    headers: {
      host: "127.0.0.1:3220",
      origin: "http://127.0.0.1:3220",
      "content-type": "application/json",
    },
    body: "{}",
  });
  assert.equal((await POST(forwarded)).status, 400);
  if (process.env.PRICEAPI_ENABLED !== "1" || !process.env.PRICEAPI_KEY) {
    const r = await send(value);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), {
      state: "disabled",
      items: [],
      more: false,
    });
  }
});
test("Онлайн-выдачу не отсекает словарь пяти категорий, бюджет и сортировка действуют", () => {
  const { parsePage } = require("../lib/priceapi.ts");
  const { searchProducts, remoteQuery } = require("../lib/search.ts");
  const [p] = parsePage("Wildberries", example.query, 1, example).items;
  assert.equal(searchProducts([p], "ноутбуки до 30 000 рублей").length, 1);
  assert.equal(searchProducts([p], "ноутбуки до 28 000 рублей").length, 0);
  assert.equal(remoteQuery("ноутбуки до 30 000 рублей"), "ноутбуки");
  assert.equal(remoteQuery("от 1500 руб. пылесос до 2400 ₽"), "пылесос");
  assert.equal(
    remoteQuery("Плата MSI B650 + Ryzen 7"),
    "Плата MSI B650 + Ryzen 7",
  );
  assert.equal(remoteQuery("до 1000 рублей"), "");
});
test("Хранилище не заменяет сохранённые карточки ссылками с чужих сайтов", () => {
  const { parsePage } = require("../lib/priceapi.ts");
  const { decodeOnline } = require("../lib/stored-offer.ts");
  const [p] = parsePage("Wildberries", example.query, 1, example).items;
  assert.deepEqual(decodeOnline(JSON.stringify(p)), p);
  for (const bad of [
    { productUrl: "https://invalid.example/item/1" },
    { productUrl: "javascript:alert(0)" },
    { images: ["https://example.com/image.jpg"] },
    { seller: {} },
    { sourceId: "123" },
    { characteristics: { brand: {} } },
    { price: "100" },
    { rating: "5" },
    { id: "wb72344854" },
  ])
    assert.equal(decodeOnline(JSON.stringify({ ...p, ...bad })), null);
  assert.equal(decodeOnline("incorrect JSON"), null);
});

test("Сразу видна фотография своего артикула WB без запроса подробностей", () => {
  const { parsePage } = require("../lib/priceapi.ts");
  const sources = require("../data/sources.json");
  const wb = offers.filter((p) => p.marketplace === "Wildberries");
  const result = parsePage("Wildberries", example.query, 1, {
    ...example,
    items: wb.map((p) => ({ url: p.productUrl, title: p.title })),
  });
  assert.equal(result.items.length, wb.length);
  wb.forEach((p, i) =>
    assert.equal(
      result.items[i].images[0],
      sources[p.id].photos[0],
      p.sourceId,
    ),
  );
});

test("Снимки из ответа площадки и точного совпадения сохраняются, чужие продавцы, варианты и домены — нет", () => {
  const { parsePage } = require("../lib/priceapi.ts");
  const { siteFor } = require("../lib/market-links.ts");
  const sources = require("../data/sources.json");
  for (const m of marketplaces) {
    const p = offers.find((v) => v.marketplace === m),
      [image] = sources[p.id].photos;
    const row = { url: p.productUrl, title: p.title, seller: p.seller };
    const load = (extra = {}) =>
      parsePage(m, example.query, 1, {
        ...example,
        site: siteFor(m),
        items: [{ ...row, ...extra }],
      }).items[0].images;
    const other = { seller: "Другой магазин" };
    assert.equal(load()[0], image, m);
    if (m === "Wildberries") {
      assert.deepEqual(load({ image: notes.details.image }), [image]);
      continue;
    }
    assert.deepEqual(load(other), []);
    assert.deepEqual(
      load({
        url:
          p.productUrl + (p.productUrl.includes("?") ? "&" : "?") + "sku_id=10",
      }),
      [],
    );
    for (const payload of [
      { image },
      { details: { images: [image] } },
      { image_url: image.slice(6) },
      { pictures: [{ url: image }] },
      { thumbnail: image },
    ])
      assert.deepEqual(load({ ...other, ...payload }), [image], m);
    assert.deepEqual(
      load({
        ...other,
        images: [
          "data:abc",
          "https://invalid.example/photo.png",
          notes.details.image,
          "https://x:***@ir.ozone.ru/page",
        ],
      }),
      [],
    );
    assert.deepEqual(load({ ...other, images: [image, image] }), [image]);
  }
});

test("Сохранённые раньше результаты WB получают обложку своего артикула без нового поиска", () => {
  const { decodeOnline } = require("../lib/stored-offer.ts");
  const { parsePage } = require("../lib/priceapi.ts");
  const [p] = parsePage("Wildberries", example.query, 1, example).items;
  assert.deepEqual(
    decodeOnline(JSON.stringify({ ...p, images: [] })).images,
    p.images,
  );
});

test("Снимок из подробностей привязан к исходному продавцу и варианту", () => {
  const { detailPhotos } = require("../lib/priceapi.ts");
  const p = offers.find(
    (v) =>
      v.marketplace === "Яндекс Маркет" &&
      v.seller &&
      v.productUrl.includes("do-waremd5"),
  );
  const image = require("../data/sources.json")[p.id].photos[0];
  const d = { url: p.productUrl, seller: p.seller, details: { image } };
  assert.deepEqual(detailPhotos(p, d), [image]);
  for (const change of [
    { seller: "Ещё магазин" },
    { seller: null },
    { url: p.productUrl + "&sku_id=200" },
    { url: p.productUrl.split("?")[0] },
    { details: { image: "https://example.net/not-your-photo" } },
  ])
    assert.deepEqual(detailPhotos(p, { ...d, ...change }), []);
});
