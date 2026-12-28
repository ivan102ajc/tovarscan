import details from "../data/wb-details.json";
import { wbPhoto } from "./wb-photos";
import snapshot from "./snapshot.json";
import type { Marketplace, Product } from "./types";

// A record represents exactly one source offer (including the seller/variant in its URL).
// Never fall back to a model search or substitute fields from a demo product.
type RecordFromSource = {
  id: string;
  sourceId: string;
  title: string;
  productUrl: string;
  seller: string;
  marketplace: string;
  category: string;
  imageCount: number;
  gallery?: string[];
  price: number | null;
  oldPrice?: number | null;
  rating?: number | null;
  ratingsCount?: number | null;
  reviewsCount?: number | null;
  deliveryType?: string;
  days?: number | null;
  deliveryDate?: string;
  isFreeDelivery?: boolean;
  isNew?: boolean;
  returns?: string;
  inStock?: boolean | null;
  priceNote?: string;
  origin: string;
  updatedAt: string;
  characteristics: Record<string, string>;
};
function fromSource(r: RecordFromSource): Product {
  const a = { ...r.characteristics };
  const extra =
    r.marketplace === "Wildberries" && Object.hasOwn(details, r.sourceId)
      ? details[r.sourceId as keyof typeof details]
      : undefined;
  const cover = extra && wbPhoto(r.sourceId);
  // Only derive a capacity when exactly one variant is named by the seller.
  const variants = [
    ...r.title.matchAll(/(?:^|\s)(\d{1,2})\s*[/+]\s*(\d{2,4})\s*(?:ГБ|GB)/gi),
  ];
  if (r.category === "Смартфоны" && variants.length === 1) {
    a["Оперативная память"] ||= `${variants[0][1]} ГБ`;
    a["Объём памяти"] ||= `${variants[0][2]} ГБ`;
  }
  const description =
    [
      ...new Set(
        [
          a.Бренд,
          a.Модель,
          a.Механизм,
          a["Диаметр корпуса"],
          a["Материал ремешка"],
          a["Объём памяти"],
          a.Диагональ,
          a.Сезон,
          a.Материал,
          a.Пол,
          a.Цвет,
          a.Конструкция,
          a.Тип,
        ].filter((v) => v && !r.title.toLowerCase().includes(v.toLowerCase())),
      ),
    ]
      .slice(0, 3)
      .join(" · ") ||
    a.Модель ||
    a.Механизм ||
    a.Бренд ||
    Object.values(a).slice(0, 3).join(" · ");
  const keywords = [
    r.category === "Часы" && "наручные часы",
    r.category === "Смартфоны" && "телефон смартфон",
    r.category === "Одежда" && /куртк|пуховик|парка/i.test(r.title) && "куртка",
    /зима|зимн/i.test(a.Сезон || "") && "зимняя",
    r.category === "Кроссовки" && "обувь",
    r.category === "Наушники" && "гарнитура",
    a.Механизм === "Смарт-часы" && "умные смарт",
    a["Тип часов"] === "Спортивные" && "спортивные",
  ]
    .filter(Boolean)
    .join(" ");
  const oldPrice = r.oldPrice ?? null;
  return {
    id: r.id,
    sizes: extra?.sizes.length ? extra.sizes : undefined,
    extraTraits: extra?.traits,
    gallery:
      extra && cover && extra.photos > r.imageCount
        ? Array.from({ length: extra.photos - r.imageCount }, (_, i) =>
            cover.replace(/1\.webp$/, `${i + 1 + r.imageCount}.webp`),
          )
        : r.gallery,
    sourceId: r.sourceId,
    title: r.title,
    category: r.category,
    marketplace: r.marketplace as Marketplace,
    isSnapshot: true,
    indexed: r.origin === "index",
    productUrl: r.productUrl,
    images: Array.from(
      { length: r.imageCount },
      (_, i) => `/offers/${r.id}-${i}.webp`,
    ),
    price: r.price,
    priceNote: r.priceNote,
    oldPrice,
    discount:
      oldPrice && r.price && oldPrice > r.price
        ? Math.round((1 - r.price / oldPrice) * 100)
        : 0,
    rating: r.rating ?? null,
    ratingsCount: r.ratingsCount ?? null,
    reviewsCount: r.reviewsCount ?? null,
    reviews: [],
    seller: r.seller,
    inStock: r.inStock ?? null,
    deliveryType: r.deliveryType || "",
    deliveryDate: r.deliveryDate || "",
    days: r.days ?? null,
    returns: r.returns || "",
    isNew: r.isNew,
    isFreeDelivery: r.isFreeDelivery,
    updatedAt: r.updatedAt,
    keywords,
    description: description || `Артикул ${r.sourceId}`,
    characteristics: { ...a, Категория: r.category },
  };
}
export const offers: Product[] = (
  snapshot as unknown as RecordFromSource[]
).map(fromSource);
