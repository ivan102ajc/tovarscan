import type { Category, Marketplace, Product } from "@/lib/types";

export const marketplaces: Marketplace[] = [
  "Wildberries",
  "Ozon",
  "Яндекс Маркет",
  "Мегамаркет",
  "AliExpress Россия",
];

export const marketplaceMeta: Record<Marketplace, { short: string; tone: string; caption: string }> = {
  Wildberries: { short: "WB", tone: "violet", caption: "быстрая доставка" },
  Ozon: { short: "OZ", tone: "blue", caption: "много отзывов" },
  "Яндекс Маркет": { short: "Я", tone: "yellow", caption: "умный выбор" },
  Мегамаркет: { short: "М", tone: "green", caption: "выгодные цены" },
  "AliExpress Россия": { short: "A", tone: "orange", caption: "редкие находки" },
};

const images = {
  Часы: [
    "https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1508057198894-247b23fe5ade?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1434056886845-dac89ffe9b56?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1461141346587-763ab02bced9?auto=format&fit=crop&w=900&q=85",
  ],
  Одежда: [
    "https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1548883354-7622d03aca27?auto=format&fit=crop&w=900&q=85",
  ],
  Смартфоны: [
    "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1556656793-08538906a9f8?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?auto=format&fit=crop&w=900&q=85",
  ],
  Кроссовки: [
    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=900&q=85",
  ],
} satisfies Record<Category, string[]>;

const watchTemplates = [
  ["Часы мужские кварцевые Urban Steel", "Casio", "Кварцевые", "мужские"],
  ["Смарт-часы Pulse Air с GPS и NFC", "Amazfit", "Смарт-часы", "унисекс"],
  ["Часы женские Minimal Rose", "Daniel Wellington", "Кварцевые", "женские"],
  ["Спортивные часы Trail Pro", "Garmin", "Электронные", "унисекс"],
  ["Механические часы Heritage", "Seiko", "Механические", "мужские"],
  ["Смарт-часы Nova 3 AMOLED", "Huawei", "Смарт-часы", "унисекс"],
  ["Часы мужские Classic Black", "Orient", "Механические", "мужские"],
  ["Часы женские Silver Mesh", "Fossil", "Кварцевые", "женские"],
  ["Электронные часы City Light", "Q&Q", "Электронные", "унисекс"],
  ["Смарт-часы Fit One", "Xiaomi", "Смарт-часы", "унисекс"],
  ["Часы мужские Chrono Sport", "Tissot", "Кварцевые", "мужские"],
  ["Минималистичные часы Mono", "Skagen", "Кварцевые", "унисекс"],
  ["Часы женские Crystal Line", "Michael Kors", "Кварцевые", "женские"],
  ["Полевые часы Field 42", "Hamilton", "Механические", "мужские"],
  ["Смарт-часы Active 2", "Samsung", "Смарт-часы", "унисекс"],
  ["Часы мужские Steel Wave", "Citizen", "Кварцевые", "мужские"],
  ["Часы женские Pearl Dial", "Anne Klein", "Кварцевые", "женские"],
  ["Спортивные часы Runner X", "Polar", "Электронные", "унисекс"],
  ["Механические часы Open Heart", "Invicta", "Механические", "мужские"],
  ["Смарт-часы Watch SE", "Apple", "Смарт-часы", "унисекс"],
] as const;

const clothingTemplates = [
  ["Куртка утеплённая City Shell", "Northland", "женский"],
  ["Худи базовое Heavy Cotton", "Urban Form", "унисекс"],
  ["Пальто шерстяное прямого кроя", "Lime", "женский"],
  ["Куртка демисезонная Soft Rain", "Finn Flare", "мужской"],
  ["Свитер из мериноса", "Baon", "мужской"],
] as const;

const phoneTemplates = [
  ["Смартфон Nova 12 256 ГБ", "Honor", "Android"],
  ["Смартфон Galaxy A55 128 ГБ", "Samsung", "Android"],
  ["Смартфон iPhone 15 128 ГБ", "Apple", "iOS"],
  ["Смартфон Redmi Note 14 Pro", "Xiaomi", "Android"],
  ["Смартфон Pixel 9 256 ГБ", "Google", "Android"],
] as const;

const sneakerTemplates = [
  ["Кроссовки Cloud Runner", "New Balance", "повседневные"],
  ["Кроссовки Air Street", "Nike", "городские"],
  ["Кроссовки Court Classic", "Adidas", "унисекс"],
  ["Кроссовки Trail Motion", "Salomon", "трейловые"],
  ["Кроссовки Retro 90", "Puma", "повседневные"],
] as const;

const sellers: Record<Marketplace, string[]> = {
  Wildberries: ["TimeStore", "TopGoods", "Urban Market", "Tech Avenue"],
  Ozon: ["Мегатехника", "Brand House", "Smart Retail", "Галерея стиля"],
  "Яндекс Маркет": ["Market Lab", "ТехноПарк", "Original Store", "Дом брендов"],
  Мегамаркет: ["СберМаркет", "Fashion Point", "Электроника 24", "Время покупок"],
  "AliExpress Россия": ["Global Select", "Official Brand", "East Market", "Daily Choice"],
};

function roundPrice(value: number) {
  return Math.round(value / 10) * 10;
}

function makeProduct(marketplace: Marketplace, marketplaceIndex: number, index: number): Product {
  const category: Category = index < 12 ? "Часы" : index < 15 ? "Одежда" : index < 18 ? "Смартфоны" : "Кроссовки";
  const categoryIndex = index % 20;
  let title = "";
  let brand = "";
  let extra = "";
  let priceBase = 3990;

  if (category === "Часы") {
    [title, brand, extra] = watchTemplates[categoryIndex];
    priceBase = 2490 + (index * 733 + marketplaceIndex * 911) % 48000;
  } else if (category === "Одежда") {
    [title, brand, extra] = clothingTemplates[index % clothingTemplates.length];
    priceBase = 2490 + (index * 587 + marketplaceIndex * 1200) % 16000;
  } else if (category === "Смартфоны") {
    [title, brand, extra] = phoneTemplates[index % phoneTemplates.length];
    priceBase = 18990 + (index * 1543 + marketplaceIndex * 2200) % 68000;
  } else {
    [title, brand, extra] = sneakerTemplates[index % sneakerTemplates.length];
    priceBase = 4590 + (index * 809 + marketplaceIndex * 770) % 18500;
  }

  const discount = 8 + ((index * 5 + marketplaceIndex * 7) % 34);
  const price = roundPrice(priceBase);
  const oldPrice = roundPrice(price / (1 - discount / 100));
  const rating = Number((4.1 + ((index + marketplaceIndex) % 9) / 10).toFixed(1));
  const seller = sellers[marketplace][(index + marketplaceIndex) % sellers[marketplace].length];
  const deliveryDate = index % 5 === 0 ? "сегодня" : index % 3 === 0 ? "завтра" : `${2 + (index % 3)}–${4 + (index % 3)} дня`;
  const productId = `${marketplaceIndex + 1}-${String(index + 1).padStart(2, "0")}`;
  const baseCharacteristics: Record<string, string> = { Бренд: brand, Категория: category };

  if (category === "Часы") {
    Object.assign(baseCharacteristics, {
      Тип: extra,
      Пол: extra === "женские" ? "Женские" : extra === "мужские" ? "Мужские" : "Унисекс",
      "Материал корпуса": index % 2 ? "Нержавеющая сталь" : "Алюминий",
      "Материал ремешка": index % 3 ? "Силикон" : "Сталь",
      "Водонепроницаемость": index % 2 ? "5 ATM" : "10 ATM",
      "Диаметр корпуса": `${38 + (index % 8)} мм`,
      NFC: index % 2 ? "Да" : "Нет",
      GPS: index % 3 ? "Да" : "Нет",
      "Совместимость": index % 2 ? "iOS / Android" : "Android",
    });
  } else if (category === "Одежда") {
    Object.assign(baseCharacteristics, { Пол: extra, Размеры: "XS–XL", Сезон: index % 2 ? "Демисезон" : "Зима", Материал: index % 2 ? "Хлопок" : "Полиэстер", Цвет: index % 2 ? "Графит" : "Молочный" });
  } else if (category === "Смартфоны") {
    Object.assign(baseCharacteristics, { ОС: extra, Диагональ: `${6.1 + (index % 5) / 10}\"`, Память: index % 2 ? "256 ГБ" : "128 ГБ", "Оперативная память": `${8 + (index % 3) * 4} ГБ`, Камера: `${48 + (index % 3) * 24} Мп`, NFC: "Да", "5G": index % 2 ? "Да" : "Нет", Цвет: index % 2 ? "Чёрный" : "Синий" });
  } else {
    Object.assign(baseCharacteristics, { Пол: "Унисекс", Сезон: index % 2 ? "Всесезонные" : "Лето", Материал: "Текстиль / резина", Размеры: "36–45", Цвет: index % 2 ? "Белый" : "Чёрный" });
  }

  return {
    id: `${marketplace.toLowerCase().replaceAll(" ", "-")}-${productId}`,
    title,
    description: `${title}. Аккуратная посадка, понятные характеристики и проверенный продавец — отдельное предложение с площадки ${marketplace}.`,
    category,
    images: [images[category][index % images[category].length], images[category][(index + 1) % images[category].length]],
    price,
    oldPrice,
    discount,
    rating,
    reviewsCount: 126 + ((index * 373 + marketplaceIndex * 89) % 15420),
    seller,
    marketplace,
    deliveryDate,
    deliveryType: index % 2 ? "курьером или в пункт выдачи" : "в пункт выдачи",
    productUrl: `https://example.com/${encodeURIComponent(marketplace)}/${productId}`,
    characteristics: baseCharacteristics,
    updatedAt: "2026-12-27T18:00:00.000Z",
    isNew: index % 7 === 0,
    isFreeDelivery: index % 4 !== 0,
  };
}

export const products: Product[] = marketplaces.flatMap((marketplace, marketplaceIndex) =>
  Array.from({ length: 20 }, (_, index) => makeProduct(marketplace, marketplaceIndex, index)),
);

export const popularQueries = ["часы", "зимняя куртка", "смартфон", "кроссовки", "часы Casio", "часы до 5000 рублей"];
export const categories: { name: Category; count: string; description: string; image: string }[] = [
  { name: "Часы", count: "60 предложений", description: "Механика, кварц и смарт-модели", image: images.Часы[1] },
  { name: "Одежда", count: "15 предложений", description: "База для нового сезона", image: images.Одежда[0] },
  { name: "Смартфоны", count: "15 предложений", description: "Техника с честными условиями", image: images.Смартфоны[0] },
  { name: "Кроссовки", count: "10 предложений", description: "На каждый день и для спорта", image: images.Кроссовки[1] },
];

export function getProduct(id: string) {
  return products.find((product) => product.id === id);
}

export function formatPrice(value: number) {
  return new Intl.NumberFormat("ru-RU").format(value) + " ₽";
}

export function pluralizeProducts(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} товар`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${count} товара`;
  return `${count} товаров`;
}
