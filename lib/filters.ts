import type { Product } from "./types";
export const defaults = {
  min: "",
  max: "",
  rating: "",
  discount: "",
  days: "",
  count: "",
  stock: false,
  sale: false,
  free: false,
  reviews: false,
  fresh: false,
  courier: false,
  pickup: false,
  facets: {} as Record<string, string[]>,
};
export type Filters = typeof defaults;
export const field = (p: Product, k: string) =>
  k === "Продавец" ? p.seller : p.characteristics[k];
export function facetValues(p: Product, k: string): string[] {
  if (k === "Размер" && p.sizes?.length) return p.sizes.map((s) => s.label);
  const v = field(p, k);
  return v ? [v] : [];
}
export function filterOffers(list: Product[], f: Filters) {
  return list.filter(
    (p) =>
      (!f.min || (p.price !== null && p.price >= Number(f.min))) &&
      (!f.max || (p.price !== null && p.price <= Number(f.max))) &&
      (p.rating ?? 0) >= Number(f.rating) &&
      p.discount >= Number(f.discount) &&
      (p.reviewsCount ?? 0) >= Number(f.count) &&
      (!f.days || (p.days !== null && p.days <= Number(f.days))) &&
      (!f.stock || p.inStock) &&
      (!f.sale || p.discount > 0) &&
      (!f.free || p.isFreeDelivery) &&
      (!f.reviews || (p.reviewsCount ?? 0) > 0) &&
      (!f.fresh || p.isNew) &&
      ((!f.pickup && !f.courier) ||
        (f.pickup && /пункт/i.test(p.deliveryType)) ||
        (f.courier && /курьер/i.test(p.deliveryType))) &&
      Object.entries(f.facets).every(
        ([k, values]) =>
          !values.length || facetValues(p, k).some((v) => values.includes(v)),
      ),
  );
}
