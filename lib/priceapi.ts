import sources from "../data/sources.json";
import { offers } from "./offers";
import { wbPhoto } from "./wb-photos";
import { createHash } from "node:crypto";
import type { Marketplace, Product } from "./types";
import { siteFor, productNumber, isPhoto } from "./market-links";

export type SourcePage = {
  scope?: "category";
  nextPage?: number;
  resume?: "text" | "general";
  reason?:
    | "challenge"
    | "denied"
    | "redirect"
    | "timeout"
    | "unrecognized"
    | "network"
    | "busy"
    | "browser"
    | "oversize"
    | "upstream";
  state:
    | "ok"
    | "partial"
    | "error"
    | "disabled"
    | "pending"
    | "busy"
    | "timeout"
    | "unverified"
    | "limit"
    | "auth"
    | "plan";
  cost?: number;
  tickets?: Record<string, string>;
  photo?: { id: string; images: string[] };
  items: Product[];
  more: boolean;
};
export const emptyPage = (state: SourcePage["state"]): SourcePage => ({
  state,
  items: [],
  more: false,
});
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max = 240) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const positive = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
const originals: Record<string, { photos: string[] }> = sources;
const archivedPhotos = new Map(
  offers.map((p) => [
    JSON.stringify([p.marketplace, p.productUrl, p.seller]),
    originals[p.id]?.photos,
  ]),
);
function photos(m: Marketplace, id: string, row: Record<string, unknown>) {
  const result = new Set<string>();
  for (const entry of [row, row.details]) {
    if (!object(entry)) continue;
    for (const field of [
      entry.image,
      entry.image_url,
      entry.imageUrl,
      entry.picture,
      entry.photo,
      entry.photo_url,
      entry.thumbnail,
      entry.thumbnail_url,
      entry.images,
      entry.image_urls,
      entry.photos,
      entry.pictures,
    ]) {
      for (const value of Array.isArray(field) ? field.slice(0, 12) : [field]) {
        const path = object(value) ? (value.url ?? value.src) : value;
        if (typeof path !== "string") continue;
        const url = path.startsWith("//") ? "https:" + path : path;
        if (isPhoto(m, id, url)) result.add(url);
        if (result.size === 6) return [...result];
      }
    }
  }
  return [...result];
}
function asOffer(
  m: Marketplace,
  row: unknown,
  updatedAt: string,
): Product | undefined {
  if (!object(row) || typeof row.url !== "string") return;
  const sourceId = productNumber(m, row.url),
    title = text(row.title, 500);
  if (!sourceId || !title) return;
  const seller = text(row.seller),
    brand = text(row.brand);
  const identity = JSON.stringify([m, row.url, seller]);
  let images = photos(m, sourceId, row);
  if (!images.length) {
    const cover = m === "Wildberries" ? wbPhoto(sourceId) : undefined;
    images = cover
      ? [cover]
      : photos(m, sourceId, { images: archivedPhotos.get(identity) });
  }
  const price = row.currency === "RUB" ? positive(row.price) : null,
    old = positive(row.old_price);
  const oldPrice = price && old && old > price ? old : null;
  const key = createHash("sha256").update(identity).digest("hex").slice(0, 32);
  const rating = positive(row.rating);
  return {
    id: `online-${key}`,
    sourceId,
    title,
    online: true,
    isSnapshot: true,
    price,
    oldPrice,
    discount: price && oldPrice ? Math.round((1 - price / oldPrice) * 100) : 0,
    priceNote: "Цена в поиске площадки",
    rating: rating && rating <= 5 ? rating : null,
    reviews: [],
    reviewsCount: null,
    feedbackCount:
      typeof row.reviews === "number" &&
      Number.isSafeInteger(row.reviews) &&
      row.reviews >= 0
        ? row.reviews
        : null,
    productUrl: row.url,
    marketplace: m,
    seller,
    category: "",
    keywords: brand,
    images,
    characteristics: brand ? { Бренд: brand } : {},
    description: brand || `Артикул ${sourceId}`,
    inStock:
      row.stock === "in_stock"
        ? true
        : row.stock === "out_of_stock"
          ? false
          : null,
    deliveryDate: "",
    deliveryType: "",
    returns: "",
    days: null,
    updatedAt,
  };
}
export function parsePage(
  m: Marketplace,
  query: string,
  page: number,
  data: unknown,
): SourcePage {
  if (
    !object(data) ||
    data.site !== siteFor(m) ||
    data.query !== query ||
    data.page !== page ||
    !Array.isArray(data.items) ||
    data.items.length > 200 ||
    typeof data.checked_at !== "string" ||
    !Number.isFinite(Date.parse(data.checked_at))
  )
    return emptyPage("error");
  const unique = new Map<string, Product>();
  let skipped = false;
  for (const row of data.items) {
    const p = asOffer(m, row, data.checked_at);
    if (p) unique.set(p.id, p);
    else skipped = true;
  }
  const items = [...unique.values()];
  if (data.items.length && !items.length) return emptyPage("error");
  const more =
    page < 50 &&
    data.items.length > 0 &&
    (typeof data.total !== "number" || data.total > data.items.length * page);
  return { state: skipped ? "partial" : "ok", items, more };
}
// PriceAPI strips tracking and sorts parameters; never drop seller/variant parameters.
function normalized(value: string) {
  const u = new URL(value);
  u.hash = "";
  for (const k of Array.from(u.searchParams.keys()))
    if (/^(utm_.*|gclid|yclid|fbclid)$/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.href;
}
export function detailPhotos(
  p: Pick<Product, "marketplace" | "productUrl" | "seller">,
  data: unknown,
) {
  const id = productNumber(p.marketplace, p.productUrl);
  if (
    !id ||
    !object(data) ||
    typeof data.url !== "string" ||
    productNumber(p.marketplace, data.url) !== id ||
    normalized(data.url) !== normalized(p.productUrl) ||
    !object(data.details) ||
    (p.seller && text(data.seller) !== p.seller)
  )
    return [];
  return photos(p.marketplace, id, data.details);
}
function enrich(p: Product, data: unknown) {
  if (
    !object(data) ||
    data.url !== p.productUrl ||
    !object(data.details) ||
    !p.sourceId
  )
    return;
  if (p.seller && text(data.seller) !== p.seller) return;
  const d = data.details;
  const images = detailPhotos(p, data);
  if (images.length) p.images = images;
  if (Array.isArray(d.categories)) p.category = text(d.categories.at(-1), 100);
  if (p.category) p.characteristics.Категория = p.category;
  if (text(d.brand)) p.characteristics.Бренд ||= text(d.brand);
  if (Array.isArray(d.specs))
    for (const spec of d.specs.slice(0, 24)) {
      if (!object(spec)) continue;
      const k = text(spec.name, 65),
        v = text(spec.value, 170);
      if (
        !k ||
        !v ||
        k in p.characteristics ||
        [
          "Продавец",
          "Цена",
          "Площадка",
          "Доставка",
          "Рейтинг",
          "Отзывы",
          "Артикул",
        ].includes(k)
      )
        continue;
      p.characteristics[k] = v;
    }
}
type Env = {
  PRICEAPI_ENABLED?: string;
  PRICEAPI_KEY?: string;
  PRICEAPI_DETAILS_PER_PAGE?: string;
};
// A process-local guard, not a distributed spending limit. Never retry quota errors.
export function createProvider(env: Env, transport: typeof fetch = fetch) {
  const key = env.PRICEAPI_KEY?.trim() || "";
  const enabled = env.PRICEAPI_ENABLED === "1" && !!key;
  const cache = new Map<string, { until: number; value: SourcePage }>();
  const pending = new Map<string, Promise<SourcePage>>();
  const starts: number[] = [];
  async function request(
    path: "search" | "details",
    body: Record<string, unknown>,
  ) {
    const now = Date.now();
    while (starts.length && starts[0] <= now - 60000) starts.shift();
    if (starts.length >= 25) return { state: "limit" } as const;
    starts.push(now);
    const response = await transport("https://priceapi.ru/v1/" + path, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10500),
      headers: {
        "X-Api-Key": key,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ ...body, max_age: 600, wait: 8 }),
    });
    if (response.status !== 200) {
      await response.body?.cancel();
      const state =
        response.status === 202
          ? "pending"
          : response.status === 401
            ? "auth"
            : [402, 429].includes(response.status)
              ? "limit"
              : "error";
      return { state } as const;
    }
    if (!response.body) return { state: "error" } as const;
    const reader = response.body.getReader(),
      chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1_500_000) {
        await reader.cancel();
        return { state: "error" } as const;
      }
      chunks.push(value);
    }
    return {
      state: "ok",
      data: JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown,
    } as const;
  }
  async function load(
    m: Marketplace,
    query: string,
    page: number,
  ): Promise<SourcePage> {
    const response = await request("search", { site: siteFor(m), query, page });
    if (response.state !== "ok") return emptyPage(response.state);
    const result = parsePage(m, query, page, response.data);
    const count = Number(env.PRICEAPI_DETAILS_PER_PAGE);
    if (Number.isInteger(count) && count > 0) {
      await Promise.allSettled(
        result.items.slice(0, Math.min(count, 3)).map(async (p) => {
          const details = await request("details", { url: p.productUrl });
          if (details.state === "ok") enrich(p, details.data);
        }),
      );
    }
    return result;
  }
  async function search(
    m: Marketplace,
    query: string,
    page: number,
  ): Promise<SourcePage> {
    if (!enabled) return emptyPage("disabled");
    if (
      !query.trim() ||
      query.length > 160 ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > 50
    )
      return emptyPage("error");
    const id = JSON.stringify([m, query, page]);
    const hit = cache.get(id);
    if (hit && hit.until > Date.now()) return hit.value;
    const active = pending.get(id);
    if (active) return active;
    if (pending.size >= 10) return emptyPage("limit");
    const work = load(m, query, page)
      .catch(() => emptyPage("error"))
      .then((value) => {
        pending.delete(id);
        if (value.state === "ok" || value.state === "partial") {
          if (cache.size >= 64) cache.delete(cache.keys().next().value!);
          cache.set(id, { until: Date.now() + 300000, value });
        }
        return value;
      });
    pending.set(id, work);
    return work;
  }
  return { enabled, search };
}
