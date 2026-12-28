const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { existsSync } = require("node:fs");
const root = path.resolve(__dirname, "..");
const { products, marketplaces } = require("../lib/mock-data.ts");
const { marketplaceAdapters } = require("../lib/adapters.ts");
const { searchProducts: search } = require("../lib/search.ts");
test("Основная выдача: ссылки на конкретный артикул и фото из той же карточки, без демо", async () => {
  const offers = (
    await Promise.all(marketplaceAdapters.map((a) => a.search("")))
  ).flat();
  const routes = [
    /^www\.wildberries\.ru\/catalog\/(\d+)\/detail\.aspx$/,
    /^www\.ozon\.ru\/product\/.*-(\d+)\/$/,
    /^market\.yandex\.ru\/card\/[^/]+\/(\d+)$/,
    /^megamarket\.ru\/catalog\/details\/.*-(\d+_\d+)\/$/,
    /^aliexpress\.ru\/item\/(\d+)\.html$/,
  ];
  assert.ok(offers.length >= 100);
  assert.equal(new Set(offers.map((p) => p.id)).size, offers.length);
  assert.equal(
    new Set(search(offers, "часы").map((p) => p.marketplace)).size,
    5,
  );
  for (const row of offers) {
    const u = new URL(row.productUrl);
    const match = (u.hostname + u.pathname).match(
      routes[marketplaces.indexOf(row.marketplace)],
    );
    assert.ok(match, row.productUrl);
    assert.equal(match[1], row.sourceId);
    assert.ok(
      row.images.length &&
        row.images.every(
          (src) =>
            src.startsWith(`/offers/${row.id}-`) &&
            existsSync(path.join(root, "public", src)),
        ),
    );
    assert.equal(
      require("../lib/mock-data.ts").getProduct(row.id).productUrl,
      row.productUrl,
    );
    assert.ok(!products.some((p) => p.id === row.id));
    assert.equal(row.reviews.length, 0);
    assert.ok(row.price > 0 || row.price === null);
    assert.ok(search(offers, row.sourceId).some((p) => p.id === row.id));
  }
});
test("Название и фотографии относятся к исходному предложению, а не к одноимённой модели", () => {
  const { offers } = require("../lib/mock-data.ts");
  const source = require("../data/sources.json");
  assert.equal(offers.length, Object.keys(source).length);
  for (const p of offers) {
    const proof = source[p.id];
    const url = new URL(p.productUrl);
    assert.equal(p.title, proof.title, p.id);
    assert.equal(p.images.length, proof.photos.length, p.id);
    assert.ok(
      proof.photos.every((photo) => new URL(photo).protocol === "https:"),
    );
    if (p.marketplace === "Wildberries") {
      assert.ok(proof.page.endsWith(`/${p.sourceId}/info/ru/card.json`));
      assert.ok(
        proof.photos.every((photo) => photo.includes(`/${p.sourceId}/images/`)),
      );
    } else if (p.marketplace === "Яндекс Маркет") {
      assert.ok(url.searchParams.get("do-waremd5"));
      assert.equal(url.searchParams.get("buyBoxFallback"), "disable");
    } else if (p.marketplace === "AliExpress Россия") {
      assert.match(url.searchParams.get("sku_id"), /^\d+$/);
    } else assert.equal(proof.page, p.productUrl);
    if (p.price === null) assert.equal(p.discount, 0);
  }
  const casio = offers.find((p) => p.id === "wb72344854");
  assert.ok(casio.description.includes("MRW-200H-7E"));
  assert.ok(search(offers, "MRW-200H-7E").some((p) => p.id === casio.id));
});
test("Каждый фильтр ограничивает выдачу по своему полю", () => {
  const { filterOffers, defaults } = require("../lib/filters.ts");
  const cases = {
    stock: (p) => p.inStock,
    sale: (p) => p.discount > 0,
    free: (p) => p.isFreeDelivery,
    reviews: (p) => p.reviewsCount > 0,
    fresh: (p) => p.isNew,
    pickup: (p) => /пункт/i.test(p.deliveryType),
    courier: (p) => /курьер/i.test(p.deliveryType),
  };
  for (const [key, predicate] of Object.entries(cases))
    assert.deepEqual(
      filterOffers(products, { ...defaults, [key]: true }).map((p) => p.id),
      products.filter(predicate).map((p) => p.id),
    );
  for (const [k, v] of [
    ["Механизм", "Кварцевые"],
    ["Операционная система", "Android"],
    ["Размер", "XL"],
    ["Продавец", "TimeStore"],
    ["GPS", "Да"],
    ["Бренд", "Casio"],
  ]) {
    const filtered = filterOffers(products, {
      ...defaults,
      facets: { [k]: [v] },
    });
    assert.ok(
      filtered.length > 0 &&
        filtered.every(
          (p) => (k === "Продавец" ? p.seller : p.characteristics[k]) === v,
        ),
      k,
    );
  }
  const limits = {
    min: "4000",
    max: "18000",
    rating: "4.5",
    days: "2",
    count: "200",
    discount: "10",
  };
  const result = filterOffers(products, { ...defaults, ...limits });
  assert.ok(
    result.length &&
      result.every(
        (p) =>
          p.days <= 2 &&
          p.rating >= 4.5 &&
          p.price >= 4000 &&
          p.price <= 18000 &&
          p.reviewsCount >= 200 &&
          p.discount >= 10,
      ),
  );
});
test("Запросы, опечатки и бюджет", () => {
  for (const q of ["чсаы", "часыы", "наручные часы"])
    assert.equal(search(products, q).length, 60, q);
  assert.equal(search(products, "телефон").length, 15);
  for (const q of [
    "часы мужские",
    "часы женские",
    "смарт-часы",
    "часы Casio",
    "электронные часы",
    "спортивные часы",
    "кварцевые часы",
    "часы до 5000 рублей",
    "зимнюю куртку",
    "5G",
    "наушники",
  ])
    assert.ok(search(products, q).length > 0, q);
  assert.ok(
    search(products, "часы до 5000 рублей").every(
      (p) => p.price <= 5000 && p.category === "Часы",
    ),
  );
  assert.equal(search(products, "абракадабра").length, 0);
  const delivery = search(products, "", "delivery");
  assert.ok(delivery.every((p, i) => !i || p.days >= delivery[i - 1].days));
});
test("Предложения не объединяются, ссылки указывают на нужный источник", async () => {
  const hosts = [
    "wildberries.ru",
    "ozon.ru",
    "market.yandex.ru",
    "megamarket.ru",
    "aliexpress.ru",
  ];
  assert.equal(new Set(products.map((p) => p.id)).size, products.length);
  for (const [i, m] of marketplaces.entries()) {
    const items = products.filter((p) => p.marketplace === m);
    assert.ok(items.length >= 20);
    assert.equal(items.filter((p) => p.category === "Часы").length, 12);
    for (const row of items) {
      assert.equal(
        new URL(row.productUrl).hostname.replace(/^www\./, ""),
        hosts[i],
      );
      assert.ok(
        row.images.every((url) => existsSync(path.join(root, "public", url))),
      );
    }
    const viaAdapter = await marketplaceAdapters[i].search("часы", true);
    assert.equal(viaAdapter.length, 12);
    assert.ok(
      viaAdapter.every((p) => p.category === "Часы" && p.marketplace === m),
    );
  }
  assert.equal(search(products, "часы").length, 60);
  assert.equal(
    search(
      products.filter((p) => marketplaces.slice(0, 2).includes(p.marketplace)),
      "часы",
    ).length,
    24,
  );
  console.log(
    "Каталог:",
    products.length,
    Object.fromEntries(
      marketplaces.map((m) => [
        m,
        products.filter((p) => p.marketplace === m).length,
      ]),
    ),
  );
});
test("Сведения из названия участвуют в сравнении; артикул не подменяет модель", () => {
  const { offers } = require("../lib/mock-data.ts");
  const phone = offers.find((p) => p.sourceId === "229362594555641856");
  assert.equal(phone.characteristics["Объём памяти"], "64 ГБ");
  assert.equal(phone.characteristics["Оперативная память"], "4 ГБ");
  for (const p of offers)
    assert.notEqual(p.sourceId, p.characteristics.Модель, p.id);
});
test("Первая строка общего запроса показывает разные источники без потери предложений", () => {
  const { offers } = require("../lib/mock-data.ts");
  const result = search(offers, "часы");
  assert.equal(new Set(result.slice(0, 5).map((r) => r.marketplace)).size, 5);
  const cheapest = search(offers, "часы", "cheap");
  assert.equal(
    cheapest[0].price,
    Math.min(...result.map((p) => p.price ?? Infinity)),
  );
  assert.equal(cheapest.at(-1).price, null);
  assert.ok(
    search(offers, "часы до 5000 рублей").every(
      (p) => p.price !== null && p.price <= 5000,
    ),
  );
  assert.deepEqual(
    result.map((p) => p.id).sort(),
    cheapest.map((p) => p.id).sort(),
  );
});
test("Модель находится с пробелами и без, цифры из разных полей не склеиваются", () => {
  const { offers } = require("../lib/mock-data.ts");
  const ids = (q) =>
    search(offers, q)
      .map((p) => p.id)
      .sort();
  assert.ok(ids("JBL Tune 520BT").length >= 4);
  assert.deepEqual(ids("JBL Tune 520 BT"), ids("JBL Tune 520BT"));
  assert.deepEqual(ids("JBL Tune520BT"), ids("JBL Tune 520BT"));
  assert.ok(ids("Casio MRW200H7E").includes("wb72344854"));
  assert.equal(ids("JBL Tune 520BT 999999").length, 0);
});
