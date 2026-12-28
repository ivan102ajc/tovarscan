import { createHash } from "node:crypto";
import { wbPhoto, wbFrameLimit } from "./wb-photos";
import type { Product, SizeOption } from "./types";
const text = (v: unknown, limit = 120) =>
  typeof v === "string" && v.trim().length <= limit ? v.trim() : "";
const field = (v: unknown) =>
  text(v, 65) && !(text(v) in Object.prototype) ? text(v) : "";
export function parseWb(id: string, data: unknown): Product | null {
  if (!data || typeof data !== "object") return null;
  const card = data as {
    nm_id?: number;
    imt_name?: string;
    description?: string;
    subj_name?: string;
    selling?: { supplier_id?: number; brand_name?: string };
    media?: { photo_count?: number };
    options?: { name: string; value: string }[];
    sizes_table?: {
      details_props?: string[];
      values?: { tech_size?: string; details?: string[] }[];
    };
  };
  const cover = wbPhoto(id),
    title = text(card.imt_name, 340),
    sellerId = card.selling?.supplier_id,
    total = card.media?.photo_count;
  if (
    !cover ||
    String(card.nm_id) !== id ||
    !title ||
    !sellerId ||
    !Number.isSafeInteger(sellerId) ||
    sellerId <= 0 ||
    !total ||
    !Number.isInteger(total) ||
    total < 1
  )
    return null;
  const category = text(card.subj_name) || "Другие товары";
  const characteristics: Record<string, string> = { Категория: category };
  const brand = text(card.selling?.brand_name);
  if (brand) characteristics.Бренд = brand;
  if (Array.isArray(card.options))
    for (const item of card.options.slice(0, 55)) {
      const key = field(item?.name),
        value = text(item?.value, 350);
      if (key && value) characteristics[key] = value;
    }
  const sizes: SizeOption[] = [],
    table = card.sizes_table;
  if (Array.isArray(table?.values) && Array.isArray(table.details_props))
    for (const row of table.values.slice(0, 80)) {
      const label = text(row?.tech_size, 32);
      if (
        !label ||
        label === "0" ||
        !Array.isArray(row.details) ||
        sizes.some((o) => o.label === label)
      )
        continue;
      const measurements: Record<string, string> = {};
      for (const [i, name] of table.details_props.slice(0, 20).entries()) {
        const key = field(name),
          v = text(row.details[i]);
        if (key && v) measurements[key] = v;
      }
      sizes.push({ label, measurements });
    }
  // Only the first six images rotate on hover. Keep the rest for the detail view.
  const frames = Array.from({ length: Math.min(wbFrameLimit, total) }, (_, i) =>
    wbPhoto(id, i + 1)!,
  );
  return {
    id:
      "online-" +
      createHash("sha256")
        .update(`wb:${id}:${sellerId}`)
        .digest("hex")
        .slice(0, 32),
    sourceId: id,
    images: frames.slice(0, 6),
    gallery: frames.length > 6 ? frames.slice(6) : undefined,
    sellerDescription: text(card.description, 12000) || undefined,
    category,
    title,
    price: null,
    productUrl: `https://www.wildberries.ru/catalog/${id}/detail.aspx`,
    marketplace: "Wildberries",
    seller: `Продавец № ${sellerId}`,
    updatedAt: new Date().toISOString(),
    description: [brand, category, characteristics.Цвет]
      .filter(Boolean)
      .join(" · "),
    characteristics,
    sizes: sizes.length ? sizes : undefined,
    keywords: "",
    online: true,
    isSnapshot: true,
    priceNote: "",
    rating: null,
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
export async function fetchWb(id: string) {
  const cover = wbPhoto(id);
  if (!cover) return [];
  const res = await fetch(
    cover.replace("/images/big/1.webp", "/info/ru/card.json"),
    {
      signal: AbortSignal.timeout(3800),
      redirect: "error",
      cache: "no-store",
      credentials: "omit",
    },
  );
  if (
    !res.ok ||
    !res.body ||
    Number(res.headers.get("content-length")) > 350000
  ) {
    await res.body?.cancel();
    return [];
  }
  const reader = res.body.getReader(),
    decoder = new TextDecoder();
  let raw = "",
    size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 350000) {
      await reader.cancel();
      return [];
    }
    raw += decoder.decode(value, { stream: true });
  }
  const p = parseWb(id, JSON.parse(raw + decoder.decode()));
  return p ? [p] : [];
}
