import { wbPhoto } from "./wb-photos";
import { isPhoto, markets, productNumber } from "./market-links";
import type { Product } from "./types";

// Browser storage is untrusted. Recheck all display values and both URL allowlists.
export function decodeOnline(raw: string): Product | null {
  try {
    const p = JSON.parse(raw) as Product;
    if (
      !p ||
      p.online !== true ||
      p.isSnapshot !== true ||
      !markets.includes(p.marketplace) ||
      !p.sourceId ||
      typeof p.id !== "string" ||
      !/^online-[a-f0-9]{32}$/.test(p.id) ||
      productNumber(p.marketplace, p.productUrl) !== p.sourceId
    )
      return null;
    if (
      !Array.isArray(p.images) ||
      p.images.length > 6 ||
      !p.images.every((v) => isPhoto(p.marketplace, p.sourceId!, v))
    )
      return null;
    if (
      ![
        p.title,
        p.description,
        p.keywords,
        p.category,
        p.priceNote,
        p.seller,
        p.deliveryType,
        p.deliveryDate,
        p.returns,
        p.updatedAt,
      ].every((s) => typeof s === "string") ||
      !Number.isFinite(Date.parse(p.updatedAt))
    )
      return null;
    if (
      ![
        p.price,
        p.oldPrice,
        p.rating,
        p.feedbackCount,
        p.days,
        p.reviewsCount,
        p.ratingsCount ?? null,
      ].every((v) => v === null || Number.isFinite(v)) ||
      !Number.isFinite(p.discount) ||
      ![true, false, null].includes(p.inStock)
    )
      return null;
    if (
      !p.characteristics ||
      typeof p.characteristics !== "object" ||
      Array.isArray(p.characteristics) ||
      !Object.entries(p.characteristics).every(
        ([k, v]) => !(k in Object.prototype) && typeof v === "string",
      )
    )
      return null;
    if (!p.images.length && p.marketplace === "Wildberries") {
      const cover = wbPhoto(p.sourceId);
      if (cover) p.images = [cover];
    }
    return p;
  } catch {
    return null;
  }
}
