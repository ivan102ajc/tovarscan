import type { Product, SortOption } from "@/lib/types";

const synonyms: Record<string, string[]> = {
  часы: ["часы", "наручные", "смарт-часы", "мужские", "женские", "электронные", "кварцевые", "механические", "спортивные"],
  телефон: ["смартфон", "телефон", "iphone", "android", "galaxy", "pixel", "redmi"],
  куртка: ["куртка", "пальто", "худи", "свитер", "одежда"],
  кроссовки: ["кроссовки", "обувь", "runner", "street", "trail"],
};

function normalize(value: string) {
  return value.toLocaleLowerCase("ru-RU").replaceAll("ё", "е").trim();
}

export function matchesQuery(product: Product, query: string) {
  const normalized = normalize(query);
  if (!normalized) return true;
  const words = normalized.split(/\s+/).filter(Boolean);
  const searchable = normalize([
    product.title,
    product.description,
    product.category,
    product.marketplace,
    product.seller,
    ...Object.values(product.characteristics),
  ].join(" "));
  return words.every((word) => {
    if (searchable.includes(word)) return true;
    const expanded = synonyms[word];
    return expanded ? expanded.some((term) => searchable.includes(term)) : false;
  });
}

export function relevanceScore(product: Product, query: string) {
  const normalized = normalize(query);
  if (!normalized) return 0;
  let score = 0;
  const title = normalize(product.title);
  if (title.startsWith(normalized)) score += 12;
  if (title.includes(normalized)) score += 8;
  if (normalize(product.category) === normalized) score += 10;
  score += product.rating * 2 + Math.min(product.reviewsCount / 1000, 5);
  return score;
}

export function searchProducts(products: Product[], query: string, sort: SortOption = "relevance") {
  const result = products.filter((product) => matchesQuery(product, query));
  return [...result].sort((a, b) => {
    if (sort === "cheap") return a.price - b.price;
    if (sort === "expensive") return b.price - a.price;
    if (sort === "discount") return b.discount - a.discount;
    if (sort === "rating") return b.rating - a.rating;
    if (sort === "reviews") return b.reviewsCount - a.reviewsCount;
    if (sort === "new") return Number(Boolean(b.isNew)) - Number(Boolean(a.isNew));
    if (sort === "delivery") return a.deliveryDate.localeCompare(b.deliveryDate, "ru");
    if (sort === "popular") return b.reviewsCount * b.rating - a.reviewsCount * a.rating;
    return relevanceScore(b, query) - relevanceScore(a, query);
  });
}
