const test = require("node:test");
const assert = require("node:assert/strict");
const { offers } = require("../lib/offers.ts");
const { filterOffers, defaults } = require("../lib/filters.ts");
const { searchProducts } = require("../lib/search.ts");
test("Артикул WB: размерная сетка с мерками, не остатки; фильтр и поиск по каждому размеру", () => {
  const jacket = offers.find((p) => p.sourceId === "506527461");
  assert.equal(jacket.sizes?.length, 15);
  assert.equal(jacket.inStock, null);
  assert.equal(jacket.sizes.find((x) => x.label === "M").measurements.RU, "48");
  for (const size of ["M", "XL", "11XL"]) {
    const hits = filterOffers(offers, {
      ...defaults,
      facets: { Размер: [size] },
    });
    assert.ok(hits.includes(jacket));
    assert.ok(!hits.includes(offers.find((p) => p.sourceId === "6063471355")));
    assert.ok(searchProducts(offers, `куртка ${size}`).includes(jacket));
  }
  assert.equal(
    filterOffers([jacket], { ...defaults, facets: { Размер: ["XXXS"] } })
      .length,
    0,
  );
  assert.equal(jacket.images.length, 2);
  assert.ok(jacket.gallery?.length > 2);
  assert.ok(jacket.gallery.every((url) => url.includes("/506527461/images/")));
});
test("Поиск по фото: у каждой обложки есть собственный ключ и миниатюра", async () => {
  const { photoKey } = require("../lib/photo.ts");
  const sharp = require("node:module").createRequire(
    require.resolve("next/package.json"),
  )("sharp");
  const image = await sharp("public/matches.png").metadata();
  assert.equal(image.width, 256);
  assert.equal(image.height, Math.ceil(offers.length / 16) * 16);
  assert.deepEqual(
    offers.map((p) => photoKey(p.images[0])),
    offers.map((p) => p.id),
  );
});
test("Гостевой каталог: реальные фото, цены и характеристики без входа", () => {
  for (const q of ["кофемашина", "ноутбук"]) {
    const cards = searchProducts(offers, q);
    assert.ok(cards.length > 0, q);
    assert.ok(
      cards.some(
        (p) =>
          p.isSnapshot &&
          p.price > 0 &&
          p.images[0].startsWith("/offers/") &&
          p.seller &&
          Object.keys(p.characteristics).length > 2,
      ),
      q,
    );
  }
});
test("Публичная категория: фото и цена относятся к одной позиции и продавцу", () => {
  const { parseCategory } = require("../lib/public-catalog.ts");
  const widgets = structuredClone(require("./fixtures/category.json"));
  const parse = () =>
    parseCategory(
      '<noframes data-apiary="patch">' +
        JSON.stringify({ widgets }) +
        "</noframes>",
      "Кофемашины",
    );
  const [row] = parse();
  assert.equal(row.price, 38556);
  assert.equal(row.sourceId, "5421128190");
  assert.equal(row.characteristics.Давление, "15 бар");
  assert.equal(row.images.length, 2);
  const wish = widgets["@light/ToggleWishlist"]["/item/toggleWishlist"];
  wish.businessId = "0";
  assert.deepEqual(parse(), []);
  wish.businessId = "7190498";
  wish.picture = "https://invalid.test/";
  assert.deepEqual(parse(), []);
});
test("Публичная категория сохраняет полную проверенную галерею предложения", () => {
  const { parseCategory } = require("../lib/public-catalog.ts");
  const widgets = structuredClone(require("./fixtures/category.json"));
  const gallery =
    widgets["@marketfront/SnippetConstructor/SimpleGallery/ImageManager"][
      "/item/gallery/imageManager"
    ].propsToCreateImages.pictures;
  for (let i = gallery.length; i < 8; i++)
    gallery.push({
      type: "IMAGE",
      picture: {
        baseUrl: `https://avatars.mds.yandex.net/get-mpic/19803269/pic${i}distinct/`,
      },
    });
  const [row] = parseCategory(
    '<noframes data-apiary="patch">' +
      JSON.stringify({ widgets }) +
      "</noframes>",
    "Кофемашины",
  );
  assert.equal(row.images.length, 6);
  assert.equal(row.gallery.length, 2);
  assert.ok(row.images.at(-1).includes("pic5"));
  assert.ok(row.gallery[0].includes("pic6distinct"));
  assert.ok(row.gallery[1].includes("pic7distinct"));
  assert.ok(row.gallery.every((url) => url.endsWith("orig")));
});
test("Гостевые карточки учитывают уточнения запроса, а не только категорию", () => {
  const { parseCategory } = require("../lib/public-catalog.ts");
  const widgets = structuredClone(require("./fixtures/category.json"));
  const [row] = parseCategory(
    '<noframes data-apiary="patch">' +
      JSON.stringify({ widgets }) +
      "</noframes>",
    "Кофемашины",
  );
  const guest = { ...row, online: true, guestSource: "kofemashiny" };
  assert.equal(searchProducts([guest], "кофемашина").length, 1);
  assert.equal(searchProducts([guest], "кофемашина 15 бар").length, 1);
  assert.equal(searchProducts([guest], "кофемашина 999 бар").length, 0);
});
test("Ссылки гостевых карточек: только допустимый ключ без токенов, поисковых запросов и чужих артикулов", () => {
  const { productPath } = require("../lib/mock-data.ts");
  const { parseWb } = require("../lib/wb-guest.ts");
  const p = parseWb("506527461", require("./fixtures/wb-card.json"));
  const url = "/product/" + p.id;
  assert.equal(
    productPath({ ...p, guestSource: "wb-506527461" }),
    url + "?guest=wb-506527461",
  );
  for (const guestSource of [
    "wb-577312866",
    "../priceapi",
    "utyugi",
    "https://invalid.test",
    "wb-506527461?token=test",
    undefined,
  ])
    assert.equal(productPath({ ...p, guestSource }), url);
  assert.equal(
    productPath({ ...p, marketplace: "Яндекс Маркет", guestSource: "utyugi" }),
    url + "?guest=utyugi",
  );
  assert.equal(
    productPath({ ...offers[0], guestSource: "utyugi" }),
    "/product/" + offers[0].id,
  );
});
test("Гостевой запрос: только определённая категория или артикул выбранной площадки", async () => {
  const { guestKey } = require("../lib/public-sections.ts");
  assert.equal(guestKey("кофемашина", ["Яндекс Маркет"], []), "kofemashiny");
  assert.equal(guestKey("кофемашина", ["Ozon"], []), "");
  assert.equal(
    guestKey(
      "кофемашина",
      ["Яндекс Маркет"],
      searchProducts(offers, "кофемашина"),
    ),
    "",
  );
  assert.equal(guestKey("WB 577312866", ["Wildberries"], []), "wb-577312866");
  assert.equal(
    guestKey("https://invalid.test", ["Wildberries", "Яндекс Маркет"], []),
    "",
  );
  const { GET } = require("../app/api/guest/[key]/route.ts");
  assert.equal(
    (
      await GET(new Request("https://example.test/"), {
        params: Promise.resolve({ key: "unknown" }),
      })
    ).status,
    404,
  );
});
test("Гостевая карточка WB: все кадры артикула и описание сохраняются при повторном открытии", () => {
  const { parseWb } = require("../lib/wb-guest.ts");
  const { decodeOnline } = require("../lib/stored-offer.ts");
  const original = require("./fixtures/wb-card.json");
  const data = {
    ...original,
    description: "Проверка сохранения описания от продавца.",
  };
  const card = parseWb(String(data.nm_id), data);
  const saved = decodeOnline(JSON.stringify(card));
  assert.equal(
    saved.images.length + (saved.gallery?.length || 0),
    data.media.photo_count,
  );
  assert.ok(saved.gallery.at(-1).endsWith("/506527461/images/big/21.webp"));
  assert.equal(saved.sellerDescription, data.description);
  for (const bad of [
    {
      gallery: [
        saved.gallery[0].replace("506527461/images", "111111111/images"),
      ],
    },
    { images: card.images.slice(0, 1) },
    { gallery: [...Array(1000).fill(saved.gallery[0])] },
    { gallery: ["https://invalid.test/0.webp"] },
  ]) {
    assert.equal(
      decodeOnline(JSON.stringify({ ...card, ...bad })).gallery,
      undefined,
    );
  }
  assert.equal(
    decodeOnline(JSON.stringify({ ...card, sellerDescription: {} }))
      .sellerDescription,
    undefined,
  );
});
test("По артикулу WB: только тот же товар, размеры сохраняются в деталях без выдуманной цены", () => {
  const { parseWb } = require("../lib/wb-guest.ts");
  const { decodeOnline } = require("../lib/stored-offer.ts");
  const data = require("./fixtures/wb-card.json");
  assert.equal(parseWb("1234567", data), null);
  const p = parseWb(String(data.nm_id), data);
  assert.equal(p.price, null);
  assert.equal(p.inStock, null);
  assert.equal(p.images.length, 6);
  assert.ok(p.images.every((s) => s.includes("/506527461/images/")));
  assert.equal(decodeOnline(JSON.stringify(p)).sizes[2].measurements.RU, "48");
  assert.deepEqual(
    decodeOnline(JSON.stringify({ ...p, sizes: [{ label: {} }] }))?.sizes,
    undefined,
  );
});
test("Каталог площадки: незнакомый товар по категории без отправки текста пользователя", () => {
  const { resolveSection, sectionName } = require("../lib/category-index.ts");
  assert.equal(resolveSection("перчатки красные"), "perchatki");
  assert.equal(resolveSection("умная колонка"), "umnyye-kolonki");
  assert.equal(resolveSection("телефон +7 999 111 11 11"), "");
  assert.equal(sectionName("not-valid-category"), undefined);
  assert.equal(sectionName("umnyye-kolonki"), "Умные колонки");
  assert.equal(sectionName("constructor"), undefined);
});
test("Запросы по типу товара не включают аксессуары, в названии которых упоминается устройство", () => {
  for (const [q, cat] of [
    ["ноутбук", "Ноутбуки"],
    ["мышка", "Мыши"],
    ["монитор", "Мониторы"],
  ]) {
    const results = searchProducts(offers, q);
    assert.ok(
      results.length > 0 && results.every((p) => p.category === cat),
      q,
    );
  }
  assert.ok(searchProducts(offers, "рюкзак для ноутбука").length > 0);
});
