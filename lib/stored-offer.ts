import { guestSource } from "./guest-link";
import { wbPhoto, wbFrameLimit } from "./wb-photos";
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
    if (!guestSource(p)) delete p.guestSource;
    if (
      typeof p.publicCard !== "string" ||
      !/^[-a-zA-Z0-9._]{100,8000}$/.test(p.publicCard)
    )
      delete p.publicCard;
    if (
      p.images.length !== 6 ||
      !Array.isArray(p.gallery) ||
      p.gallery.length > wbFrameLimit - 6 ||
      !p.gallery.every((url, i) =>
        p.marketplace === "Wildberries"
          ? url === wbPhoto(p.sourceId!, i + 7)
          : isPhoto(p.marketplace, p.sourceId!, url),
      )
    )
      delete p.gallery;
    if (
      p.marketplace !== "Wildberries" ||
      typeof p.sellerDescription !== "string" ||
      p.sellerDescription.length > 12000
    )
      delete p.sellerDescription;
    if (
      p.marketplace !== "Wildberries" ||
      !Array.isArray(p.sizes) ||
      p.sizes.length > 80 ||
      !p.sizes.every(
        (s) =>
          s &&
          typeof s.label === "string" &&
          s.label.length > 0 &&
          s.label.length <= 32 &&
          s.measurements &&
          typeof s.measurements === "object" &&
          !Array.isArray(s.measurements) &&
          Object.keys(s.measurements).length <= 20 &&
          Object.entries(s.measurements).every(
            ([k, v]) =>
              !(k in Object.prototype) &&
              k.length <= 65 &&
              typeof v === "string" &&
              v.length <= 120,
          ),
      )
    )
      delete p.sizes;
    delete p.extraTraits;
    if (!p.images.length && p.marketplace === "Wildberries") {
      const cover = wbPhoto(p.sourceId);
      if (cover) p.images = [cover];
    }
    return p;
  } catch {
    return null;
  }
}
