import { createHash } from "node:crypto";
import type { Product, Marketplace } from "./types";
import { isPhoto, productNumber } from "./market-links";
import { wbPhoto, wbFrameLimit } from "./wb-photos";
import type { SourcePage } from "./priceapi";
export const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const nodes = (v: unknown) => array(v).map(obj);
const one = (v: unknown) => obj(array(v)[0]);
const text = (v: unknown, max = 450) =>
  typeof v === "string" && v.length <= max ? v.trim().replace(/\s+/g, " ") : "";
const digits = (v: unknown) =>
  /^\d{1,24}$/.test(String(v)) &&
  (typeof v === "string" || Number.isSafeInteger(v))
    ? String(v)
    : "";
export const unavailable = (
  reason: SourcePage["reason"] = "unrecognized",
): SourcePage => ({
  reason,
  state: "error",
  items: [],
  more: false,
});
export function pageOf(
  rows: Product[],
  more = false,
  zero = false,
): SourcePage {
  const items = [...new Map(rows.map((p) => [p.id, p])).values()];
  return items.length || zero
    ? { state: "ok", items, more: !!items.length && more }
    : unavailable();
}
function product(
  marketplace: Marketplace,
  productUrl: string,
  name: unknown,
  cost: unknown,
  pictures: unknown[],
  seller: string,
  identity: string,
  rating?: unknown,
): Product | undefined {
  const sourceId = productNumber(marketplace, productUrl),
    title = text(name),
    price = Number(cost);
  if (
    !sourceId ||
    !title ||
    !seller ||
    !Number.isFinite(price) ||
    price <= 0 ||
    price > 100000000
  )
    return;
  const media = [
    ...new Set(
      pictures.filter((v): v is string => isPhoto(marketplace, sourceId, v)),
    ),
  ].slice(0, wbFrameLimit);
  if (!media.length) return;
  const id =
    "online-" +
    createHash("sha256")
      .update(JSON.stringify([marketplace, productUrl, identity]))
      .digest("hex")
      .slice(0, 32);
  return {
    id,
    sourceId,
    title,
    price,
    images: media.slice(0, 6),
    gallery: media.length > 6 ? media.slice(6) : undefined,
    marketplace,
    productUrl,
    seller,
    category: "",
    description: "",
    characteristics: {},
    keywords: "",
    online: true,
    isSnapshot: true,
    priceNote: "",
    updatedAt: new Date().toISOString(),
    rating: Number(rating) > 0 && Number(rating) <= 5 ? Number(rating) : null,
    ratingsCount: null,
    oldPrice: null,
    discount: 0,
    inStock: null,
    days: null,
    deliveryType: "",
    deliveryDate: "",
    returns: "",
    reviews: [],
    reviewsCount: null,
    feedbackCount: null,
  };
}
// AliExpress presents the selected SKU, merchant and gallery in one snippet.
// IDs for domestic sellers carry the source prefix in the product URL.
export function parseAli(html: string, q: string, page: number): SourcePage {
  const raw = html.match(
    /<script id="__AER_DATA__" type="application\/json">(\{[\s\S]*?\})<\/script>/,
  )?.[1];
  if (!raw) return unavailable();
  const queue = nodes(obj(JSON.parse(raw)).widgets);
  for (let i = 0; i < queue.length && i < 1000; i++) {
    const w = queue[i];
    queue.push(...nodes(w.children).slice(0, 1000));
    if (!text(w.widgetId).includes("SearchContextWidget")) continue;
    const props = obj(w.props),
      pagination = obj(props.pagination),
      rows = obj(props.productsFeed).productsV2;
    if (
      !Array.isArray(rows) ||
      pagination.currentPage !== page ||
      text(obj(props.searchQuery).searchText).toLowerCase() !== q.toLowerCase()
    )
      continue;
    const items: Product[] = [];
    for (const row of nodes(rows).slice(0, 60)) {
      const x = obj(row.snippetContainer),
        data = obj(x.itemData),
        p = obj(data.properties),
        k = obj(data.pdpInfo),
        s = obj(k.preloadedData),
        shop = obj(s.store),
        amount = obj(s.price);
      const sku = digits(p.preselectSkuId),
        id = digits(p.id),
        shopUrl = text(shop.url, 1500),
        link = text(k.url, 2000),
        num = productNumber("AliExpress Россия", link);
      const shopId = shopUrl.match(
        /^https:\/\/aliexpress\.ru\/shop\/(\d+)(?:[/?#]|$)/,
      )?.[1];
      if (
        !id ||
        !sku ||
        !shopId ||
        p.isAdult !== false ||
        amount.currency !== "RUB" ||
        !num ||
        !(num === id || num === `${digits(p.sourceId)}_${id}`) ||
        new URL(link).searchParams.get("sku_id") !== sku ||
        !array(p.allSkuIds).includes(sku)
      )
        continue;
      const layer = one(one(one(x.presentations).layoutAreas).layers);
      const gallery = obj(one(one(layer.container).elements).gallery);
      const item = product(
        "AliExpress Россия",
        `https://aliexpress.ru/item/${num}.html?sku_id=${sku}`,
        s.title,
        amount.value,
        array(gallery.images),
        text(shop.name, 180),
        shopId,
        s.rating,
      );
      if (item) {
        item.characteristics["Код варианта"] = sku;
        items.push(item);
      }
    }
    return pageOf(
      items,
      Number(pagination.totalPages) > page,
      !rows.length &&
        pagination.totalPages === 0 &&
        !array(props.errors).length,
    );
  }
  return unavailable();
}
export function parseWildberries(body: string, page: number): SourcePage {
  const root = obj(JSON.parse(body)),
    data = Array.isArray(root.products) ? root : obj(root.data);
  if (!Array.isArray(data.products)) return unavailable();
  const items: Product[] = [];
  for (const p of nodes(data.products).slice(0, 60)) {
    const id = digits(p.id),
      merchant = digits(p.supplierId),
      sizes = nodes(p.sizes),
      count = Number(p.pics);
    if (
      !id ||
      !merchant ||
      !Number.isInteger(count) ||
      count <= 0 ||
      !wbPhoto(id) ||
      p.isAdult === true
    )
      continue;
    const costs = sizes
      .map((s) => obj(s.price).product)
      .filter(
        (v): v is number =>
          typeof v === "number" && Number.isSafeInteger(v) && v > 0,
      );
    if (!costs.length) continue;
    const images = Array.from(
      { length: Math.min(count, wbFrameLimit) },
      (_, i) => wbPhoto(id, i + 1),
    );
    const item = product(
      "Wildberries",
      `https://www.wildberries.ru/catalog/${id}/detail.aspx`,
      p.name,
      Math.min(...costs) / 100,
      images,
      text(p.supplier, 180),
      merchant,
      p.reviewRating,
    );
    if (!item) continue;
    if (new Set(costs).size > 1)
      item.priceNote = "Минимальная цена среди вариантов";
    const labels = [
      ...new Set(
        sizes.map((s) => text(s.origName, 32)).filter((l) => l && l !== "0"),
      ),
    ];
    if (labels.length)
      item.sizes = labels
        .slice(0, 80)
        .map((label) => ({ label, measurements: {} }));
    if (text(p.brand, 100)) item.characteristics.Бренд = text(p.brand, 100);
    items.push(item);
  }
  const total = Number(data.total ?? root.total);
  return pageOf(
    items,
    data.products.length <= 60 && total > page * data.products.length,
    !data.products.length && (data.total === 0 || root.total === 0),
  );
}
// Only the public search ItemList counts. Recommendations outside it are not hits.
export function parseList(m: "Ozon" | "Мегамаркет", html: string): SourcePage {
  const hits: Product[] = [];
  let zero = false;
  for (const match of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    let raw: unknown;
    try {
      raw = JSON.parse(match[1]);
    } catch {
      continue;
    }
    const lists = Array.isArray(raw)
      ? nodes(raw)
      : [obj(raw), ...nodes(obj(raw)["@graph"])];
    for (const l of lists) {
      if (l["@type"] !== "ItemList" || !Array.isArray(l.itemListElement))
        continue;
      if (l.numberOfItems === 0 && !l.itemListElement.length) zero = true;
      for (const row of nodes(l.itemListElement).slice(0, 60)) {
        const p = row["@type"] === "ListItem" ? obj(row.item) : row;
        if (p["@type"] !== "Product") continue;
        for (const offer of Array.isArray(p.offers)
          ? nodes(p.offers)
          : [obj(p.offers)]) {
          if (
            offer["@type"] !== "Offer" ||
            !["RUB", "RUR"].includes(String(offer.priceCurrency))
          )
            continue;
          const link = text(offer.url ?? p.url, 2000),
            source = productNumber(m, link),
            seller = text(obj(offer.seller).name, 180);
          if (!source || (p.url && productNumber(m, p.url) !== source))
            continue;
          const images = (Array.isArray(p.image) ? p.image : [p.image]).map(
            (v) => (typeof v === "string" ? v : obj(v).url),
          );
          const item = product(
            m,
            link,
            p.name,
            offer.price,
            images,
            seller,
            seller,
            obj(p.aggregateRating).ratingValue,
          );
          if (item) hits.push(item);
        }
      }
    }
  }
  return pageOf(hits, false, zero);
}
