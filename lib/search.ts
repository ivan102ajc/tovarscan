import type { Product, SortOption } from "./types";
import { categoryRoot } from "./section-words";
import models from "./models.json";
const normalize = (s: string) => s.toLowerCase().replaceAll("ё", "е").trim();
const synonyms = new Map(
  Object.entries({
    кофемашины: "кофемашин",
    кофемашина: "кофемашин",
    кофеварка: "кофеварк",
    кофеварки: "кофеварк",
    клавиатура: "клавиатур",
    видеокарта: "видеокарт",
    футболка: "футболк",
    платье: "плать",
    книга: "книг",
    мультиварка: "мультиварк",
    мышка: "мыш",
    мышь: "мыш",
    подушка: "подушк",
    сумка: "сумк",
    сковорода: "сковород",
    стиралка: "стиральн",
    зарядка: "зарядк",
    курток: "куртка",
    телефон: "смартфон",
    телефоны: "смартфон",
    мобильник: "смартфон",
    смартфоны: "смартфон",
    айфон: "iphone",
    сяоми: "xiaomi",
    самсунг: "samsung",
    касио: "casio",
    эппл: "apple",
    куртки: "куртка",
    куртку: "куртка",
    зимнюю: "зимняя",
    зимние: "зимняя",
    зимний: "зимняя",
    джордан: "jordan",
    найк: "nike",
    пума: "puma",
    смартчасы: "смарт часы",
    смарт: "смарт",
    часики: "часы",
    часов: "часы",
    часи: "часы",
    кроссы: "кроссовки",
    обувь: "кроссовки",
    женская: "женск",
    мужская: "мужск",
    женские: "женск",
    мужские: "мужск",
    кварц: "кварцевые",
    чёрные: "черн",
    черные: "черн",
    белые: "бел",
    водостойкие: "водостойкость",
  }),
);
const known = Array.from(
  new Set([
    "часы",
    "смартфон",
    "смартфоны",
    "зимняя",
    "куртка",
    "кроссовки",
    "телефон",
    "одежда",
    "наушники",
    "женские",
    "мужские",
    "спортивные",
    "наручные",
    "электронные",
    "механические",
    "кварцевые",
    "смарт",
    ...models.map((row) => normalize(String(row[1]))),
  ]),
);
function isTypo(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length)
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2))
    );
  return a.length > b.length
    ? a.slice(i + 1) === b.slice(i)
    : a.slice(i) === b.slice(i + 1);
}
export function correctQuery(q: string) {
  return q
    .trim()
    .slice(0, 160)
    .replace(/[а-яёa-z]{3,}/gi, (w) => {
      const x = normalize(w);
      if (known.includes(x) || synonyms.has(x) || x === "смарт" || x === "зима")
        return w;
      return known.find((k) => k.length >= 4 && isTypo(x, k)) || w;
    });
}
function words(s: string) {
  return normalize(s)
    .split(/[^a-zа-я0-9]+/)
    .filter(Boolean);
}
const budgetPattern =
  /(?:^|\s)(от|до)\s*(\d[\d\s]*)(?:руб(?:лей|ля)?\.?|₽|р\.?)?(?=\s|$)/gi;
export const remoteQuery = (q: string) =>
  q.replace(budgetPattern, " ").replace(/\s+/g, " ").trim();
const deviceKinds = new Map<string, string>([
  ["ноутбук", "Ноутбуки"],
  ["ноутбуки", "Ноутбуки"],
  ["мыш", "Мыши"],
  ["мыши", "Мыши"],
  ["монитор", "Мониторы"],
  ["мониторы", "Мониторы"],
  ["клавиатур", "Клавиатуры"],
]);
function queryData(q: string) {
  let min = 0,
    max = Infinity;
  const stripped = normalize(correctQuery(q)).replace(
    budgetPattern,
    (_, key, digits) => {
      const amount = Number(digits.replace(/\s/g, ""));
      if (key === "от") min = amount;
      else max = amount;
      return " ";
    },
  );
  const tokens = words(stripped).flatMap((w) =>
    (synonyms.get(w) ?? w).split(" "),
  );
  // Distinguish the requested product from accessories “для ноутбука”.
  const category = tokens.length === 1 ? deviceKinds.get(tokens[0]) : undefined;
  return { tokens, min, max, category };
}
function matches(
  p: Product,
  { tokens, min, max, category }: ReturnType<typeof queryData>,
) {
  if (
    p.price === null
      ? min > 0 || max < Infinity
      : p.price < min || p.price > max
  )
    return false;
  // Provider results already searched this query. Public guest results must
  // still pass local token matching because their endpoint is category-based.
  if (p.online && (!p.guestSource || p.guestSource.startsWith("wb-"))) return true;
  if (category && category !== p.category) return false;
  const traits = Object.entries(p.characteristics).flatMap(([k, v]) =>
    v === "Нет" ? [] : [k, v],
  );
  const fields = words(
    [
      p.title,
      p.sourceId,
      p.marketplace === "Wildberries" ? "wb вб артикул" : "",
      p.description,
      p.keywords,
      p.category,
      p.marketplace,
      p.seller,
      ...(p.sizes?.length ? ["размер", ...p.sizes.map((s) => s.label)] : []),
      ...traits,
    ].join(" "),
  );
  // Model codes may be printed as MRW-200H-7E, MRW200H7E or MRW 200 H 7 E.
  // Match whole runs of letters and digits within one field, not arbitrary fields.
  const code = (v: string) =>
    normalize(v)
      .match(/[a-zа-я]+|[0-9]+/g)
      ?.join(" ") || "";
  const probe = code(tokens.join(" "));
  if (
    /\d/.test(probe) &&
    /[a-z]/.test(probe) &&
    [
      p.title,
      p.characteristics.Модель,
      [p.characteristics.Бренд, p.characteristics.Модель]
        .filter(Boolean)
        .join(" "),
    ].some((s) => s && ` ${code(s)} `.includes(` ${probe} `))
  )
    return true;
  const roots = words(p.category).map(categoryRoot);
  return tokens.every((t) => {
    if (t === "часы") return p.category === "Часы";
    if (t === "смартфон") return p.category === "Смартфоны";
    if (t === "смарт") return p.characteristics.Механизм === "Смарт-часы";
    if (t === "телефон") return p.category === "Смартфоны";
    if (t === "кофе") return fields.includes("кофе");
    if (t.length >= 4 && roots.includes(categoryRoot(t))) return true;
    return fields.some(
      (x) => x === t || (t.length >= 3 && !/^\d+$/.test(t) && x.startsWith(t)),
    );
  });
}
export function matchesQuery(p: Product, q: string) {
  return matches(p, queryData(q));
}
export const sortLabels: Record<SortOption, string> = {
  relevance: "По релевантности",
  popular: "По популярности",
  cheap: "Сначала дешёвые",
  expensive: "Сначала дорогие",
  discount: "По размеру скидки",
  rating: "По рейтингу",
  reviews: "По количеству отзывов",
  delivery: "По скорости доставки",
  new: "По новизне",
};
export function searchProducts(
  list: Product[],
  query: string,
  sort: SortOption = "relevance",
) {
  const parsed = queryData(query);
  const q = normalize(correctQuery(query));
  const score = (p: Product) => {
    switch (sort) {
      case "cheap":
        return -(p.price ?? Infinity);
      case "expensive":
        return p.price ?? -1;
      case "discount":
        return p.discount;
      case "rating":
        return p.rating ?? -1;
      case "reviews":
        return p.reviewsCount ?? -1;
      case "delivery":
        return -(p.days ?? Infinity);
      case "new":
        return Date.parse(p.updatedAt);
      case "popular":
        return (
          (p.reviewsCount ?? p.ratingsCount ?? p.feedbackCount ?? 0) *
          (p.rating ?? 0)
        );
      default:
        if (p.online) return 50;
        return (
          Number(p.sourceId === q) * 40 +
          Number(p.price !== null) * 2 +
          Number(normalize(p.title).startsWith(q)) * 10 +
          Number(normalize(p.title).includes(q)) * 5 +
          Number(normalize(p.characteristics.Бренд || "") === q) * 4 +
          (p.rating ?? 0) / 2
        );
    }
  };
  const ordered = list
    .filter((p) => matches(p, parsed))
    .sort((a, b) => score(b) - score(a));
  // Show the best offer from each responding store even for a precise live query.
  // Then return every other offer in relevance order. Explicit sorts never interleave.
  if (
    sort !== "relevance" ||
    (!ordered.some((p) => p.online) && ![
      "",
      "часы",
      "смартфон",
      "телефон",
      "кроссовки",
      "одежда",
      "куртка",
      "наушники",
    ].includes(q))
  )
    return ordered;
  const first: Product[] = [],
    rest: Product[] = [];
  const seen = new Set<string>();
  for (const p of ordered) {
    (seen.has(p.marketplace) ? rest : first).push(p);
    seen.add(p.marketplace);
  }
  return [...first, ...rest];
}
