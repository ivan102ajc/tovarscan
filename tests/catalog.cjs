const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { existsSync } = require("node:fs");
const root = path.resolve(__dirname, "..");
const { products, marketplaces } = require("../lib/mock-data.ts");
const { marketplaceAdapters } = require("../lib/adapters.ts");
const { searchProducts: search } = require("../lib/search.ts");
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
    const viaAdapter = await marketplaceAdapters[i].search("часы");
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
