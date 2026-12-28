import models from "./models.json";
import { guestSource } from "./guest-link";
import { offers } from "./offers";
export { offers };
import type { Category, Marketplace, Product } from "./types";

const sources: Record<Marketplace, [string, string[]]> = {
  Wildberries: [
    "https://www.wildberries.ru/catalog/0/search.aspx?search=",
    ["Урбан", "Мир часов", "Техноцентр", "Спортлайн"],
  ],
  Ozon: [
    "https://www.ozon.ru/search/?text=",
    ["Галерея стиля", "TimeStore", "Бренд Холл", "Техномир"],
  ],
  "Яндекс Маркет": [
    "https://market.yandex.ru/search?text=",
    ["Магазин № 1", "Технопарк", "Дом брендов", "СпортСити"],
  ],
  Мегамаркет: [
    "https://megamarket.ru/catalog/?q=",
    ["Электроника 24", "Город моды", "Время покупок", "Орион"],
  ],
  "AliExpress Россия": [
    "https://aliexpress.ru/wholesale?SearchText=",
    ["Global Select", "Daily Choice", "East Market", "Мир техники"],
  ],
};
export const marketplaces = Object.keys(sources) as Marketplace[];
const remarks: Record<Category, string[]> = {
  Часы: [
    "На руке сидят удобно, застёжка держит хорошо.",
    "Циферблат хорошо видно на солнце.",
  ],
  Одежда: ["Размер подошёл, швы ровные.", "Цвет немного темнее, чем на фото."],
  Смартфоны: ["Заряда хватает до вечера.", "Хорошая камера при дневном свете."],
  Кроссовки: [
    "Удобная колодка, лёгкие.",
    "Мягкая подошва, размер соответствует.",
  ],
  Наушники: [
    "Звук чистый, подключились сразу.",
    "Удобно слушать музыку в дороге.",
  ],
};
const yn = (v: boolean) => (v ? "Да" : "Нет");
function make(marketplace: Marketplace, m: number, i: number): Product {
  const [category, brand, title, image, base, kind, variant, color] = models[
    i
  ] as [Category, string, string, string, number, string, string, string];
  const [url, sellers] = sources[marketplace];
  const n = i * 5 + m;
  const characteristics: Record<string, string> = {
    Бренд: brand,
    Категория: category,
  };
  let description = "",
    keywords = "";
  if (category === "Часы") {
    const smart = kind === "Смарт-часы",
      digital = smart || kind === "Электронные";
    const mm = variant === "Женские" ? 34 + (i % 3) * 2 : 40 + (i % 4) * 2;
    const band = digital
      ? "Силикон"
      : [4, 6, 10].includes(i)
        ? "Кожа"
        : "Сталь";
    Object.assign(characteristics, {
      "Тип часов": smart
        ? "Умные"
        : title.includes("Спортивные")
          ? "Спортивные"
          : "Наручные",
      Механизм: kind,
      Пол: variant,
      "Материал корпуса": digital ? "Алюминий" : "Сталь",
      "Материал ремешка": band,
      "Цвет корпуса": color,
      "Цвет ремешка":
        band === "Кожа" && i !== 6
          ? "Коричневый"
          : digital && i !== 3
            ? "Чёрный"
            : color,
      Водонепроницаемость: i === 8 ? "20 ATM" : i % 2 ? "5 ATM" : "3 ATM",
      "Диаметр корпуса": `${mm} мм`,
      "Форма корпуса": [5, 9].includes(i) ? "Прямоугольная" : "Круглая",
      Будильник: yn(digital),
      NFC: yn(smart && i !== 5),
      GPS: yn(smart),
      "Совместимость со смартфоном": smart
        ? i === 9
          ? "iOS"
          : "Android и iOS"
        : "Без подключения",
    });
    description = `${kind} · ${mm} мм · ${band.toLowerCase()}`;
    keywords =
      "наручные часы на руку " + (smart ? "умные смарт фитнес трекер" : "");
  } else if (category === "Одежда") {
    const z = i - 12;
    Object.assign(characteristics, {
      Размер: ["XS", "S", "M", "L", "XL"][m],
      Цвет: color,
      Пол: variant,
      Сезон: kind,
      Материал: ["Деним", "Экокожа", "Хлопок"][z],
      Фасон: ["Свободный", "Укороченный", "Прямой"][z],
      Длина: ["До бедра", "До талии", "До бедра"][z],
      Утеплитель: z === 0 ? "Шерсть" : "Без утеплителя",
      Водостойкость: yn(z === 1),
    });
    description = `${kind} · ${characteristics.Материал} · размер ${characteristics.Размер}`;
    keywords =
      z === 0
        ? "зимнюю куртку утепленная верхняя одежда"
        : z === 1
          ? "кожаная косуха верхняя одежда"
          : "клетчатая";
  } else if (category === "Смартфоны") {
    const j = i - 15;
    Object.assign(characteristics, {
      "Операционная система": kind,
      Диагональ: j ? "6,1″" : "6,6″",
      "Объём памяти": variant,
      "Оперативная память": ["4 ГБ", "8 ГБ", "6 ГБ"][j],
      Камера: j ? "12 Мп" : "50 Мп",
      "Ёмкость аккумулятора": ["5000 мА·ч", "3400 мА·ч", "3095 мА·ч"][j],
      "5G": yn(j === 2),
      NFC: yn(j !== 0),
      Цвет: color,
    });
    description = `${kind} · ${characteristics.Диагональ} · ${color.toLowerCase()}`;
    keywords = "телефон мобильный сотовый";
  } else if (category === "Кроссовки") {
    Object.assign(characteristics, {
      Назначение: kind,
      Пол: variant,
      Цвет: color,
      Размер: String(37 + m + (i % 3)),
      Материал: i === 19 ? "Текстиль" : "Кожа",
    });
    description = `${kind} · размер ${characteristics.Размер} · ${color.toLowerCase()}`;
    keywords = "кеды обувь сникеры";
  } else {
    Object.assign(characteristics, {
      Тип: kind,
      Цвет: color,
      "Время работы": variant,
      Подключение: "Bluetooth",
      Шумоподавление: yn(i === 21),
    });
    description = `${kind} · Bluetooth · до ${variant}`;
    keywords = "гарнитура аудио беспроводные эйрподс";
  }
  const price = base + (((i * 3 + m * 7) % 10) - 3) * 100;
  const discount = n % 13 === 0 ? 0 : 8 + ((i * 9 + m * 7) % 38);
  const days = (i * 3 + m) % 6;
  const reviewsCount = n % 19 === 0 ? 0 : 32 + ((n * 523) % 4651);
  const images = [`/p/${image}-0.webp`];
  if (/^\d+$/.test(image) && image !== "101") images.push(`/p/${image}-1.webp`);
  const id = `${marketplace.toLowerCase().replaceAll(" ", "-")}-${m + 1}-${String(i + 1).padStart(2, "0")}`;
  return {
    id,
    title,
    category,
    characteristics,
    description,
    keywords,
    images,
    price,
    discount,
    oldPrice: Math.round(price / (1 - discount / 100)),
    marketplace,
    productUrl: url + encodeURIComponent(title),
    seller: sellers[(i + m) % 4],
    rating: reviewsCount ? (41 + ((i * 7 + m) % 10)) / 10 : 0,
    reviewsCount,
    reviews: reviewsCount
      ? [
          remarks[category][n % 2],
          [
            "Всё пришло вовремя.",
            "Забрал на день раньше срока.",
            "Коробка слегка помялась, товар целый.",
          ][n % 3],
        ]
      : [],
    days,
    deliveryDate: [
      "сегодня",
      "завтра",
      "через 2 дня",
      "через 3 дня",
      "через 4 дня",
      "через 5 дней",
    ][days],
    deliveryType: ["Пункт выдачи", "Курьер", "Курьер или пункт выдачи"][
      (i + m) % 3
    ],
    returns: ["14 дней", "30 дней", "7 дней"][m % 3],
    inStock: n % 17 !== 10,
    isFreeDelivery: n % 4 !== 2,
    isNew: n % 7 === 1 || n % 7 === 3,
    updatedAt: new Date(
      Date.UTC(2026, 11, 27 - ((n * 11) % 27), n % 24),
    ).toISOString(),
  };
}
export const products = marketplaces.flatMap((m, j) =>
  models.map((_, i) => make(m, j, i)),
);
export const allProducts = [...offers, ...products];
export const categories = [
  ...new Set([...Object.keys(remarks), ...offers.map((p) => p.category)]),
].map((name) => ({
  name,
  count: offers.filter((p) => p.category === name).length,
}));
export const popularQueries = [
  "часы",
  "зимняя куртка",
  "смартфон",
  "кроссовки",
  "наушники",
  "кофемашина",
  "ноутбук",
  "часы Casio",
  "часы до 5000 рублей",
];
export function getProduct(id: string) {
  return allProducts.find(
    (p) => p.id === id || encodeURIComponent(p.id) === id,
  );
}
const number = new Intl.NumberFormat("ru-RU");
export function formatPrice(n: number | null) {
  if (n === null) return "Цена на площадке";
  return number.format(n) + " ₽";
}
export function plural(n: number, forms: string[]) {
  return (
    number.format(n) +
    " " +
    forms[
      n % 100 > 10 && n % 100 < 15
        ? 2
        : n % 10 === 1
          ? 0
          : n % 10 >= 2 && n % 10 <= 4
            ? 1
            : 2
    ]
  );
}
export function pluralizeProducts(n: number) {
  return plural(n, ["товар", "товара", "товаров"]);
}
export const reviewCount = (n: number) =>
  plural(n, ["отзыв", "отзыва", "отзывов"]);
export function productPath(p: Product) {
  const key = guestSource(p);
  return (
    "/product/" +
    encodeURIComponent(p.id) +
    (key
      ? `?guest=${key}`
      : p.publicCard
        ? `#card=${encodeURIComponent(p.publicCard)}`
        : "")
  );
}
export const catalogPath = (q: string, markets = marketplaces) =>
  "/catalog?" +
  new URLSearchParams({
    q,
    ...(markets.length === marketplaces.length
      ? {}
      : { sources: markets.join(",") }),
  }).toString();
