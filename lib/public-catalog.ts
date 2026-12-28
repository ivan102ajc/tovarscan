import { createHash } from "node:crypto";
import { isPhoto } from "./market-links";
import { sectionName } from "./category-index";
import type { Product } from "./types";
const marketplace = "Яндекс Маркет";
const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[1-9]\d{0,19}$/.test(id);
function photo(url: unknown): url is string {
  return (
    typeof url === "string" &&
    /^https:\/\/avatars\.mds\.yandex\.(net|ru)\/get-mpic\/[\w./-]+\/orig$/.test(
      url,
    ) &&
    isPhoto(marketplace, "", url)
  );
}
// Content is untrusted JSON only, never scripts. Join cart, seller, gallery and schema
// by the exact item and variant, never by title, search position or model name.
type Widget = Record<string, unknown>;
const obj = (x: unknown): Widget =>
  x && typeof x === "object" && !Array.isArray(x) ? (x as Widget) : {};
const list = (x: unknown): Widget[] => (Array.isArray(x) ? x.map(obj) : []);
export function parseCategory(html: string, category: string): Product[] {
  const widgets = new Map<string, Map<string, Widget>>();
  for (const match of html.matchAll(
    /<noframes data-apiary="patch">([\s\S]*?)<\/noframes>/g,
  )) {
    let patch: unknown;
    try {
      patch = JSON.parse(match[1]);
    } catch {
      continue;
    }
    for (const [type, group] of Object.entries(obj(obj(patch).widgets))) {
      if (
        ![
          "@light/AddToCartButton",
          "@light/ToggleWishlist",
          "@marketfront/SearchSchemaOrg",
          "@marketfront/SnippetConstructor/SimpleGallery/ImageManager",
        ].includes(type)
      )
        continue;
      const index = widgets.get(type) ?? new Map<string, Widget>();
      for (const [path, widget] of Object.entries(obj(group)))
        index.set(path, obj(widget));
      widgets.set(type, index);
    }
  }
  const schema = [
    ...(widgets.get("@marketfront/SearchSchemaOrg")?.values() ?? []),
  ].flatMap((w) => list(w.items));
  const offers = new Map<string, Product>();
  const updatedAt = new Date().toISOString();
  for (const [key, button] of widgets.get("@light/AddToCartButton") ?? []) {
    const prefix = key.replace(/\/addToCartButton$/, "");
    const cart = obj(button.pendingCartItem),
      params = obj(cart.offerLinkParams),
      amount = obj(cart.price);
    const wish = widgets
      .get("@light/ToggleWishlist")
      ?.get(`${prefix}/toggleWishlist`);
    const { offerId, skuId, productId, businessId, name: title } = cart;
    const { oskuId: sourceId, slug } = params;
    if (
      !wish ||
      !validId(sourceId) ||
      !validId(businessId) ||
      !validId(skuId) ||
      !validId(productId) ||
      typeof slug !== "string" ||
      !/^[a-z0-9-]{1,250}$/.test(slug) ||
      typeof offerId !== "string" ||
      !/^[-\w]{10,64}$/.test(offerId) ||
      params.isAdult !== false ||
      params.waremd5 !== offerId ||
      params.businessId !== businessId ||
      wish.businessId !== businessId ||
      wish.oskuId !== sourceId ||
      wish.skuId !== skuId ||
      wish.productId !== productId ||
      wish.offerId !== offerId ||
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 450 ||
      typeof wish.picture !== "string"
    )
      continue;
    const price = Number(amount.valueFmt),
      cover = wish.picture + "orig";
    if (
      !["RUR", "RUB"].includes(String(amount.currency)) ||
      !Number.isFinite(price) ||
      price <= 0 ||
      price > 100000000 ||
      !photo(cover)
    )
      continue;
    const url = `https://market.yandex.ru/card/${slug}/${sourceId}`;
    const card = schema.find(
      (c) =>
        c.productId === productId &&
        c.sku === skuId &&
        c.url === url &&
        c.image === cover &&
        c.priceCurrency === "RUB",
    );
    if (!card) continue;
    const gallery = widgets
      .get("@marketfront/SnippetConstructor/SimpleGallery/ImageManager")
      ?.get(`${prefix}/gallery/imageManager`);
    const frames = list(obj(gallery?.propsToCreateImages).pictures)
      .filter((p) => p.type === "IMAGE")
      .map((p) => String(obj(p.picture).baseUrl) + "orig")
      .filter(photo);
    const uniqueFrames = frames[0] === cover ? [...new Set(frames)] : [cover];
    const images = uniqueFrames.slice(0, 6);
    const extraGallery =
      uniqueFrames.length > 6 ? uniqueFrames.slice(6) : undefined;
    const traits: Record<string, string> = {};
    if (typeof card.brand === "string" && card.brand.length < 100)
      traits.Бренд = card.brand;
    if (typeof card.description === "string")
      for (const s of card.description.split("; ")) {
        const m = /^([^:<>]{2,62}): ([^<>]{1,240})$/.exec(s);
        if (m && !(m[1] in Object.prototype)) traits[m[1]] = m[2];
      }
    const size = title.match(/, размер ([^,]{1,20})(?:,|$)/i)?.[1];
    if (size) traits.Размер = size;
    const productUrl = `${url}?do-waremd5=${offerId}&buyBoxFallback=disable`;
    const id =
      "online-" +
      createHash("sha256")
        .update(`${businessId}:${sourceId}:${offerId}`)
        .digest("hex")
        .slice(0, 32);
    offers.set(id, {
      id,
      images,
      ...(extraGallery ? { gallery: extraGallery } : {}),
      category,
      title: title.trim().replace(/\s+/g, " "),
      price,
      productUrl,
      sourceId,
      marketplace,
      seller: `Магазин № ${businessId}`,
      updatedAt,
      description: Object.values(traits).slice(0, 3).join(" · ") || category,
      characteristics: category ? { ...traits, Категория: category } : traits,
      keywords: "",
      online: true,
      isSnapshot: true,
      priceNote: "",
      rating:
        typeof card.rating === "number" && card.rating > 0 && card.rating <= 5
          ? card.rating
          : null,
      ratingsCount:
        typeof card.ratingCount === "number" &&
        Number.isSafeInteger(card.ratingCount) &&
        card.ratingCount > 0
          ? card.ratingCount
          : null,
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
    });
  }
  return [...offers.values()];
}
export function categoryUrl(slug: string) {
  return `https://market.yandex.ru/category/${slug}`;
}
export async function fetchCategory(slug: string, timeout = 3900) {
  const section = sectionName(slug);
  if (!section) return [];
  const res = await fetch(categoryUrl(slug), {
    redirect: "manual",
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.timeout(timeout),
  });
  if (
    !res.ok ||
    !res.body ||
    !res.headers.get("content-type")?.includes("text/html")
  ) {
    await res.body?.cancel();
    throw new Error(`HTTP ${res.status}`);
  }
  const reader = res.body.getReader(),
    decoder = new TextDecoder();
  let html = "",
    bytes = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 5_000_000) {
      await reader.cancel();
      throw new Error("Слишком большая страница");
    }
    html += decoder.decode(value, { stream: true });
  }
  html += decoder.decode();
  if (/<title>[^<]*(?:captcha|робот)/i.test(html)) throw new Error("captcha");
  return parseCategory(html, section);
}
